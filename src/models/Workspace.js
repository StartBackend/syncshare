const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const WorkspaceSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      default: 'Untitled Workspace',
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      required: false, // allow anonymous workspace creation
    },
    languages: {
      type: [String],
      default: ['javascript'],
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

WorkspaceSchema.methods.checkPassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

WorkspaceSchema.statics.hashPassword = function (plain) {
  return bcrypt.hash(plain, 10);
};

module.exports = mongoose.model('Workspace', WorkspaceSchema);
