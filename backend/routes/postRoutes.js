const express = require('express');
const pool = require('../db');
const { requireLogin } = require('../middleware/authMiddleware');

const router = express.Router();

const TITLE_MAX = 200;
const CONTENT_MAX = 20000;
const EXCERPT_LENGTH = 200;

// Full post (used on the post page).
const POST_SQL = `
  SELECT p.id, p.user_id, p.title, p.content, p.created_at, p.updated_at,
         u.name AS author_name,
         (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
  FROM posts p
  JOIN users u ON u.id = p.user_id`;

function parseId(value) {
  return /^\d+$/.test(value) ? Number(value) : null;
}

function validatePost(body) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (title.length < 1 || title.length > TITLE_MAX) {
    return { error: `Title is required and must be ${TITLE_MAX} characters or fewer.` };
  }
  if (content.length < 1) {
    return { error: 'Content cannot be empty.' };
  }
  if (content.length > CONTENT_MAX) {
    return { error: `Content must be ${CONTENT_MAX} characters or fewer.` };
  }
  return { data: { title, content } };
}

async function findPost(id) {
  const [rows] = await pool.execute(`${POST_SQL} WHERE p.id = ?`, [id]);
  if (rows.length === 0) return null;
  return { ...rows[0], comment_count: Number(rows[0].comment_count) };
}

// GET /api/posts  (public) - newest first, with a short excerpt of each post
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT p.id, p.user_id, p.title, p.created_at, p.updated_at,
              SUBSTRING(p.content, 1, ${EXCERPT_LENGTH}) AS excerpt,
              CHAR_LENGTH(p.content) > ${EXCERPT_LENGTH} AS is_truncated,
              u.name AS author_name,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
       FROM posts p
       JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC, p.id DESC`
    );
    const posts = rows.map((row) => ({
      ...row,
      is_truncated: Boolean(row.is_truncated),
      comment_count: Number(row.comment_count)
    }));
    res.json({ posts });
  } catch (err) {
    console.error('List posts error:', err);
    res.status(500).json({ error: 'Could not load posts.' });
  }
});

// GET /api/posts/:id  (public)
router.get('/:id', async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: 'Invalid post ID.' });
    const post = await findPost(id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    res.json({ post });
  } catch (err) {
    console.error('Get post error:', err);
    res.status(500).json({ error: 'Could not load the post.' });
  }
});

// POST /api/posts  (logged in)
router.post('/', requireLogin, async (req, res) => {
  try {
    const { error, data } = validatePost(req.body);
    if (error) return res.status(400).json({ error });
    const [result] = await pool.execute(
      'INSERT INTO posts (user_id, title, content) VALUES (?, ?, ?)',
      [req.user.id, data.title, data.content]
    );
    res.status(201).json({ post: await findPost(result.insertId) });
  } catch (err) {
    console.error('Create post error:', err);
    res.status(500).json({ error: 'Could not create the post.' });
  }
});

// PUT /api/posts/:id  (only the author)
router.put('/:id', requireLogin, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: 'Invalid post ID.' });

    const existing = await findPost(id);
    if (!existing) return res.status(404).json({ error: 'Post not found.' });
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own posts.' });
    }

    const { error, data } = validatePost(req.body);
    if (error) return res.status(400).json({ error });

    // user_id in the WHERE clause is a second safety check on ownership
    await pool.execute(
      'UPDATE posts SET title = ?, content = ? WHERE id = ? AND user_id = ?',
      [data.title, data.content, id, req.user.id]
    );
    res.json({ post: await findPost(id) });
  } catch (err) {
    console.error('Update post error:', err);
    res.status(500).json({ error: 'Could not update the post.' });
  }
});

// DELETE /api/posts/:id  (only the author; comments are removed by ON DELETE CASCADE)
router.delete('/:id', requireLogin, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: 'Invalid post ID.' });

    const existing = await findPost(id);
    if (!existing) return res.status(404).json({ error: 'Post not found.' });
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own posts.' });
    }

    await pool.execute('DELETE FROM posts WHERE id = ? AND user_id = ?', [id, req.user.id]);
    res.json({ message: 'Post deleted.' });
  } catch (err) {
    console.error('Delete post error:', err);
    res.status(500).json({ error: 'Could not delete the post.' });
  }
});

module.exports = router;
