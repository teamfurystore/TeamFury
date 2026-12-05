# TEAM FURY — Production Deployment Guide

Follow these steps in order to deploy **TEAM FURY** to Vercel with **Clerk**, **Resend**, and **Supabase** configured for production.

---

## Step 1: Prepare Your Code (Do Not Upload Secrets)

1. Use [`TeamFury-deploy.zip`](./TeamFury-deploy.zip) (or push your clean source code to GitHub).
   - It already excludes `.env.local`, `node_modules`, `.next`, `.next_corrupt`, and the unrelated `Test` folder.
   - **Never** upload `.env.local` or commit secret keys into GitHub or Markdown files.
   - *(Optional cleanup for your PC later: run `chkdsk D: /f` in an elevated Command Prompt if you want to delete the old corrupted `.next_corrupt` folder.)*

---

## Step 2: Set Up Resend for Production Emails

Your domain `teamfury.store` is already added in Resend, but its DNS records are not verified yet. Until verified, Resend only delivers to `teamfury.store@gmail.com`.

### 2.1 Add DNS Records for `teamfury.store`
Log in to your domain DNS provider (Cloudflare, GoDaddy, Namecheap, etc.) and add these records:

| Type | Name / Host | Value / Target | Priority | Proxy (if Cloudflare) |
| :--- | :--- | :--- | :--- | :--- |
| **TXT** | `resend._domainkey` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDHUIxgt2niWXr+ZELnns5mq5LF4dPJuNsWB/tqeNXRMfsuusaIplA1z0m9JdhCSOL1ucFzUtqY1Q4IhG0oMX4A99sdfb6yRdRofaxRMtO7p4IOFn5UpEIYRDZsS3CKOoOWX5gIRwoAGCq3YvRNtiXfLkG8efKEwjXhQWxDmMgbGwIDAQAB` | — | DNS Only |
| **MX** | `send` | `feedback-smtp.us-east-1.amazonses.com` | `10` | DNS Only |
| **TXT** | `send` | `v=spf1 include:amazonses.com ~all` | — | DNS Only |
| **CNAME** | `rsend` | `send.forge.rmta.net` | — | **DNS Only (Grey Cloud)** |

### 2.2 Verify Domain in Resend
1. Go to [resend.com/domains](https://resend.com/domains) and open **`teamfury.store`**.
2. Click **Verify DNS Records**.
3. Wait until the domain status turns **Verified** (usually a few minutes after DNS updates).
4. Once verified, you will use `Team Fury Support <support@teamfury.store>` as your `EMAIL_FROM` in Vercel (replacing `onboarding@resend.dev`).

---

## Step 3: Set Up Clerk for Production Login

Currently `.env.local` uses Clerk **Development** keys (`pk_test_...` and `sk_test_...`). Production requires a Clerk **Production Instance** and **Live** keys (`pk_live_...` and `sk_live_...`).

### 3.1 Create Your Production Instance
1. Open the [Clerk Dashboard](https://dashboard.clerk.com/) and select your project.
2. Click the environment switcher at the top (**Development** → **Production** → **Create production instance**).
3. Choose to clone your existing settings from Development when prompted.

### 3.2 Connect Your Domain in Clerk
1. In your Clerk **Production** instance, go to **Configure → Domains**.
2. Enter your primary production domain: `www.teamfury.store` (make sure this matches the primary domain you set in Vercel in Step 6).
3. Clerk will give you DNS records (usually 5 `CNAME` records such as `clerk`, `accounts`, `clkmail`, `clk._domainkey`, `clk2._domainkey`).
4. Add all of those `CNAME` records to your DNS provider (**DNS Only / Proxy OFF** if using Cloudflare).
5. Click **Verify** in Clerk and wait until SSL certificates show active.

### 3.3 Configure OAuth (Google Login, etc.) for Production
> **Important:** Clerk's shared dev OAuth credentials do **not** work in Production.
1. In Clerk **Production → SSO Connections**, open each enabled provider (for example, Google).
2. Copy the Clerk Production **Authorized Redirect URI**.
3. In Google Cloud Console (or the provider's developer portal), create/update your OAuth Client ID & Secret with that redirect URI and paste them into Clerk Production.

### 3.4 Verify Paths & Copy Live API Keys
1. In Clerk **Production → Paths**, confirm your app routes match:
   - Sign-in path: `/login`
   - Sign-up path: `/signup`
   - Fallback redirect after sign-in/sign-up: `/`
2. Go to **Configure → API Keys** in your **Production** instance and copy:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (`pk_live_...`)
   - `CLERK_SECRET_KEY` (`sk_live_...`)

---

## Step 4: Check Supabase Settings

1. **Database Schema**: Ensure all tables (`products`, `reviews`, `contacts`, `tickets`, `ticket_messages`, `ticket_activity_log`, `notifications`, `email_outbox`, `profiles`) and the updated constraints from [`supabase/fix-constraints.sql`](./supabase/fix-constraints.sql) are applied to your Supabase project.
2. **Storage Buckets**: Confirm both storage buckets exist in Supabase Storage:
   - `Thumbnails` (used for shop product images)
   - `ticket-attachments` (used for support ticket screenshots)
3. **Auth URL Configuration**: In Supabase Dashboard → **Authentication → URL Configuration**:
   - Set **Site URL** to `https://www.teamfury.store`
   - Add `https://www.teamfury.store/**` to **Redirect URLs**

