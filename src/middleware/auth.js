const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

// Issues a short-lived token proving the bearer unlocked a specific
// workspace with the correct password. Used both for REST calls
// (file upload) and to authorize the Socket.io connection.
function issueWorkspaceToken(workspace) {
  return jwt.sign(
    { workspaceId: workspace._id.toString(), slug: workspace.slug },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
}

function verifyWorkspaceToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

// Express middleware: requires a valid Bearer token matching the
// workspace slug in the route params.
function requireWorkspaceAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Missing auth token' });
  }

  const payload = verifyWorkspaceToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  if (req.params.slug && payload.slug !== req.params.slug) {
    return res.status(403).json({ error: 'Token does not match workspace' });
  }

  req.workspaceAuth = payload;
  next();
}

module.exports = { issueWorkspaceToken, verifyWorkspaceToken, requireWorkspaceAuth };
