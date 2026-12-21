const express = require('express');
const pool = require('../db');
const { requireLogin } = require('../middleware/authMiddleware');

const router = express.Router();

// GET /api/users/me/posts - the logged-in user's own posts, newest first
router.get('/me/posts', requireLogin, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT p.id, p.user_id, p.title, p.created_at, p.updated_at,
              SUBSTRING(p.content, 1, 200) AS excerpt,
              CHAR_LENGTH(p.content) > 200 AS is_truncated,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
       FROM posts p
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC, p.id DESC`,
      [req.user.id]
    );
    const posts = rows.map((row) => ({
      ...row,
      author_name: req.user.name,
      is_truncated: Boolean(row.is_truncated),
      comment_count: Number(row.comment_count)
    }));
    res.json({ posts });
  } catch (err) {
    console.error('My posts error:', err);
    res.status(500).json({ error: 'Could not load your posts.' });
  }
});

module.exports = router;
