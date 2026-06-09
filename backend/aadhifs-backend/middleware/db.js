// ═══════════════════════════════════════════════
//  middleware/db.js — Simple File-Based Database
//  Stores orders in /data/orders.json
//  Swap this for MongoDB/MySQL easily later.
// ═══════════════════════════════════════════════

const fs   = require('fs');
const path = require('path');

const DATA_DIR  = path.join(__dirname, '../data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(ORDERS_FILE)) fs.writeFileSync(ORDERS_FILE, '[]', 'utf8');

const db = {
  read() {
    try {
      const raw = fs.readFileSync(ORDERS_FILE, 'utf8');
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  write(orders) {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf8');
  }
};

module.exports = db;

/*
  ─────────────────────────────────────────────
  UPGRADING TO MONGODB (when ready):
  
  Replace read() and write() with:

  const { MongoClient } = require('mongodb');
  const client = new MongoClient(process.env.MONGO_URI);
  const col    = client.db('aadhifs').collection('orders');

  db.read  = async () => col.find().toArray();
  db.write = async (order) => col.insertOne(order);
  ─────────────────────────────────────────────
*/
