require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const store = require('./store');
const { register, login, post, postUpdate, comment, pagination, validate } = require('./validation');
const { hashPassword, comparePassword, sign, requireAuth } = require('./auth');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 900000), limit: Number(process.env.RATE_LIMIT_MAX || 100), standardHeaders: 'draft-7', legacyHeaders: false }));
app.use(express.static('public'));
app.get('/docs', (_req, res) => res.sendFile(require('node:path').resolve('public/index.html')));

const paginate = (items, page, limit) => ({ data: items.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: items.length, totalPages: Math.ceil(items.length / limit) } });
const postView = (db, item) => ({ ...item, author: store.publicUser(db.users.find(u => u.id === item.authorId)), likes: db.likes.filter(l => l.postId === item.id).length, comments: db.comments.filter(c => c.postId === item.id).length });

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'blog-api', time: new Date().toISOString() }));
app.get('/api/v1', (_req, res) => res.json({ name: 'Blog Platform API', version: '1.0.0', docs: '/docs', openapi: '/openapi.json' }));

app.post('/api/v1/auth/register', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 }), validate(register), async (req, res, next) => {
  try {
    const db = store.read();
    if (db.users.some(u => u.email === req.body.email)) return res.status(409).json({ error: 'Email is already registered' });
    const user = { id: store.id(), name: req.body.name, email: req.body.email, passwordHash: await hashPassword(req.body.password), createdAt: store.now() };
    db.users.push(user); store.write(db);
    res.status(201).json({ user: store.publicUser(user), token: sign(user) });
  } catch (e) { next(e); }
});
app.post('/api/v1/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 }), validate(login), async (req, res, next) => {
  try {
    const user = store.read().users.find(u => u.email === req.body.email);
    if (!user || !(await comparePassword(req.body.password, user.passwordHash))) return res.status(401).json({ error: 'Invalid email or password' });
    res.json({ user: store.publicUser(user), token: sign(user) });
  } catch (e) { next(e); }
});
app.get('/api/v1/auth/me', requireAuth, (req, res) => res.json({ user: store.publicUser(req.user) }));

app.get('/api/v1/posts', validate(pagination, 'query'), (req, res) => {
  const db = store.read(); const { page, limit, search, tag } = req.query;
  let items = db.posts.filter(p => p.published);
  if (search) { const q = search.toLowerCase(); items = items.filter(p => `${p.title} ${p.content} ${p.excerpt}`.toLowerCase().includes(q)); }
  if (tag) items = items.filter(p => p.tags.includes(tag.toLowerCase()));
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(paginate(items.map(p => postView(db, p)), page, limit));
});
app.get('/api/v1/posts/:id', (req, res) => {
  const db = store.read(); const item = db.posts.find(p => p.id === req.params.id);
  if (!item || !item.published) return res.status(404).json({ error: 'Post not found' });
  res.json({ post: postView(db, item), comments: db.comments.filter(c => c.postId === item.id).map(c => ({ ...c, author: store.publicUser(db.users.find(u => u.id === c.authorId)) })) });
});
app.post('/api/v1/posts', requireAuth, validate(post), (req, res) => {
  const db = store.read(); const body = req.body;
  const item = { id: store.id(), authorId: req.user.id, title: body.title, content: body.content, excerpt: body.excerpt || body.content.slice(0, 160), tags: (body.tags || []).map(t => t.toLowerCase()), published: body.published ?? false, createdAt: store.now(), updatedAt: store.now() };
  db.posts.push(item); store.write(db); res.status(201).json({ post: postView(db, item) });
});
app.patch('/api/v1/posts/:id', requireAuth, validate(postUpdate), (req, res) => {
  const db = store.read(); const item = db.posts.find(p => p.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Post not found' });
  if (item.authorId !== req.user.id) return res.status(403).json({ error: 'Only the author can edit this post' });
  Object.assign(item, req.body, { tags: (req.body.tags || item.tags).map(t => t.toLowerCase()), updatedAt: store.now() }); store.write(db); res.json({ post: postView(db, item) });
});
app.delete('/api/v1/posts/:id', requireAuth, (req, res) => {
  const db = store.read(); const item = db.posts.find(p => p.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Post not found' });
  if (item.authorId !== req.user.id) return res.status(403).json({ error: 'Only the author can delete this post' });
  db.posts = db.posts.filter(p => p.id !== item.id); db.comments = db.comments.filter(c => c.postId !== item.id); db.likes = db.likes.filter(l => l.postId !== item.id); store.write(db); res.status(204).send();
});

app.get('/api/v1/posts/:id/comments', validate(pagination, 'query'), (req, res) => {
  const db = store.read(); if (!db.posts.some(p => p.id === req.params.id)) return res.status(404).json({ error: 'Post not found' });
  const items = db.comments.filter(c => c.postId === req.params.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(c => ({ ...c, author: store.publicUser(db.users.find(u => u.id === c.authorId)) })); res.json(paginate(items, req.query.page, req.query.limit));
});
app.post('/api/v1/posts/:id/comments', requireAuth, validate(comment), (req, res) => {
  const db = store.read(); if (!db.posts.some(p => p.id === req.params.id)) return res.status(404).json({ error: 'Post not found' });
  const item = { id: store.id(), postId: req.params.id, authorId: req.user.id, content: req.body.content, createdAt: store.now() }; db.comments.push(item); store.write(db); res.status(201).json({ comment: { ...item, author: store.publicUser(req.user) } });
});
app.delete('/api/v1/comments/:id', requireAuth, (req, res) => {
  const db = store.read(); const item = db.comments.find(c => c.id === req.params.id); if (!item) return res.status(404).json({ error: 'Comment not found' });
  if (item.authorId !== req.user.id) return res.status(403).json({ error: 'Only the author can delete this comment' }); db.comments = db.comments.filter(c => c.id !== item.id); store.write(db); res.status(204).send();
});

app.post('/api/v1/posts/:id/like', requireAuth, (req, res) => {
  const db = store.read(); if (!db.posts.some(p => p.id === req.params.id)) return res.status(404).json({ error: 'Post not found' });
  const existing = db.likes.findIndex(l => l.postId === req.params.id && l.userId === req.user.id); let liked;
  if (existing >= 0) { db.likes.splice(existing, 1); liked = false; } else { db.likes.push({ id: store.id(), postId: req.params.id, userId: req.user.id, createdAt: store.now() }); liked = true; }
  store.write(db); res.json({ liked, likes: db.likes.filter(l => l.postId === req.params.id).length });
});
app.get('/api/v1/posts/:id/like', requireAuth, (req, res) => { const db = store.read(); res.json({ liked: db.likes.some(l => l.postId === req.params.id && l.userId === req.user.id), likes: db.likes.filter(l => l.postId === req.params.id).length }); });

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Internal server error' }); });
module.exports = app;
