require('dotenv').config();

// express: server banane ka tool
const express = require('express');

// upar wali db.js file se pool lo
const pool = require('./db');

// server ka object banao
const app = express();

// aane wale data ko JSON ki tarah padhne do
app.use(express.json());

// jab koi /health kholega, ye chalega
app.get('/health', async (req, res) => {
  try {
    // database se pucho "abhi kitne baje hain"
    const result = await pool.query('SELECT NOW()');
    // jawab mil gaya to browser ko bhejo
    res.json({ ok: true, time: result.rows[0].now });
  } catch (err) {
    // koi dikkat aayi to error dikhao
    console.error(err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// server ka darwaza number (port) 3000
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server chal raha hai: ' + PORT));