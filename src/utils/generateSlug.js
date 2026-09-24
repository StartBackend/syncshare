const { customAlphabet } = require('nanoid');

// Unambiguous alphabet (no 0/O/1/l confusion) for shareable links
const alphabet = '23456789abcdefghjkmnpqrstuvwxyz';
const nanoid = customAlphabet(alphabet, 10);

function generateSlug() {
  return nanoid();
}

module.exports = generateSlug;
