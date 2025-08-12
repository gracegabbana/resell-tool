# Resale Listing Generator (Zero-code Vercel + GitHub)

A simple web app that generates **SEO titles/descriptions per platform** (Depop, eBay, Poshmark, Mercari) and a **pricing range** based on **sold eBay comps**.

- Prioritizes **trending categories** from `public/trends.json` (edit this file any time; redeploys automatically).
- Upload **1–10 photos** + optional notes.
- Outputs copy-paste blocks per platform and a pricing band from **Quick Sale** → **Right Buyer**.

## Deploy (5 minutes)

1. Create a new GitHub repo and upload the **contents of this folder at repo root**.
2. In Vercel → **Add New Project** → Import the repo.
3. Add **Environment Variables** (Production):
   - `OPENAI_API_KEY` = your OpenAI key
   - `EBAY_APP_ID` = your eBay App ID (Client ID from developer.ebay.com)
4. Deploy. Open your site.

## Where trends come from
The app fetches `public/trends.json` at runtime and instructs the model to **use those tags first**. You can update this file in GitHub any time to keep it fresh.

## How pricing works
We call eBay **Finding API / findCompletedItems** with a compact query (brand + item + top attributes). We combine **sold price + shipping**, compute percentiles:
- Quick Sale → 25th percentile
- Median → 50th percentile
- Right Buyer → 90th percentile

## Local Dev (optional)
```bash
npm install
npm run dev
```

## Notes
- Images are sent as base64 data URLs to OpenAI for analysis; they are not stored server-side.
- If eBay returns few comps, ranges may be broad; use judgment.
