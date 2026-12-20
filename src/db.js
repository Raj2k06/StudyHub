// .env file ki secret cheezein (connection string) padhne ke liye
require('dotenv').config();

// pg library se Pool lo (database se baat karne wala tool)
const { Pool } = require('pg');

// Pool ko batao ki database kahan hai
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Is pool ko dusri files mein use karne ke liye bahar bhejo
module.exports = pool;