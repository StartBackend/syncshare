const mongoose = require('mongoose');

const CodeSnapshotSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    language: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      default: '',
    },
    // Yjs document state stored as base64-encoded update, so a reconnecting
    // client (or a fresh server instance) can rehydrate the CRDT doc.
    yDocState: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

CodeSnapshotSchema.index({ workspaceId: 1, language: 1 }, { unique: true });

module.exports = mongoose.model('CodeSnapshot', CodeSnapshotSchema);
