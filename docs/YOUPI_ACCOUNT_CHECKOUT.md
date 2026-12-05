# YouPI account checkout setup

Account purchases use YouPI. VP orders remain on the existing WhatsApp flow.

## 1. Database

Apply [`supabase/account-orders.sql`](../supabase/account-orders.sql) to the Team Fury Supabase project before enabling checkout. The server uses the service role client after checking Clerk ownership or admin access; keep the service role key server-only.

## 2. Team Fury environment

Set these values in the Team Fury environment (see `.env.example`):

- `YOUPI_API_URL`: payment API origin, for local development `http://localhost:6100`.
- `YOUPI_MERCHANT_ID`: YouPI merchant UUID.
- `YOUPI_MERCHANT_KEY`: that merchant's API key, used only in the server-to-server create-payment request.
- `YOUPI_WEBHOOK_SECRET`: that merchant's webhook HMAC secret. This is separate from its API key.
- `ACCOUNT_ORDER_ENCRYPTION_KEY`: stable 32-byte key encoded as 64 hex characters. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Back it up securely; existing credentials and OTPs cannot be decrypted after key loss or rotation.
- `NEXT_PUBLIC_SITE_URL`: the canonical Team Fury origin, such as `http://localhost:3000` locally.

Do not commit these secrets. The same encryption key must be configured in every Team Fury instance that serves these orders.

## 3. YouPI merchant settings

Configure the merchant webhook URL as `{NEXT_PUBLIC_SITE_URL}/api/webhooks/youpi` and copy the merchant's webhook HMAC secret into `YOUPI_WEBHOOK_SECRET`. For local development, YouPI must be able to reach the Team Fury process at that URL. Its outbound webhook protection blocks private addresses by default, so enable `YOUPI_ALLOW_PRIVATE_WEBHOOKS=true` only in the local YouPI environment. Allow `http://localhost:3000` in `YOUPI_ALLOWED_RETURN_ORIGINS`. Keep the API and checkout services on the ports in `Test/YouPI-PG/.env.example`.

For a hosted deployment, use a publicly reachable HTTPS webhook URL and add that exact storefront origin to YouPI's return-origin allowlist. Do not enable private webhooks in production.

## Settlement behavior

The signed `RECONCILED` UPI event is the only event that moves an order into fulfillment. `OBSERVED_SUCCESS`, `MANUAL_REVIEW`, COD `SUCCESS`, and other events do not release account credentials. This follows the current YouPI merchant contract, which treats an observer match as un-reconciled until it matches a bank statement line.
