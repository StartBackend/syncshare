require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const workspaceRoutes = require('./routes/workspace');
const chatRoutes = require('./routes/chat');
const initSockets = require('./sockets');

const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

async function main() {
  await connectDB();

  const app = express();
  app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
  app.use(express.json());
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/workspaces', chatRoutes);

  const server = http.createServer(app);

  const io = new Server(server, {
    cors: { origin: CLIENT_ORIGIN, credentials: true },
  });

  // Uncomment once you scale past a single Node instance:
  //
  // const { createAdapter } = require('@socket.io/redis-adapter');
  // const { createClient } = require('redis');
  // const pubClient = createClient({ url: process.env.REDIS_URL });
  // const subClient = pubClient.duplicate();
  // await Promise.all([pubClient.connect(), subClient.connect()]);
  // io.adapter(createAdapter(pubClient, subClient));

  app.set('io', io);
  initSockets(io);

  server.listen(PORT, () => {
    console.log(`[server] SyncShare listening on port ${PORT}`);
  });
}

main().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