---

## Step 5: Add Environment Variables in Vercel

In **Vercel → Your Project → Settings → Environment Variables**, add the following variables for **Production** (check **Production**, and optionally Preview if needed):

### A. Supabase *(copy exact values from your `.env.local`)*
| Variable Name | Value |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL (`https://xxxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase publishable/anon key |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Same Supabase publishable/anon key |
| `SUPABASE_SECRET_KEY` | Your Supabase secret/service-role key |
| `SUPABASE_SERVICE_ROLE_KEY` | Same Supabase secret/service-role key |

### B. Website & Admin Config *(updated from localhost)*
| Variable Name | Value |
| :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | `https://www.teamfury.store` |
| `NEXT_PUBLIC_FURY_API_BASE_URL` | `https://www.teamfury.store` |
| `ADMIN_NOTIFY_EMAIL` | `teamfury.store@gmail.com` |
| `ADMIN_EMAILS` | `owner@teamfury.store,support@teamfury.store,admin@teamfury.store,vaibhavpatil@gmail.com,teamfury.store@gmail.com,vaibhavpatilpro@gmail.com` |

### C. Clerk *(use your new **Live** keys from Step 3 — NOT `pk_test_` / `sk_test_`)*
| Variable Name | Value |
| :--- | :--- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `pk_live_...` *(from Clerk Production)* |
| `CLERK_SECRET_KEY` | `sk_live_...` *(from Clerk Production)* |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/login` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/signup` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | `/` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | `/` |

### D. Resend Email *(updated after Step 2 domain verification)*
| Variable Name | Value |
| :--- | :--- |
| `RESEND_API_KEY` | Your Resend API key (`re_...`) |
| `EMAIL_FROM` | `Team Fury Support <support@teamfury.store>` |

> **Note:** `NEXT_PUBLIC_*` variables are baked in at build time. Always trigger a fresh **Redeploy** in Vercel after adding or editing them.

---

## Step 6: Connect Domain & Deploy on Vercel

1. Push your project to GitHub (or import the contents of `TeamFury-deploy.zip` into a new GitHub repo) and import it into Vercel.
2. Confirm build settings:
   - Framework Preset: **Next.js**
   - Install Command: `npm install`
   - Build Command: `npm run build`
3. Go to **Vercel → Settings → Domains** and add:
   - `www.teamfury.store` *(Primary domain)*
   - `teamfury.store` *(Set to **308 Redirect → `www.teamfury.store`**)*
   > Keeping `www.teamfury.store` as the single primary domain prevents Clerk sessions and admin login cookies (`sb-access-token`) from splitting between apex and `www`.
4. Update DNS records at your domain registrar as instructed by Vercel (`A` record for `@` and `CNAME` for `www`).
5. Go to **Deployments → Redeploy** (uncheck "Use existing Build Cache" the first time after adding production env vars).

---

## Step 7: Post-Deployment Test Checklist

Once live at `https://www.teamfury.store`:

- [ ] **Homepage & Footer**: Confirm pages load cleanly and the footer renders at the bottom.
- [ ] **Storefront**: Open `/shop` and `/vp` and confirm product images load from Supabase.
- [ ] **Customer Auth (Clerk)**: Sign up or log in at `/login` using a real user email (ensure no "Development mode" badge appears).
- [ ] **Support Ticket Creation**: Create a test ticket at `/support/new`:
  - Confirm customer receives confirmation email **directly** at their inbox (from `support@teamfury.store`).
  - Confirm admin receives alert email at `teamfury.store@gmail.com`.
- [ ] **Admin Panel**: Sign in at `/admin`:
  - Check **Products**, **Reviews**, **Contacts**, and **Support Tickets** tabs.
  - Open the test ticket → click **Claim Ticket** → confirm customer sees the **Claimed** banner and receives the assignment email.
  - Mark the ticket **Resolved** with a message → confirm customer receives the resolution email.
  - Test **Delete Ticket** to confirm cleanup in database and storage.
