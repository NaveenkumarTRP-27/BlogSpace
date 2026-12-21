const pool = require('../db');

// Lets the request continue only if the user is logged in.
// It also loads the user's details into req.user for the route to use.
async function requireLogin(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  try {
    const [rows] = await pool.execute(
      'SELECT id, name, email, created_at FROM users WHERE id = ?',
      [req.session.userId]
    );
    if (rows.length === 0) {
      return req.session.destroy(() =>
        res.status(401).json({ error: 'Please log in to continue.' })
      );
    }
    req.user = rows[0];
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Something went wrong. Please try again later.' });
  }
}

module.exports = { requireLogin };
