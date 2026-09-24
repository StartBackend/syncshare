const express = require('express');
const router = express.Router();

const {
  createWorkspace,
  joinWorkspace,
  getWorkspaceMeta,
} = require('../controllers/workspaceController');

const {
  upload,
  uploadFile,
  listFiles,
  downloadFile,
} = require('../controllers/fileController');

const { requireWorkspaceAuth } = require('../middleware/auth');

router.post('/', createWorkspace);
router.get('/:slug', getWorkspaceMeta);
router.post('/:slug/join', joinWorkspace);

router.post('/:slug/files', requireWorkspaceAuth, upload.single('file'), uploadFile);
router.get('/:slug/files', requireWorkspaceAuth, listFiles);
router.get('/:slug/files/:fileId/download', requireWorkspaceAuth, downloadFile);

module.exports = router;
