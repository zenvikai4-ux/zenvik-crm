# Zenvik CRM

Full-stack WhatsApp outreach CRM for Zenvik AI.

## Stack
- **Frontend**: React + Vite + Tailwind CSS
- **Backend**: Node.js + Express (Railway)
- **Database**: Supabase (`tacokztxcrzlomgeqfdh`)
- **WhatsApp**: Meta WABA (existing Zenvik number)

## Screens
1. Contacts — import Excel, search/filter leads
2. WhatsApp Inbox — real-time chat view, AI/manual labels, take over
3. Pipeline — kanban with 6 stages
4. Dashboard — metrics, notifications, outreach controls
5. Demos — upload videos per product, auto-send rules
6. Products — add/edit products with templates, pricing, auto-send rules

## Quick start

```bash
# 1. Run Supabase migrations
# Paste supabase/migrations.sql into your Supabase SQL editor

# 2. Backend
cd backend && cp .env.example .env  # fill in values
npm install && npm run dev

# 3. Frontend
cd frontend && cp .env.example .env  # fill in values
npm install && npm run dev
```

## Deploy
- Backend → Railway (same as zenvik-gym-server pattern)
- Frontend → Vercel or Netlify
