# راه‌اندازی زیرساخت Cloudflare

این سند وضعیت واقعی راه‌اندازی و مراحل باقی‌مانده را ثبت می‌کند.

## وضعیت تأییدشده
- مخزن GitHub: `Ernestobit/chimiaran-digital-identity`
- دیتابیس D1: `chimiaran-identity`
- جداول اصلی: `companies`، `users`، `profiles`، `profile_sections`، `audit_logs`
- Worker: `chimiaran-identity-api`
- اتصال D1 در تنظیمات Wrangler با binding برابر `DB` تعریف شده است.
- آدرس عمومی Worker: `https://chimiaran-identity-api.hr-moghimi75.workers.dev`
- `GET /api/health` با موفقیت آزمایش شده است.
- `GET /api/health/db` با پاسخ `{"ok":true,"database":"connected"}` آزمایش شده است.

## ۱) اتصال GitHub و استقرار
مخزن GitHub به Cloudflare Workers متصل شده است. فایل تنظیمات Worker در `worker/wrangler.toml` قرار دارد و مسیر Deploy در پروژه Cloudflare باید با پوشه `worker` هماهنگ باشد.

## ۲) تنظیم Cloudflare Access برای API مدیریت
پیش از استفاده از هر مسیر مدیریتی، احراز هویت باید فعال شود.

1. وارد داشبورد Cloudflare Zero Trust شوید.
2. در بخش Access، یک برنامه از نوع Self-hosted ایجاد کنید.
3. برای شروع، دامنه برنامه را روی زیردامنه Worker قرار دهید: `chimiaran-identity-api.hr-moghimi75.workers.dev`.
4. یک Policy از نوع Allow بسازید و فقط ایمیل مدیران مجاز را وارد کنید.
5. Application Audience (AUD) را از جزئیات برنامه کپی کنید.
6. دامنه تیم Zero Trust را بدون `https://` یادداشت کنید؛ معمولاً به شکل `<team-name>.cloudflareaccess.com` است.
7. این دو مقدار را در تنظیمات Worker به‌صورت Variables ثبت کنید:
   - `ACCESS_TEAM_DOMAIN`
   - `ACCESS_AUD`

هیچ رمز عبور، API Token یا کلید خصوصی را در GitHub یا گفتگو قرار ندهید. Audience Tag و نام دامنه تیم، تنظیمات عمومی برنامه‌اند اما همچنان فقط در داشبورد ثبت شوند.

## ۳) ثبت کاربر مدیریتی
پس از تنظیم Access، ایمیل مجاز باید در جدول `users` نیز برای همان شرکت و با نقش مناسب ثبت شود. داشتن نشست Access به‌تنهایی کافی نیست؛ Worker کاربر را در دیتابیس هم بررسی می‌کند.

## ۴) مسیرهای فعلی
- `GET /api/health`: بررسی پاسخ‌گویی Worker
- `GET /api/health/db`: بررسی اتصال خواندنی به D1
- `GET /api/public/{company-slug}/{profile-slug}`: دریافت پروفایل فعال
- `GET /api/admin/profiles`: فهرست پروفایل‌های شرکت برای کاربر احراز هویت‌شده و مجاز

## ۵) محدودیت‌ها و کارهای باقی‌مانده
این سامانه هنوز نسخه اولیه زیرساخت است و برای بهره‌برداری عمومی آماده نیست. موارد زیر باید پیش از استفاده واقعی تکمیل و آزمایش شوند:
- پیکربندی و آزمون Cloudflare Access
- ایجاد، ویرایش، انتشار، تعلیق و غیرفعال‌سازی پروفایل
- مدیریت بخش‌های پویا و ترتیب نمایش آن‌ها
- ثبت کامل رویدادها در `audit_logs`
- محدودسازی CORS به دامنه‌های واقعی رابط کاربری
- رابط مدیریت و گردش تأیید تغییرات کارکنان
- ذخیره فایل و تصویر با Cloudflare R2
- آزمون امنیتی و بازیابی/پشتیبان‌گیری

تا پیش از تکمیل این موارد، اطلاعات واقعی کارکنان یا داده‌های حساس را وارد سامانه نکنید.
