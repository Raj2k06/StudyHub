require('dotenv').config();

// express: server banane ka tool
const express = require('express');

// auth.js se requireAuth lo
const { requireAuth, requireAdmin } = require('./auth');

//path: file ka address banane ka tool
const path = require('path');
// upar wali db.js file se pool lo
const pool = require('./db');

const bcrypt = require('bcrypt');

const jwt = require('jsonwebtoken');

// server ka object banao
const app = express();

// aane wale data ko JSON ki tarah padhne do
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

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
    if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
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
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});



app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    // is email ka user database se nikalo
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];

    // user nahi mila
    if (!user) {
      return res.status(401).json({ error: 'Email or password is incorrect' });
    }

    // dala hua password aur database ka hash match karo
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Email or password is incorrect' });
    }

    // token banao (7 din tak chalega), .env ka JWT_SECRET use hota hai
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// all institude select
app.get('/institutes', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, short_name, logo_url FROM institutes ORDER BY name');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ek institute ki branches
app.get('/institutes/:id/branches', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, short_name FROM branches WHERE institute_id = $1 ORDER BY name',
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ek branch ke subjects (semester optional)
app.get('/branches/:id/subjects', async (req, res) => {
  try {
    const { semester } = req.query;

    let query = 'SELECT id, semester, code, name FROM subjects WHERE branch_id = $1';
    const params = [req.params.id];

    // agar ?semester=3 diya hai to sirf wahi sem dikhao
    if (semester) {
      query += ' AND semester = $2';
      params.push(semester);
    }

    query += ' ORDER BY code';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});


// logged-in user ki jaankari
app.get('/me', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role FROM users WHERE id = $1',
      [req.userId]
    );
    if (!result.rows[0]) {
      return res.status(401).json({ error: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});


// ek subject ke saare active resources
app.get('/subjects/:id/resources', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, title, type, unit, file_url, source, created_at
       FROM resources
       WHERE subject_id = $1 AND status = 'active'
       ORDER BY type, unit, created_at DESC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});


const RESOURCE_TYPES = ['syllabus', 'notes', 'pyq', 'other'];

// naya resource add karna (sirf admin)
app.post('/resources', requireAuth, requireAdmin, async (req, res) => {
  const { subject_id, title, type, unit, file_url } = req.body;

  if (!subject_id || !title || !type || !file_url) {
    return res.status(400).json({ error: 'subject_id, title, type and file_url are required' });
  }
  if (!RESOURCE_TYPES.includes(type)) {
    return res.status(400).json({ error: 'type must be one of: ' + RESOURCE_TYPES.join(', ') });
  }
  if (!/^https?:\/\//.test(file_url)) {
    return res.status(400).json({ error: 'file_url must start with http:// or https://' });
  }

  try {
    const subject = await pool.query('SELECT id FROM subjects WHERE id = $1', [subject_id]);
    if (!subject.rows[0]) {
      return res.status(404).json({ error: 'Subject not found' });
    }

    const result = await pool.query(
      `INSERT INTO resources (subject_id, uploaded_by, title, type, unit, file_url, source)
       VALUES ($1, $2, $3, $4, $5, $6, 'official')
       RETURNING id, subject_id, title, type, unit, file_url, source`,
      [subject_id, req.userId, title.trim(), type, unit || null, file_url]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});


// resource hatana (sirf admin). Asal mein 'hidden' kar dete hain
app.delete('/resources/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid id' });
  }

  try {
    const result = await pool.query(
      "UPDATE resources SET status = 'hidden' WHERE id = $1 AND status = 'active' RETURNING id",
      [id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Resource not found' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});


// subjects aur resources mein search
app.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2 || q.length > 100) {
    return res.status(400).json({ error: 'Search text must be 2 to 100 characters' });
  }

  // % aur _ ko normal letter bana do, taaki koi wildcard se sab kuch na nikaal le
  const pattern = '%' + q.replace(/[\\%_]/g, '\\$&') + '%';

  try {
    const subjects = await pool.query(
      `SELECT s.id AS subject_id, s.code AS subject_code, s.name AS subject_name,
              b.id AS branch_id, b.short_name AS branch_short, b.name AS branch_name,
              i.id AS inst_id, i.short_name AS inst_short, i.name AS inst_name
       FROM subjects s
       JOIN branches b ON b.id = s.branch_id
       JOIN institutes i ON i.id = b.institute_id
       WHERE s.name ILIKE $1 OR s.code ILIKE $1
       ORDER BY s.code
       LIMIT 20`,
      [pattern]
    );

    const resources = await pool.query(
      `SELECT r.id, r.title, r.type, r.unit, r.file_url,
              s.id AS subject_id, s.code AS subject_code, s.name AS subject_name,
              b.id AS branch_id, b.short_name AS branch_short, b.name AS branch_name,
              i.id AS inst_id, i.short_name AS inst_short, i.name AS inst_name
       FROM resources r
       JOIN subjects s ON s.id = r.subject_id
       JOIN branches b ON b.id = s.branch_id
       JOIN institutes i ON i.id = b.institute_id
       WHERE r.status = 'active' AND r.title ILIKE $1
       ORDER BY r.created_at DESC
       LIMIT 20`,
      [pattern]
    );

    res.json({ subjects: subjects.rows, resources: resources.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});


// server ka darwaza number (port) 3000
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server is running.....: ' + PORT));