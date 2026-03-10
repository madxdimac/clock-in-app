const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'app.db');

const _db = new DatabaseSync(DB_PATH);

// Enable WAL mode and foreign keys
_db.exec("PRAGMA journal_mode = WAL");
_db.exec("PRAGMA foreign_keys = ON");

// Run schema
const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
_db.exec(schema);

// Thin wrapper: same API as better-sqlite3, converts BigInt lastInsertRowid to Number
const db = {
  prepare(sql) {
    const stmt = _db.prepare(sql);
    return {
      run(...args) {
        const r = stmt.run(...args);
        return { changes: r.changes, lastInsertRowid: Number(r.lastInsertRowid) };
      },
      get(...args) { return stmt.get(...args); },
      all(...args) { return stmt.all(...args); }
    };
  },
  exec(sql) { return _db.exec(sql); }
};

module.exports = db;
