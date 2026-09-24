const express = require('express');
const router = express.Router();
const Workspace = require('../models/Workspace');
const Message = require('../models/Message');
const { requireWorkspaceAuth } = require('../middleware/auth');

// GET /api/workspaces/:slug/messages?before=<ISO date>&limit=50
router.get('/:slug/messages', requireWorkspaceAuth, async (req, res) => {
  try {
    const workspace = await Workspace.findOne({ slug: req.params.slug });
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const filter = { workspaceId: workspace._id };
    if (req.query.before) {
      filter.createdAt = { $lt: new Date(req.query.before) };
    }

    const messages = await Message.find(filter).sort({ createdAt: -1 }).limit(limit);

    return res.json({ messages: messages.reverse() });
  } catch (err) {
    console.error('[chat:messages]', err);
    return res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

module.exports = router;
