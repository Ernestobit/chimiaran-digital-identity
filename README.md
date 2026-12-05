# Chimiaran Digital Identity

سامانه هویت دیجیتال سازمانی؛ نسخه نمایشی اولیه با مسیر توسعه به پنل مدیریت و زیرساخت چندسازمانی.

## نسخه فعلی
- صفحه عمومی نمایشی: [مشاهده دمو](https://ernestobit.github.io/chimiaran-digital-identity/)
- طرح معماری و نقش‌ها: [ARCHITECTURE_FA.md](docs/ARCHITECTURE_FA.md)
- راهنمای زیرساخت: [CLOUDFLARE_SETUP_FA.md](docs/CLOUDFLARE_SETUP_FA.md)
- ساختار اولیه پایگاه داده: [schema.sql](database/schema.sql)
- اسکلت API: [Cloudflare Worker](worker/src/index.js)

## وضعیت
صفحه عمومی فعلی فعال است. API و دیتابیس به حساب Cloudflare متصل و مستقر نشده‌اند؛ بنابراین قابلیت مدیریت محتوا هنوز عملیاتی نیست.

## اصل امنیت
هیچ کلید محرمانه یا رمز عبوری در کد عمومی قرار نمی‌گیرد. مدیریت محتوا فقط پس از راه‌اندازی احراز هویت سمت سرور فعال خواهد شد.
