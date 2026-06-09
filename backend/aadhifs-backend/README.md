# 🌿 Aadhif's Wood Pressed Oils — Backend

Complete Node.js backend for order management, UPI tracking, and admin dashboard.

---

## 📁 Project Structure

```
aadhifs-backend/
├── server.js               ← Main entry point
├── .env                    ← Config (edit this!)
├── package.json
├── routes/
│   ├── orders.js           ← Order create / track / confirm API
│   ├── admin.js            ← Admin dashboard API (password-protected)
│   └── config.js           ← Public config endpoint for frontend
├── middleware/
│   └── db.js               ← File-based order storage (JSON)
├── data/
│   └── orders.json         ← Auto-created, stores all orders
└── public/
    ├── index.html          ← Your website (place it here)
    ├── admin.html          ← Admin panel (auto-served)
    └── script-integration.js ← New JS for your HTML (see Step 3)
```

---

## 🚀 Setup in 5 Minutes

### Step 1 — Install Node.js
Download from https://nodejs.org (LTS version)

### Step 2 — Install dependencies
```bash
cd aadhifs-backend
npm install
```

### Step 3 — Update your HTML
In your `index.html`, find the `<script>` block at the bottom.
**Replace the entire `<script>...</script>` block** with:

```html
<script src="/script-integration.js"></script>
```

Then copy your `index.html` into the `public/` folder.

### Step 4 — Edit .env
Open `.env` and update:
- `ADMIN_PASSWORD` — change to a strong password
- `WEBSITE_URL` — your domain when live

### Step 5 — Run the server
```bash
# Development (auto-restarts on changes)
npm run dev

# Production
npm start
```

Visit: http://localhost:3000

---

## 🔐 Admin Panel

Go to: http://localhost:3000/api/admin/panel

Login with your `ADMIN_PASSWORD` from `.env`

**Features:**
- View all orders in real-time
- Filter by status (Pending / Confirmed / Shipped etc.)
- Search by order ID or product name
- Update order status with one click
- Ping customer on WhatsApp with status update
- Export all orders as CSV
- Revenue and stats dashboard

---

## 📡 API Reference

### Public APIs (no auth)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Server health check |
| GET | `/api/config` | UPI ID, business info, shipping config |
| POST | `/api/orders/create` | Create a new order |
| GET | `/api/orders/track/:orderId` | Public order tracking |
| POST | `/api/orders/:orderId/payment-confirm` | Mark payment as sent |

### Admin APIs (requires `x-admin-password` header)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/dashboard` | All orders + stats |
| PATCH | `/api/admin/orders/:id/status` | Update order status |
| DELETE | `/api/admin/orders/:id` | Delete an order |
| GET | `/api/admin/orders/export` | Download CSV |

---

## 📦 Order Status Flow

```
pending → payment_claimed → confirmed → shipped → delivered
                                                     ↑
                                              (cancelled at any step)
```

---

## 🌐 Deploying to Production

### Option A — Render.com (Free, Recommended)
1. Push this folder to a GitHub repo
2. Go to render.com → New Web Service
3. Connect your GitHub repo
4. Set environment variables from `.env`
5. Build command: `npm install`
6. Start command: `npm start`
7. Done! You get a live URL.

### Option B — Railway.app (Easiest)
1. `npm install -g railway`
2. `railway login`
3. `railway up`

### Option C — Your own VPS (DigitalOcean/Hostinger)
```bash
# Install PM2 for process management
npm install -g pm2
pm2 start server.js --name "aadhifs"
pm2 startup
pm2 save
```

---

## 🗄️ Upgrading to MongoDB (Later)

When order volume grows, swap the file-based DB:

```bash
npm install mongoose
```

Then edit `middleware/db.js` — the comment at the bottom shows exactly what to change.

---

## 📞 Support
Business: Aadhif's Wood Pressed Oils, Coimbatore
Phone: 9500887900
