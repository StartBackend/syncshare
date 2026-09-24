const Y = require('yjs');
const CodeSnapshot = require('../models/CodeSnapshot');

// In-memory registry of live Y.Doc instances, keyed by `${workspaceId}:${language}`.
// This is per-Node-process state. If you run multiple instances, pair this
// with the Redis Socket.io adapter so 'code:update' events fan out across
// processes — each process still keeps its own Y.Doc mirror in memory.
const docs = new Map();

function docKey(workspaceId, language) {
  return `${workspaceId}:${language}`;
}

async function getOrCreateDoc(workspaceId, language) {
  const key = docKey(workspaceId, language);
  if (docs.has(key)) {
    return docs.get(key);
  }

  const yDoc = new Y.Doc();

  const snapshot = await CodeSnapshot.findOne({ workspaceId, language });
  if (snapshot && snapshot.yDocState) {
    const update = Buffer.from(snapshot.yDocState, 'base64');
    Y.applyUpdate(yDoc, update);
  }

  docs.set(key, yDoc);
  return yDoc;
}

// Debounced persistence so we don't hit Mongo on every keystroke.
const pendingSaves = new Map();
const SAVE_DEBOUNCE_MS = 2000;

function scheduleSave(workspaceId, language, yDoc) {
  const key = docKey(workspaceId, language);
  if (pendingSaves.has(key)) {
    clearTimeout(pendingSaves.get(key));
  }

  const timer = setTimeout(async () => {
    pendingSaves.delete(key);
    try {
      const update = Y.encodeStateAsUpdate(yDoc);
      const content = yDoc.getText('code').toString();

      await CodeSnapshot.findOneAndUpdate(
        { workspaceId, language },
        {
          content,
          yDocState: Buffer.from(update).toString('base64'),
        },
        { upsert: true }
      );
    } catch (err) {
      console.error('[yjs] snapshot save failed:', err.message);
    }
  }, SAVE_DEBOUNCE_MS);

  pendingSaves.set(key, timer);
}

function encodeStateVector(yDoc) {
  return Buffer.from(Y.encodeStateVector(yDoc)).toString('base64');
}

function encodeStateAsUpdate(yDoc, sinceStateVectorB64) {
  const sv = sinceStateVectorB64 ? Buffer.from(sinceStateVectorB64, 'base64') : undefined;
  return Buffer.from(Y.encodeStateAsUpdate(yDoc, sv)).toString('base64');
}

function applyUpdateB64(yDoc, updateB64) {
  Y.applyUpdate(yDoc, Buffer.from(updateB64, 'base64'));
}

module.exports = {
  getOrCreateDoc,
  scheduleSave,
  encodeStateVector,
  encodeStateAsUpdate,
  applyUpdateB64,
};
