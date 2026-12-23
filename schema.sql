CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE institutes (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL UNIQUE,
  logo_url TEXT
);

CREATE TABLE branches (
  id SERIAL PRIMARY KEY,
  institute_id INT NOT NULL REFERENCES institutes(id),
  name TEXT NOT NULL,
  short_name TEXT NOT NULL
);

CREATE TABLE subjects (
  id SERIAL PRIMARY KEY,
  branch_id INT NOT NULL REFERENCES branches(id),
  semester INT NOT NULL,
  code TEXT,
  name TEXT NOT NULL
);

CREATE TABLE resources (
  id SERIAL PRIMARY KEY,
  subject_id INT NOT NULL REFERENCES subjects(id),
  uploaded_by INT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  unit INT,
  file_url TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'student',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE votes (
  user_id INT NOT NULL REFERENCES users(id),
  resource_id INT NOT NULL REFERENCES resources(id),
  PRIMARY KEY (user_id, resource_id)
);

CREATE TABLE reports (
  id SERIAL PRIMARY KEY,
  resource_id INT NOT NULL REFERENCES resources(id),
  reporter_id INT REFERENCES users(id),
  reason TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);