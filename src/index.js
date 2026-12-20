require('dotenv').config();

// express: server banane ka tool
const express = require('express');

// upar wali db.js file se pool lo
const pool = require('./db');

const bcrypt = require('bcrypt');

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



app.post('/signup', async (req, res) => {
  // browser ne jo data bheja, usme se 3 cheezein nikalo
  const { name, email, password } = req.body;

  // koi bhi khaali ho to wapas bhej do
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'name, email aur password teeno chahiye' });
  }

  try {
    // password ko scramble karo
    const hash = await bcrypt.hash(password, 10);

    // database mein naya user daalo
    const result = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, hash]
    );

    // naya user (bina password ke) wapas bhejo
    res.status(201).json(result.rows[0]);
  } catch (err) {
    // 23505 matlab email pehle se maujood hai
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Ye email pehle se registered hai' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});




// server ka darwaza number (port) 3000
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server chal raha hai: ' + PORT));