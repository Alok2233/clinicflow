const Database = require('better-sqlite3');
const path = require('path');

const os = require('os');
const fs = require('fs');

let dbPath;

if (process.versions && process.versions.electron) {
  try {
    const { app } = require('electron');
    const userDataPath = app.getPath('userData');
    dbPath = path.join(userDataPath, 'clinicflow.db');
  } catch (err) {
    dbPath = path.join(os.homedir(), '.clinicflow', 'clinicflow.db');
  }
} else {
  dbPath = path.join(__dirname, 'clinicflow.db');
}

const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

console.log('Using database at:', dbPath);
const db = new Database(dbPath, { verbose: console.log });

// Enable foreign keys
db.pragma('foreign_keys = ON');

module.exports = db;
