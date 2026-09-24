const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Workspace = require('../models/Workspace');
const FileAsset = require('../models/FileAsset');

const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';
const MAX_FILE_SIZE_MB = Number(process.env.MAX_FILE_SIZE_MB || 25);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(process.cwd(), UPLOAD_DIR, req.params.slug);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_MB * 1024 * 1024 },
});

// POST /api/workspaces/:slug/files  (multipart/form-data, field name "file")
async function uploadFile(req, res) {
  try {
    const { slug } = req.params;
    const workspace = await Workspace.findOne({ slug });
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    const asset = await FileAsset.create({
      workspaceId: workspace._id,
      filename: req.file.filename,
      originalName: req.file.originalname,
      path: req.file.path,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: req.body.username || 'anonymous',
    });

    // Broadcast to the room so everyone sees the new file instantly.
    const io = req.app.get('io');
    io.to(slug).emit('file:added', {
      id: asset._id,
      originalName: asset.originalName,
      size: asset.size,
      uploadedBy: asset.uploadedBy,
      createdAt: asset.createdAt,
    });

    return res.status(201).json({ file: asset });
  } catch (err) {
    console.error('[uploadFile]', err);
    return res.status(500).json({ error: 'Upload failed' });
  }
}

// GET /api/workspaces/:slug/files
async function listFiles(req, res) {
  try {
    const workspace = await Workspace.findOne({ slug: req.params.slug });
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }
    const files = await FileAsset.find({ workspaceId: workspace._id }).sort({ createdAt: -1 });
    return res.json({ files });
  } catch (err) {
    console.error('[listFiles]', err);
    return res.status(500).json({ error: 'Failed to list files' });
  }
}

// GET /api/workspaces/:slug/files/:fileId/download
async function downloadFile(req, res) {
  try {
    const asset = await FileAsset.findById(req.params.fileId);
    if (!asset) {
      return res.status(404).json({ error: 'File not found' });
    }
    return res.download(asset.path, asset.originalName);
  } catch (err) {
    console.error('[downloadFile]', err);
    return res.status(500).json({ error: 'Download failed' });
  }
}

module.exports = { upload, uploadFile, listFiles, downloadFile };
