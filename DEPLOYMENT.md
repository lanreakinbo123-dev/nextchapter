# Hosting Next Chapter on nextchaptercv.com

## Quick decision guide

| Option | Cost/mo | Ease | Verdict |
|--------|---------|------|---------|
| **Railway** (app + Postgres, one bill) | ~$8–10 (or ~$5 with free Neon DB) | ★★★★★ | **Recommended** |
| **Render** (web) + free Neon Postgres | ~$7 | ★★★★ | Great alternative |
| Vercel (free) + free Neon Postgres | $0 | ★★★★★ | Also excellent, if you want $0 |
| Namecheap shared hosting (cPanel) | ~$3–6 | ✗ | **Doesn't work** — it's PHP/WordPress oriented; this app is Next.js (Node) + PostgreSQL and needs a build step + API server |
| Namecheap VPS | ~$9+ | ★★ | Works, but you'd be the sysadmin (nginx, PM2/Docker, SSL, backups) — hardest to maintain |

**Best combo: keep Namecheap for the domain** (you already have it) and host the app on Railway. Pointing Namecheap's DNS to Railway is free and takes 5 minutes in the Namecheap dashboard.

You'll use the same 2 files regardless of host:
- **`schema.sql`** — paste once into your database's SQL editor
- **`DATABASE_URL`** — one environment variable pointing at your Postgres

---

## STEP 0 — Push your code to GitHub (any host)

```bash
git init
git add .
git commit -m "Next Chapter — AI CV platform"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/nextchapter.git
git push -u origin main
```

(The included `.gitignore` keeps `.env` out of the repo.)

---

## OPTION A — RAILWAY (recommended, ~$5–10/mo, everything in one dashboard)

1. **Sign up** at https://railway.app using your GitHub account.
2. **New Project → Deploy from GitHub repo** → select your `nextchapter` repo.
   - Keep the default provider (Nixpacks). It auto-detects Next.js
     (build: `next build`, start: `next start`).
3. **Add the database:** project screen → **"+ New" → "Database" → "PostgreSQL"**
   → pick **512 MB / 10 GB** → **Provision**.
4. **Get the connection string:** click the PostgreSQL service → **Connect** tab
   → **Generate** → copy the connection string it creates.
5. **Connect the app:** click your web service → **Variables** tab → add
   `DATABASE_URL` = the string from step 4 → save. The service redeploys automatically.
6. **Create the tables:** PostgreSQL service → **"Query" tab** → paste the entire
   contents of **`schema.sql`** → run. You should see 4 tables.
7. **Test it:** web service → **Settings → Networking → "Generate Domain"** →
   open the `https://xxx.up.railway.app` URL. Your site should load. 🎉
8. **Add your domain:** same Networking tab → **"Add Domain"** → enter
   `nextchaptercv.com`. Railway will display the exact DNS records you need.
