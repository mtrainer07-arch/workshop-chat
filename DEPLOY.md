# Workshop Chat — Deployment Guide

## Option 1: Deploy to Render (Recommended — Free)

1. **Create a GitHub repo**
   - Go to https://github.com/new
   - Create a new repo (e.g., `workshop-chat`)
   - Push this project folder to it:
     ```
     cd workshop-chat
     git init
     git add .
     git commit -m "Initial commit"
     git branch -M main
     git remote add origin https://github.com/YOUR_USERNAME/workshop-chat.git
     git push -u origin main
     ```

2. **Deploy on Render**
   - Go to https://render.com and sign up (free)
   - Click **New → Web Service**
   - Connect your GitHub repo
   - Render will auto-detect the settings from `render.yaml`
   - If it doesn't, use these settings:
     - **Build Command:** `npm install`
     - **Start Command:** `node server.js`
   - Click **Create Web Service**
   - Your app will be live at something like `https://workshop-chat-xxxx.onrender.com`

3. **Share the URL with workshop attendees!**

> **Note:** Render's free tier may spin down after 15 minutes of inactivity. The first visitor after a spin-down may wait ~30 seconds. To avoid this during the workshop, just visit the URL a few minutes before starting.

---

## Option 2: Deploy to Glitch (Alternative — Free)

1. Go to https://glitch.com
2. Click **New Project → Import from GitHub**
3. Paste your GitHub repo URL
4. Glitch will auto-build and give you a URL like `https://your-project.glitch.me`

---

## Option 3: Run Locally

```bash
cd workshop-chat
npm install
node server.js
```

Open http://localhost:3000 in your browser. (Only works on your local network.)

---

## Tips for the Workshop

- The chat works great on phones — attendees just open the URL in their mobile browser
- Each person gets a random anonymous name (like "SwiftFox42")
- Clicking someone's name in the chat opens a private conversation
- The sidebar shows everyone online and highlights unread private messages
- Works well with 100+ simultaneous users
