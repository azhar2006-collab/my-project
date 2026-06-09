// ═══════════════════════════════════════════════
//  routes/config.js
//  Exposes safe public config to the frontend
//  (UPI ID, phone, shipping threshold, etc.)
// ═══════════════════════════════════════════════

const express = require('express');
const router  = express.Router();

// GET /api/config
// Frontend can call this to get UPI ID, phone, etc.
// Never exposes the admin password or secrets
router.get('/', (req, res) => {
  res.json({
    success: true,
    config: {
      upiId:          process.env.UPI_ID,
      upiName:        process.env.UPI_NAME,
      businessPhone:  process.env.BUSINESS_PHONE,
      businessName:   process.env.BUSINESS_NAME,
      freeShippingAbove: parseInt(process.env.FREE_SHIPPING_ABOVE) || 499,
      shippingCharge:    parseInt(process.env.SHIPPING_CHARGE)     || 60,
    }
  });
});

module.exports = router;
