const mongoose = require('mongoose');

const FileAssetSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    filename: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    path: {
      type: String,
      required: true,
    },
    mimeType: String,
    size: Number,
    uploadedBy: {
      type: String,
      default: 'anonymous',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FileAsset', FileAssetSchema);
