const express = require('express');
const pool = require('../db');
const { requireLogin } = require('../middleware/authMiddleware');

// This router is mounted at /api, so the paths below are:
//   GET    /api/posts/:id/comments
//   POST   /api/posts/:id/comments
//   DELETE /api/comments/:id
const router = express.Router();
const COMMENT_MAX = 1000;

function parseId(value) {
  return /^\d+$/.test(value) ? Number(value) : null;
}

async function postExists(postId) {
  const [rows] = await pool.execute('SELECT id FROM posts WHERE id = ?', [postId]);
  return rows.length > 0;
}

async function findComment(id) {
  const [rows] = await pool.execute(
    `SELECT c.id, c.post_id, c.user_id, c.content, c.created_at, u.name AS author_name
     FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?`,
    [id]
  );
  return rows[0] || null;
}

// GET /api/posts/:id/comments  (public) - oldest first
router.get('/posts/:id/comments', async (req, res) => {
  try {
    const postId = parseId(req.params.id);
    if (postId === null) return res.status(400).json({ error: 'Invalid post ID.' });
    if (!(await postExists(postId))) return res.status(404).json({ error: 'Post not found.' });

    const [comments] = await pool.execute(
      `SELECT c.id, c.post_id, c.user_id, c.content, c.created_at, u.name AS author_name
       FROM comments c JOIN users u ON u.id = c.user_id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [postId]
    );
    res.json({ comments });
  } catch (err) {
    console.error('List comments error:', err);
    res.status(500).json({ error: 'Could not load comments.' });
  }
});

// POST /api/posts/:id/comments  (logged in)
router.post('/posts/:id/comments', requireLogin, async (req, res) => {
  try {
    const postId = parseId(req.params.id);
    if (postId === null) return res.status(400).json({ error: 'Invalid post ID.' });

    const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
    if (content.length === 0) {
      return res.status(400).json({ error: 'Comment cannot be empty.' });
    }
    if (content.length > COMMENT_MAX) {
      return res.status(400).json({ error: `Comment must be ${COMMENT_MAX} characters or fewer.` });
    }
    if (!(await postExists(postId))) return res.status(404).json({ error: 'Post not found.' });

    let result;
    try {
      [result] = await pool.execute(
        'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
        [postId, req.user.id, content]
      );
    } catch (err) {
      // The post was deleted a moment ago
      if (err.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(404).json({ error: 'Post not found.' });
      }
      throw err;
    }
    res.status(201).json({ comment: await findComment(result.insertId) });
  } catch (err) {
    console.error('Add comment error:', err);
    res.status(500).json({ error: 'Could not add your comment.' });
  }
});

// DELETE /api/comments/:id  (only the comment's author)
router.delete('/comments/:id', requireLogin, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: 'Invalid comment ID.' });

    const comment = await findComment(id);
    if (!comment) return res.status(404).json({ error: 'Comment not found.' });
    if (comment.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own comments.' });
    }

    await pool.execute('DELETE FROM comments WHERE id = ? AND user_id = ?', [id, req.user.id]);
    res.json({ message: 'Comment deleted.' });
  } catch (err) {
    console.error('Delete comment error:', err);
    res.status(500).json({ error: 'Could not delete the comment.' });
  }
});

module.exports = router;
