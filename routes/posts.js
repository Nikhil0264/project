const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');
const Post = require('../models/Post');

const router = express.Router();
router.get('/user/:id', async (req, res) => {
  const posts = await Post.find({ author: req.params.id }).populate('author', 'name').sort({ createdAt: -1 });
  res.json(posts);
});

// Upload image setup
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// CREATE POST
router.post('/', auth, async (req, res) => {
  try {
    const { text } = req.body;
    const post = await Post.create({ author: req.user.userId, text });
    const populated = await post.populate('author', 'name');
    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// UPLOAD IMAGE
router.post('/upload', auth, upload.single('image'), (req, res) => {
  const fileUrl = `/uploads/${req.file.filename}`;
  res.json({ imageUrl: fileUrl });
});

// EDIT POST
router.put('/:id', auth, async (req, res) => {
  try {
    const { text } = req.body;
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Not found' });
    if (post.author.toString() !== req.user.userId) return res.status(403).json({ message: 'Not your post' });

    post.text = text || post.text;
    await post.save();
    res.json(await post.populate('author', 'name'));
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE POST
router.delete('/:id', auth, async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Not found' });
  if (post.author.toString() !== req.user.userId) return res.status(403).json({ message: 'Not your post' });
  await post.deleteOne();
  res.json({ message: 'Deleted' });
});

// LIKE / UNLIKE
router.post('/:id/like', auth, async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Not found' });
  const idx = post.likes.indexOf(req.user.userId);
  if (idx >= 0) {
    post.likes.splice(idx, 1);
  } else {
    post.likes.push(req.user.userId);
  }
  await post.save();
  res.json({ likes: post.likes.length });
});

// COMMENT
router.post('/:id/comment', auth, async (req, res) => {
  const { text } = req.body;
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Not found' });
  post.comments.push({ user: req.user.userId, text });
  await post.save();
  const populated = await Post.findById(post._id).populate('comments.user', 'name');
  res.json(populated.comments);
});

// GET POSTS
router.get('/', async (req, res) => {
  const posts = await Post.find().populate('author', 'name').populate('comments.user', 'name').sort({ createdAt: -1 });
  res.json(posts);
});


module.exports = router;
