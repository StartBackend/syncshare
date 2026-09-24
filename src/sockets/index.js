const { verifyWorkspaceToken } = require('../middleware/auth');
const Workspace = require('../models/Workspace');
const Message = require('../models/Message');
const {
  getOrCreateDoc,
  scheduleSave,
  encodeStateAsUpdate,
  applyUpdateB64,
} = require('./yjsHandler');

// presence[slug] = Map<socketId, { username }>
const presence = new Map();

function getPresenceList(slug) {
  const room = presence.get(slug);
  if (!room) return [];
  return Array.from(room.values());
}

function initSockets(io) {
  // Auth handshake: client must pass the workspace token issued at /join.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    const payload = token ? verifyWorkspaceToken(token) : null;
    if (!payload) {
      return next(new Error('unauthorized'));
    }
    socket.workspaceAuth = payload; // { workspaceId, slug }
    next();
  });

  io.on('connection', (socket) => {
    const { slug, workspaceId } = socket.workspaceAuth;
    const username = socket.handshake.auth?.username || `guest-${socket.id.slice(0, 5)}`;

    socket.join(slug);

    if (!presence.has(slug)) presence.set(slug, new Map());
    presence.get(slug).set(socket.id, { username });

    io.to(slug).emit('presence:update', getPresenceList(slug));

    // ---- Live code sync (Yjs) ----
    // Client requests the current doc state for a language when it opens
    // that language's editor tab.
    socket.on('code:sync-request', async ({ language, stateVector }) => {
      try {
        const yDoc = await getOrCreateDoc(workspaceId, language);
        const update = encodeStateAsUpdate(yDoc, stateVector);
        socket.emit('code:sync-response', { language, update });
      } catch (err) {
        console.error('[socket] code:sync-request failed:', err.message);
      }
    });

    // Client sends a Yjs update (binary diff) whenever the local doc changes.
    socket.on('code:update', async ({ language, update }) => {
      try {
        const yDoc = await getOrCreateDoc(workspaceId, language);
        applyUpdateB64(yDoc, update);

        // Broadcast raw update to everyone else in the room — they apply
        // it to their own Y.Doc mirror. This is the CRDT merge step.
        socket.to(slug).emit('code:update', { language, update });

        scheduleSave(workspaceId, language, yDoc);
      } catch (err) {
        console.error('[socket] code:update failed:', err.message);
      }
    });

    // Cursor / selection broadcast (ephemeral, not persisted)
    socket.on('cursor:update', (payload) => {
      socket.to(slug).emit('cursor:update', { socketId: socket.id, username, ...payload });
    });

    // ---- Chat ----
    socket.on('chat:message', async ({ text }) => {
      if (!text || !text.trim()) return;
      try {
        const message = await Message.create({
          workspaceId,
          username,
          text: text.trim().slice(0, 4000),
        });
        io.to(slug).emit('chat:message', {
          id: message._id,
          username: message.username,
          text: message.text,
          createdAt: message.createdAt,
        });

        await Workspace.findByIdAndUpdate(workspaceId, { lastActiveAt: new Date() });
      } catch (err) {
        console.error('[socket] chat:message failed:', err.message);
      }
    });

    socket.on('typing', (isTyping) => {
      socket.to(slug).emit('typing', { socketId: socket.id, username, isTyping });
    });

    socket.on('disconnect', () => {
      const room = presence.get(slug);
      if (room) {
        room.delete(socket.id);
        if (room.size === 0) presence.delete(slug);
      }
      io.to(slug).emit('presence:update', getPresenceList(slug));
    });
  });
}

module.exports = initSockets;
