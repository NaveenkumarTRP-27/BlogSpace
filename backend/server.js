require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const pool = require('./db');
const authRoutes = require('./routes/authRoutes');
const postRoutes = require('./routes/postRoutes');
const commentRoutes = require('./routes/commentRoutes');
const userRoutes = require('./routes/userRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

if (!process.env.SESSION_SECRET) {
  if (isProduction) {
    console.error('SESSION_SECRET is required in production. Set it in your environment.');
    process.exit(1);
  }
  console.warn('Warning: SESSION_SECRET is not set. Using an insecure development secret.');
}

if (isProduction) app.set('trust proxy', 1); // needed for secure cookies behind a hosting proxy

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.use(
  session({
    name: 'blogspace.sid',
    secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: 1000 * 60 * 60 * 8 // 8 hours
    }
  })
);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/users', userRoutes);
app.use('/api', commentRoutes); // /api/posts/:id/comments and /api/comments/:id
app.use('/api', (req, res) => res.status(404).json({ error: 'API endpoint not found.' }));

// The website itself - served from the same address, so the frontend can use relative URLs like /api/posts
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body.' });
  }
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Connected to the database.');
  } catch (err) {
    console.error('Could not connect to the database:', err.message);
    console.error('Check that MySQL is running and that backend/.env has the correct DB_* values.');
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`BlogSpace is running at http://localhost:${PORT}`);
  });
}

start();
