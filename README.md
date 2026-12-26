# Derby's Collection — Interactive Menswear Showroom (Ghana)

Modern e-commerce storefront for **Derby's Collection**, featuring a `VARDE`-inspired Interactive Walk-In Showroom, Retail (`GH₵ 270`) & Wholesale (`GH₵ 240`, 3+ sets mix & match) pricing engine, sizes `L – 3XL`, Paystack MoMo/Card checkout, WhatsApp concierge ordering, and a thumb-friendly Phone Admin Dashboard.

## Run Locally

```bash
cd "C:\Users\USER\Downloads\derbys-collection"
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the Interactive Showroom, or [http://localhost:3000/admin](http://localhost:3000/admin) for the Phone Admin Dashboard (default PIN: `2026`).

## Environment Variables (`.env.local`)

Copy `.env.example` to `.env.local` and configure:

- `NEXT_PUBLIC_SITE_URL` — Your live domain (e.g., `https://derbyscollection.com`)
- `NEXT_PUBLIC_WHATSAPP_NUMBER` — Ghana WhatsApp Business number without `+` (e.g., `233551234567`)
- `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` & `PAYSTACK_SECRET_KEY` — From your Paystack Ghana dashboard
- `ADMIN_PIN` — Change from `2026` before deploying live
- `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` — Optional; run `supabase/migrations/001_init.sql` in Supabase SQL Editor to persist orders/stock in Postgres on Vercel

## Paystack Webhook URL

Set your Paystack webhook URL to:

`https://<your-domain>/api/paystack/webhook`
