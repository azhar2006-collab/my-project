// ═══════════════════════════════════════════════
//  routes/admin.js — Admin Panel API
//  Password-protected order management
// ═══════════════════════════════════════════════

const express = require('express');
const router  = express.Router();
const db      = require('../middleware/db');

// ── Simple password auth middleware ───────────
function adminAuth(req, res, next) {
  const pwd = req.headers['x-admin-password'] || req.query.pwd;
  if (pwd !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ success: false, message: 'Unauthorised' });
  }
  next();
}

// ─────────────────────────────────────────────
//  GET /api/admin/dashboard
//  Returns all orders + summary stats
// ─────────────────────────────────────────────
router.get('/dashboard', adminAuth, (req, res) => {
  const orders = db.read();

  const stats = {
    total:          orders.length,
    pending:        orders.filter(o => o.status === 'pending').length,
    payment_claimed:orders.filter(o => o.status === 'payment_claimed').length,
    confirmed:      orders.filter(o => o.status === 'confirmed').length,
    shipped:        orders.filter(o => o.status === 'shipped').length,
    delivered:      orders.filter(o => o.status === 'delivered').length,
    cancelled:      orders.filter(o => o.status === 'cancelled').length,
    totalRevenue:   orders
      .filter(o => !['pending','cancelled'].includes(o.status))
      .reduce((s, o) => s + o.total, 0),
  };

  // Most popular products
  const productCount = {};
  orders.forEach(o => o.items.forEach(i => {
    productCount[i.name] = (productCount[i.name] || 0) + i.qty;
  }));
  const topProducts = Object.entries(productCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, qty]) => ({ name, qty }));

  res.json({
    success: true,
    stats,
    topProducts,
    orders: orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
  });
});

// ─────────────────────────────────────────────
//  PATCH /api/admin/orders/:orderId/status
//  Update order status
// ─────────────────────────────────────────────
router.patch('/orders/:orderId/status', adminAuth, (req, res) => {
  const { status } = req.body;
  const validStatuses = ['pending','payment_claimed','confirmed','shipped','delivered','cancelled'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: `Invalid status. Use: ${validStatuses.join(', ')}` });
  }

  const orders = db.read();
  const idx = orders.findIndex(o => o.orderId === req.params.orderId);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Order not found' });

  orders[idx].status    = status;
  orders[idx].updatedAt = new Date().toISOString();
  db.write(orders);

  console.log(`📝 Order #${req.params.orderId} → ${status}`);
  res.json({ success: true, message: `Order updated to "${status}"`, order: orders[idx] });
});

// ─────────────────────────────────────────────
//  DELETE /api/admin/orders/:orderId
//  Delete an order (admin only)
// ─────────────────────────────────────────────
router.delete('/orders/:orderId', adminAuth, (req, res) => {
  const orders  = db.read();
  const filtered = orders.filter(o => o.orderId !== req.params.orderId);
  if (filtered.length === orders.length) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }
  db.write(filtered);
  res.json({ success: true, message: 'Order deleted' });
});

// ─────────────────────────────────────────────
//  GET /api/admin/orders/export
//  Download all orders as CSV
// ─────────────────────────────────────────────
router.get('/orders/export', adminAuth, (req, res) => {
  const orders = db.read();

  let csv = 'Order ID,Date,Status,Customer Name,Customer Phone,Items,Subtotal,Shipping,Total\n';
  orders.forEach(o => {
    const itemStr = o.items.map(i => `${i.name} x${i.qty}`).join(' | ');
    const name  = o.customer?.name  || '';
    const phone = o.customer?.phone || '';
    const date  = new Date(o.createdAt).toLocaleDateString('en-IN');
    csv += `#${o.orderId},${date},${o.status},"${name}","${phone}","${itemStr}",${o.subtotal},${o.shipping},${o.total}\n`;
  });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=aadhifs-orders.csv');
  res.send(csv);
});

// ─────────────────────────────────────────────
//  GET /api/admin/panel
//  Serves the HTML admin panel page
// ─────────────────────────────────────────────
router.get('/panel', (req, res) => {
  res.sendFile(require('path').join(__dirname, '../public/admin.html'));
});

module.exports = router;
