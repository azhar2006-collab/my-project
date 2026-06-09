// ═══════════════════════════════════════════════
//  routes/orders.js — Order API
//  Handles: create, list, update status, delete
// ═══════════════════════════════════════════════

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();
const db = require('../middleware/db');

// ── Shipping calculation ───────────────────────
function calcShipping(subtotal) {
  const threshold = parseInt(process.env.FREE_SHIPPING_ABOVE) || 499;
  const charge    = parseInt(process.env.SHIPPING_CHARGE)     || 60;
  return subtotal >= threshold ? 0 : charge;
}

// ── Build WhatsApp message ─────────────────────
function buildWaMessage(order) {
  const d = new Date(order.createdAt);
  const dateStr = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  let msg = `🛒 *New Order — Aadhif's Wood Pressed Oils*\n`;
  msg += `Order ID: *#${order.orderId}*\n`;
  msg += `─────────────────────────\n`;
  msg += `📅 ${dateStr}  🕐 ${timeStr}\n`;
  msg += `─────────────────────────\n`;
  msg += `*Order Details:*\n\n`;

  order.items.forEach((item, i) => {
    msg += `${i + 1}. ${item.emoji} *${item.name}*\n`;
    msg += `   Qty: ${item.qty}  ×  ₹${item.price.toLocaleString('en-IN')} = *₹${(item.price * item.qty).toLocaleString('en-IN')}*\n\n`;
  });

  msg += `─────────────────────────\n`;
  msg += `🛒 Subtotal:  ₹${order.subtotal.toLocaleString('en-IN')}\n`;
  if (order.shipping === 0) {
    msg += `🚚 Shipping:  FREE\n`;
  } else {
    msg += `🚚 Shipping:  ₹${order.shipping}\n`;
  }
  msg += `💰 *Total: ₹${order.total.toLocaleString('en-IN')}*\n`;
  msg += `─────────────────────────\n\n`;

  if (order.customer?.name) msg += `👤 Name: ${order.customer.name}\n`;
  if (order.customer?.phone) msg += `📞 Phone: ${order.customer.phone}\n`;
  if (order.customer?.address) msg += `📍 Address: ${order.customer.address}\n`;
  msg += `\n`;

  msg += `💳 *Paid via UPI to: ${process.env.UPI_ID}*\n`;
  msg += `Please confirm the order and share delivery details. Thank you! 🙏\n`;
  msg += `\n_Ordered via ${process.env.WEBSITE_URL}_`;

  return msg;
}

// ─────────────────────────────────────────────
//  POST /api/orders/create
//  Called from your frontend when user clicks
//  "Send Order on WhatsApp"
// ─────────────────────────────────────────────
router.post('/create', (req, res) => {
  try {
    const { items, customer } = req.body;

    // Validate
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart is empty' });
    }

    // Sanitise & recalculate prices server-side
    const PRODUCT_PRICES = {
      'Groundnut Oil 500ml':  159,
      'Groundnut Oil 1L':     299,
      'Groundnut Oil 2L':     580,
      'Groundnut Oil 5L':    1400,
      'Gingelly Oil 500ml':   219,
      'Gingelly Oil 1L':      420,
      'Gingelly Oil 2L':      820,
      'Gingelly Oil 5L':     2000,
      'Coconut Oil 500ml':    239,
      'Coconut Oil 1L':       450,
      'Coconut Oil 2L':       880,
      'Coconut Oil 5L':      2150,
      'Pure Ghee 250ml':      369,
      'Pure Ghee 500ml':      699,
      'Pure Ghee 1L':        1349,
    };

    const sanitisedItems = items.map(item => {
      const serverPrice = PRODUCT_PRICES[item.name];
      if (!serverPrice) throw new Error(`Unknown product: ${item.name}`);
      return {
        name:  item.name,
        emoji: item.emoji || '🛢️',
        qty:   Math.max(1, parseInt(item.qty) || 1),
        price: serverPrice,
      };
    });

    const subtotal = sanitisedItems.reduce((s, i) => s + i.price * i.qty, 0);
    const shipping = calcShipping(subtotal);
    const total    = subtotal + shipping;

    const order = {
      orderId:   uuidv4().split('-')[0].toUpperCase(),
      items:     sanitisedItems,
      customer:  customer || {},
      subtotal,
      shipping,
      total,
      status:    'pending',       // pending | paid | confirmed | shipped | delivered | cancelled
      upiId:     process.env.UPI_ID,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Save to file-based DB
    const orders = db.read();
    orders.push(order);
    db.write(orders);

    // Build WA message
    const waMessage = buildWaMessage(order);
    const waLink = `https://wa.me/${process.env.BUSINESS_PHONE}?text=${encodeURIComponent(waMessage)}`;

    console.log(`✅ New order #${order.orderId} — ₹${total}`);

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      order: {
        orderId:  order.orderId,
        subtotal,
        shipping,
        total,
        status:   order.status,
      },
      waLink,      // Frontend should redirect here
      upiDetails: {
        upiId:   process.env.UPI_ID,
        upiName: process.env.UPI_NAME,
        amount:  total,
      }
    });

  } catch (err) {
    console.error('Order creation error:', err.message);
    res.status(400).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────
//  POST /api/orders/:orderId/payment-confirm
//  Called after customer says they've paid
// ─────────────────────────────────────────────
router.post('/:orderId/payment-confirm', (req, res) => {
  try {
    const { orderId } = req.params;
    const { utrNumber, paymentApp } = req.body;   // UTR = UPI Transaction Reference

    const orders = db.read();
    const idx = orders.findIndex(o => o.orderId === orderId);

    if (idx === -1) return res.status(404).json({ success: false, message: 'Order not found' });

    orders[idx].status      = 'payment_claimed';
    orders[idx].utrNumber   = utrNumber || null;
    orders[idx].paymentApp  = paymentApp || null;
    orders[idx].updatedAt   = new Date().toISOString();
    db.write(orders);

    res.json({
      success: true,
      message: 'Payment confirmation noted. We will verify and confirm your order shortly.',
      orderId
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────
//  GET /api/orders/:orderId
//  Get a single order by ID
// ─────────────────────────────────────────────
router.get('/:orderId', (req, res) => {
  const orders = db.read();
  const order = orders.find(o => o.orderId === req.params.orderId);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
  res.json({ success: true, order });
});

// ─────────────────────────────────────────────
//  GET /api/orders/track/:orderId
//  Public order tracking (no auth needed)
// ─────────────────────────────────────────────
router.get('/track/:orderId', (req, res) => {
  const orders = db.read();
  const order  = orders.find(o => o.orderId === req.params.orderId);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  // Return safe subset only
  res.json({
    success: true,
    orderId:   order.orderId,
    status:    order.status,
    total:     order.total,
    items:     order.items.map(i => ({ name: i.name, qty: i.qty })),
    createdAt: order.createdAt,
  });
});

module.exports = router;
