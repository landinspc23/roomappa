# RoomAI — Deployment Guide

Users visit your site, upload two photos, and get AI product recommendations.
**No API key input. No signup. Just works.**

---

## How it works

```
User browser  →  Your server (holds Gemini key)  →  Google Gemini AI  →  Results
```

Your Gemini key lives only on the server — never exposed to users.

---

## Step 1 — Get your free Gemini API key

1. Go to **https://aistudio.google.com/app/apikey**
2. Sign in with any Google account
3. Click **"Create API key"**
4. Copy the key (looks like `AIzaSy...`)

Free tier: 1,500 requests/day, 15/minute. No credit card needed.

---

## Step 2 — Deploy to Render (free hosting)

Render gives you a free server that stays always-on.

### 2a. Put your code on GitHub

1. Go to **https://github.com/new** and create a new repository (call it `roomai`)
2. Upload all the files from this folder:
   - `server.js`
   - `package.json`
   - `render.yaml`
   - `.gitignore`
   - `public/index.html`
   
   The easiest way: drag-and-drop all files onto the GitHub page after creating the repo.

### 2b. Deploy on Render

1. Go to **https://render.com** and sign up (free)
2. Click **"New +"** → **"Web Service"**
3. Connect your GitHub account and select your `roomai` repo
4. Render will auto-detect the settings from `render.yaml`. Just confirm:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** Free
5. Click **"Advanced"** → **"Add Environment Variable"**:
   - Key: `GEMINI_API_KEY`
   - Value: paste your key from Step 1
6. Click **"Create Web Service"**

Render will build and deploy. In ~2 minutes you'll get a URL like:
`https://roomai.onrender.com`

**That's your live website. Share it with anyone.**

---

## Step 3 — Test it

1. Open your Render URL
2. Upload a dream room photo + your current room photo
3. Pick budget/style filters
4. Click "Find My Products"
5. Get 6 AI-curated product recommendations with Amazon links

---

## Alternative: Run locally on your computer

If you just want to test it on your own machine first:

```bash
# 1. Install Node.js from https://nodejs.org (LTS version)

# 2. Open a terminal in the roomai-server folder

# 3. Install dependencies
npm install

# 4. Create a .env file with your key
cp .env.example .env
# Edit .env and replace "your_gemini_key_here" with your actual key

# 5. Start the server
npm start

# 6. Open http://localhost:3000 in your browser
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Server is missing GEMINI_API_KEY" | Add the environment variable in Render dashboard → Environment |
| "Rate limit hit" | Free tier allows 15 req/min. Wait 60 sec and retry |
| Images not showing in products | Normal — Unsplash sometimes returns 404. The Amazon links still work |
| Render URL is slow on first load | Free tier "spins down" after 15 min idle. First request takes ~30s to wake up. Paid plan ($7/mo) stays always-on |

---

## Upgrading (optional)

To handle more users or add rate limiting per IP, upgrade Render to the $7/month Starter plan — it keeps the server always-on and gives you more compute.
