let cachedKeys = null;
let cachedKeysAt = 0;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function decodeBase64Url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

async function getAccessKeys(teamDomain) {
  const now = Date.now();
  if (cachedKeys && now - cachedKeysAt < 10 * 60 * 1000) return cachedKeys;
  const response = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error("Unable to retrieve Access signing keys");
  const body = await response.json();
  cachedKeys = body.keys || [];
  cachedKeysAt = now;
  return cachedKeys;
}

async function verifyAccessJwt(request, env) {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) throw new Error("Access authentication is not configured");
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
  const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
  if (header.alg !== "RS256") return null;

  const now = Math.floor(Date.now() / 1000);
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  const expectedIssuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
  if (!aud.includes(env.ACCESS_AUD) || claims.iss !== expectedIssuer || !claims.exp || claims.exp <= now) return null;

  const keys = await getAccessKeys(env.ACCESS_TEAM_DOMAIN);
  const jwk = keys.find(key => key.kid === header.kid);
  if (!jwk) return null;

  const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const valid = await crypto.subtle.verify({ name: "RSASSA-PKCS1-v1_5" }, publicKey, decodeBase64Url(parts[2]), signed);
  return valid ? claims : null;
}

async function requireUser(request, env) {
  const claims = await verifyAccessJwt(request, env);
  if (!claims || !claims.email) return { error: json({ error: "unauthorized" }, 401) };
  const user = await env.DB.prepare(
    "SELECT id, company_id, email, full_name, role, unit_name FROM users WHERE lower(email)=lower(?) AND is_active=1 LIMIT 1"
  ).bind(claims.email).first();
  if (!user) return { error: json({ error: "forbidden" }, 403) };
  return { user };
}

async function publicProfile(env, companySlug, profileSlug) {
  const profile = await env.DB.prepare(`
    SELECT p.id, p.slug, p.full_name, p.job_title, p.department, p.photo_url,
           p.phone, p.email, p.website_url, p.intro, p.status,
           c.name AS company_name, c.logo_url AS company_logo_url, c.website_url AS company_website_url,
           c.brand_primary, c.brand_accent
    FROM profiles p JOIN companies c ON c.id=p.company_id
    WHERE c.slug=? AND p.slug=? AND c.is_active=1 LIMIT 1
  `).bind(companySlug, profileSlug).first();

  if (!profile || profile.status !== "active") return json({ status: "inactive", message: "این شناسه در حال حاضر فعال نیست." }, 410);

  const sections = await env.DB.prepare(
    "SELECT id, section_type, title, content_json, sort_order FROM profile_sections WHERE profile_id=? AND is_visible=1 ORDER BY sort_order ASC"
  ).bind(profile.id).all();

  return json({
    status: "active",
    company: {
      name: profile.company_name, logo_url: profile.company_logo_url,
      website_url: profile.company_website_url, brand_primary: profile.brand_primary,
      brand_accent: profile.brand_accent
    },
    profile: {
      slug: profile.slug, full_name: profile.full_name, job_title: profile.job_title,
      department: profile.department, photo_url: profile.photo_url, phone: profile.phone,
      email: profile.email, website_url: profile.website_url, intro: profile.intro
    },
    sections: (sections.results || []).map(section => ({
      id: section.id, type: section.section_type, title: section.title,
      content: JSON.parse(section.content_json || "{}"), order: section.sort_order
    }))
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type,Cf-Access-Jwt-Assertion" } });
    }

    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return json({ ok: true, service: "chimiaran-identity-api" });
      }

      if (url.pathname === "/api/health/db" && request.method === "GET") {
        const check = await env.DB.prepare("SELECT 1 AS connected").first();
        return json({ ok: true, database: check?.connected === 1 ? "connected" : "unknown" });
      }

      const publicMatch = url.pathname.match(/^\/api\/public\/([a-z0-9-]+)\/([a-z0-9-]+)$/);
      if (publicMatch && request.method === "GET") {
        return publicProfile(env, publicMatch[1], publicMatch[2]);
      }

      if (url.pathname === "/api/admin/profiles" && request.method === "GET") {
        const auth = await requireUser(request, env);
        if (auth.error) return auth.error;
        if (!["super_admin", "company_admin", "manager"].includes(auth.user.role)) return json({ error: "forbidden" }, 403);
        const result = await env.DB.prepare(
          "SELECT id, slug, full_name, job_title, department, status, updated_at FROM profiles WHERE company_id=? ORDER BY updated_at DESC"
        ).bind(auth.user.company_id).all();
        return json({ profiles: result.results || [] });
      }

      return json({ error: "not_found" }, 404);
    } catch (error) {
      return json({ error: "internal_error", message: "در پردازش درخواست خطایی رخ داد." }, 500);
    }
  }
};
