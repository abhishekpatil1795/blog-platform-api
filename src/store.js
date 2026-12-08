const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const file = path.resolve(process.env.DATA_FILE || './data/db.json');
const emptyDb = { users: [], posts: [], comments: [], likes: [] };

function ensureDb() {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(emptyDb, null, 2));
}

function read() {
  ensureDb();
  try { return { ...emptyDb, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; }
  catch { return structuredClone(emptyDb); }
}

function write(db) {
  ensureDb();
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, file);
  return db;
}

function id() { return crypto.randomUUID(); }
function now() { return new Date().toISOString(); }
function publicUser(user) { return user && { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt }; }

module.exports = { file, read, write, id, now, publicUser };
