const Workspace = require('../models/Workspace');
const generateSlug = require('../utils/generateSlug');
const { issueWorkspaceToken } = require('../middleware/auth');

// POST /api/workspaces
// body: { name?, password, languages? }
async function createWorkspace(req, res) {
  try {
    const { name, password, languages } = req.body;

    if (!password || password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }

    let slug = generateSlug();
    // Extremely unlikely collision, but guard anyway
    while (await Workspace.exists({ slug })) {
      slug = generateSlug();
    }

    const passwordHash = await Workspace.hashPassword(password);

    const workspace = await Workspace.create({
      slug,
      name: name || 'Untitled Workspace',
      passwordHash,
      languages: Array.isArray(languages) && languages.length ? languages : ['javascript'],
    });

    const token = issueWorkspaceToken(workspace);

    return res.status(201).json({
      slug: workspace.slug,
      link: `${req.protocol}://${req.get('host')}/w/${workspace.slug}`,
      token,
    });
  } catch (err) {
    console.error('[createWorkspace]', err);
    return res.status(500).json({ error: 'Failed to create workspace' });
  }
}

// POST /api/workspaces/:slug/join
// body: { password, username }
async function joinWorkspace(req, res) {
  try {
    const { slug } = req.params;
    const { password } = req.body;

    const workspace = await Workspace.findOne({ slug });
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    const valid = await workspace.checkPassword(password || '');
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect password' });
    }

    workspace.lastActiveAt = new Date();
    await workspace.save();

    const token = issueWorkspaceToken(workspace);

    return res.json({
      token,
      workspace: {
        slug: workspace.slug,
        name: workspace.name,
        languages: workspace.languages,
      },
    });
  } catch (err) {
    console.error('[joinWorkspace]', err);
    return res.status(500).json({ error: 'Failed to join workspace' });
  }
}

// GET /api/workspaces/:slug  (public metadata only, no secrets)
async function getWorkspaceMeta(req, res) {
  try {
    const workspace = await Workspace.findOne({ slug: req.params.slug }).select(
      'slug name languages createdAt'
    );
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }
    return res.json({ workspace });
  } catch (err) {
    console.error('[getWorkspaceMeta]', err);
    return res.status(500).json({ error: 'Failed to fetch workspace' });
  }
}

module.exports = { createWorkspace, joinWorkspace, getWorkspaceMeta };