9. **Point Namecheap's DNS:** Namecheap → **Domain List → nextchaptercv.com → Manage
   → Advanced DNS**:
   - Delete any existing A records for host `@` (Namecheap's default "parking" records).
   - **A record:** host `@`, value = the IP Railway displayed → Auto TTL.
   - **CNAME:** host `www`, target = your `xxx.up.railway.app` domain → Auto TTL.
   - Save. Wait 5–30 minutes. Railway's dashboard turns green = connected, and
     Railway automatically provisions free SSL (HTTPS).
10. Done: **https://nextchaptercv.com** is live. Every future `git push` to `main`
    auto-deploys a new version.

> **If the build fails** on Railway: web service → Settings → Deploy → set
> Build Command = `npm run build` and Start Command = `next start -p $PORT`.

### Staying at ~$5/mo
Railway Hobby ($5/mo, includes $5 usage credit) + Railway Postgres (~$5) ≈ $8–10/mo.
To keep it at **~$5/mo**, use a **free** Postgres instead: create a project at
**neon.tech**, run `schema.sql` in its SQL editor, and put that connection string in
`DATABASE_URL`. Your traffic is tiny — the free tier is more than enough.

---

## OPTION B — RENDER (alternative, ~$7–14/mo)

1. **Push to GitHub** (Step 0).
2. Go to https://render.com → sign in with GitHub → **New → Web Service** →
   connect your repo. It auto-detects Next.js (Build: `npm run build`, Start: `npm start`).
3. Choose the **Starter plan ($7/mo)** and deploy.
4. **Database (pick one):**
   - **Free:** create a project at **neon.tech** → run `schema.sql` in its SQL editor → copy the connection string.
   - **Paid:** Render → New → **PostgreSQL** ($7/mo) → run `schema.sql` in its Query tab → copy the connection string.
5. **Connect:** Web Service → **Environment** tab → add `DATABASE_URL` = your string →
   save (triggers a redeploy).
6. **Domain:** Web Service → **Settings → Domains → Add Domain** →
   `nextchaptercv.com` (+ `www.nextchaptercv.com`). Render shows you the DNS records.
7. **Namecheap DNS:** Advanced DNS →
   - **A record** `@` → the IP Render gives you (or a CNAME if Render offers one)
   - **CNAME** `www` → your `xxx.onrender.com` service domain
   - Remove old parking records. HTTPS certificate is issued automatically.

---

## OPTION C — VERCEL (free, if you change your mind)

1. Push to GitHub → vercel.com → import repo (auto-detects Next.js).
2. Env var `DATABASE_URL` = free **neon.tech** connection string (run `schema.sql` there).
3. Settings → Domains → add `nextchaptercv.com` → DNS at Namecheap:
   - A record `@` → `76.76.21.21`
   - CNAME `www` → `cname.vercel-dns.com`

---

## Paystack (your payments)

Keep the existing hosted Paystack links:

- Weekly ₦5,000 → `https://paystack.shop/pay/20knk7t8-x`
- Monthly ₦20,000 → `https://paystack.shop/pay/sib3xbc6ly`

They live in `src/components/DocumentStudio.tsx` (search `PAYSTACK_LINKS`).

Downloads stay locked until the server confirms a successful Paystack payment. The old
**I've Paid** button is no longer enough.

The app uses the Paystack secret already available in the host environment. Do not
rename or replace that existing value.

### Job Description CV Matcher (₦2,000)

The matcher is on by default after deploy. It uses the same live Paystack secret
already set on Railway (`PAYSTACK_SECRET_KEY` or the existing host alias). Checkout
sends exactly `200000` kobo, currency `NGN`, and metadata `service_code=jd_cv_matcher`.
The server verifies the payment on return and on the Paystack webhook before analysis.

To switch the matcher off without a code change:

- Set `FEATURE_JD_MATCHER=false` on the host, or
- Set `service_settings.feature_jd_matcher` to `0`

Leave `FEATURE_JD_MATCHER` unset to keep the default on.

### Supporting Statement Generator (₦10,000 / 7 days)

The Supporting Statement Generator is on by default after deploy. It uses the same
live Paystack secret already set on Railway. Checkout sends exactly `1000000` kobo,
currency `NGN`, and metadata `service_code=supporting_statement_week`. The 7-day
window starts at payment. A weekly or monthly CV pass does not unlock this service,
and a supporting-statement payment does not unlock CV downloads.

To switch it off without a code change:

- Set `FEATURE_SUPPORTING_STATEMENT=false` on the host, or
- Set `service_settings.feature_supporting_statement` to `0`

Leave `FEATURE_SUPPORTING_STATEMENT` unset to keep the default on.

### LinkedIn Profile Optimiser (₦5,000 / 7 days)

The LinkedIn Profile Optimiser is on by default after deploy. Checkout sends exactly
`500000` kobo, currency `NGN`, and metadata `service_code=linkedin_optimiser_week`.
₦5,000 is also the CV Weekly Pass price, so entitlement is decided by service code,
never by amount. A LinkedIn payment does not unlock CV downloads, and a CV Weekly
Pass does not unlock LinkedIn downloads.

To switch it off without a code change:

- Set `FEATURE_LINKEDIN_OPTIMISER=false` on the host, or
- Set `service_settings.feature_linkedin_optimiser` to `0`

Leave `FEATURE_LINKEDIN_OPTIMISER` unset to keep the default on.

### Recommended Paystack dashboard settings

These hosted payment pages do not currently send customers back to nextchaptercv.com.
Customers can still unlock by entering the email they paid with, or the transaction
reference from the Paystack receipt.

For a smoother return:

- On each payment page, set the success **redirect / callback URL** to
  `https://nextchaptercv.com/`
- Optionally set the webhook URL to `https://nextchaptercv.com/api/paystack/webhook`

### How a paid customer unlocks a download

1. Pay with the weekly or monthly Paystack link.
2. Return to Next Chapter.
3. Enter the email used at checkout, or the Paystack transaction reference.
4. The server verifies the payment with Paystack, then sets a secure cookie.
5. PDF and Word downloads work for the pass window (7 days weekly, 30 days monthly).

## Email login codes (Resend)

Password login still works if email is not configured. To send one-time login codes:

1. Create a free account at https://resend.com and add the sending domain `nextchaptercv.com`.
2. Add the DNS records Resend shows (SPF, DKIM, and usually a return-path CNAME) at Namecheap.
3. Wait until Resend marks the domain as verified.
4. Create an API key and set these host environment variables:
   - `RESEND_API_KEY` — the Resend API key. Do not commit it.
   - `EMAIL_FROM` — for example `Next Chapter <login@nextchaptercv.com>`
5. Redeploy after saving the variables.

Until the domain is verified, Resend will reject mail from `nextchaptercv.com`. The free plan can send from `beth.t@example.com` only to the Resend account email, which is useful for a first test.

If `RESEND_API_KEY` or `EMAIL_FROM` is missing, the site keeps running: people can still log in with email and password, and the one-time code option shows a clear error.

## Gmail / Google sign-in

Password login and emailed login codes still work if Google is not configured. To let people continue with Gmail:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Configure the OAuth consent screen. Add the scopes `openid`, `email`, and `profile`.
3. Create an OAuth client of type **Web application**.
4. Add these **Authorized JavaScript origins**:
   - `https://nextchaptercv.com`
   - `https://www.nextchaptercv.com`
   - `http://localhost:3000` for local testing
5. Add these **Authorized redirect URIs** (scheme, host, and path must match exactly):
   - `https://nextchaptercv.com/api/auth/google/callback`
   - `https://www.nextchaptercv.com/api/auth/google/callback`
   - `http://localhost:3000/api/auth/google/callback` for local testing
6. Set these host environment variables. Do not commit the real values:
   - `GOOGLE_CLIENT_ID` — the OAuth client ID
   - `GOOGLE_CLIENT_SECRET` — the OAuth client secret
7. Optional: set `GOOGLE_REDIRECT_URI` if the public callback must be a fixed URL, or `APP_URL` such as `https://nextchaptercv.com`.
8. Redeploy after saving the variables.

A Google sign-in creates the account when that verified email is new, and it opens the existing account when the email already belongs to a password or email-code login. Saved drafts stay attached to that email. The same `nc_account` session cookie is used.

If `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is missing, the Gmail button stays hidden, `/api/auth/google` returns people to the studio with a clear message, and email login still works. The button cannot complete a real Google sign-in until those credentials exist and the callback URL is allowed in Google Cloud.

## After launch — check your data

In your Neon/Railway/Render database console you can inspect:
- `subscriptions` — every checkout attempt (plan, amount, email)
- `leads` — free playbook signups
- `documents` — every generated CV (with ATS score)

## Production notes (worth doing later)

- Download unlock is enforced on `/api/export` and `/api/export-docx`. Verification
  uses the Paystack secret already present on the host.
- Set the optional `OPENAI_API_KEY` env var on your host for smarter AI generation.
- Backups: Railway/Neon/Render all have one-click backup options on their dashboards.
