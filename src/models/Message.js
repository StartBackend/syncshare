const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    username: {
      type: String,
      required: true,
    },
    text: {
      type: String,
      required: true,
      maxlength: 4000,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Message', MessageSchema);
