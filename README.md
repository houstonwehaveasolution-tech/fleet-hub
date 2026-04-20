# R&B Ventures — Fleet Acquisition Hub

Internal tool for vehicle acquisition from Facebook Marketplace. Includes VIN decoder, deal calculator, screening checklist, and seller message templates.

## Features

- **VIN Scanner** — Tries NHTSA live API first, falls back to offline VIN database. Detects make, model, year, transmission type (auto-flags Nissan CVTs), engine, doors, and assembly. Also pulls NHTSA recall data when available.
- **Deal Calculator** — Calculates payback months, Year 1 ROI, and annual net revenue based on $1,199/month rental rate.
- **Screening Checklist** — 5-stage inspection flow from pre-contact through fleet deployment with critical item tracking.
- **Message Templates** — Tap-to-copy seller messages for Marketplace outreach.

## Deploy to Vercel (5 minutes)

### Option A: GitHub → Vercel (recommended)

1. Create a GitHub account at github.com (if you don't have one)
2. Create a new repository named `fleet-hub`
3. Upload all files from this project folder to the repo
4. Go to [vercel.com](https://vercel.com) and sign in with GitHub
5. Click "Import Project" → select your `fleet-hub` repo
6. Vercel auto-detects Vite/React — click "Deploy"
7. Your app is live at `fleet-hub-xxxxx.vercel.app`

### Option B: Vercel CLI (if you have Node.js)

```bash
npm install -g vercel
cd fleet-hub-deploy
npm install
vercel
```

### Custom Domain Setup

1. In Vercel dashboard → your project → Settings → Domains
2. Add `fleet.randbventures.com` or `hub.randbventures.com`
3. Vercel gives you DNS records to add at your domain registrar
4. SSL is automatic

## Local Development

```bash
npm install
npm run dev
```

Opens at http://localhost:5173

## Project Structure

```
fleet-hub-deploy/
├── index.html          # Entry point
├── package.json        # Dependencies
├── vite.config.js      # Build config
└── src/
    ├── main.jsx        # React mount
    ├── App.jsx         # Main app with all 4 tabs
    ├── vinDatabase.js  # VIN decoder (NHTSA + offline)
    └── fleetAnalysis.js # Fleet scoring engine
```

## R&B Ventures, LLC
Rentals. Done. Right.
(725) 777-1696 | Las Vegas, NV
