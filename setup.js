const readline = require('readline');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const db = require('./db/database');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function question(prompt) {
  return new Promise(resolve => rl.question(prompt, resolve));
}

async function main() {
  console.log('=== Clock-In App Setup ===\n');

  const existing = db.prepare('SELECT id FROM manager WHERE id = 1').get();
  if (existing) {
    const overwrite = await question('Manager account already exists. Overwrite? (y/N): ');
    if (overwrite.toLowerCase() !== 'y') {
      console.log('Setup cancelled.');
      rl.close();
      return;
    }
  }

  let password;
  while (true) {
    password = await question('Enter manager password (min 8 chars): ');
    if (password.length < 8) {
      console.log('Password must be at least 8 characters.');
      continue;
    }
    const confirm = await question('Confirm manager password: ');
    if (password !== confirm) {
      console.log('Passwords do not match.');
      continue;
    }
    break;
  }

  console.log('\nHashing password (this takes a moment)...');
  const hash = await bcrypt.hash(password, 12);

  db.prepare(`
    INSERT INTO manager (id, password_hash, updated_at)
    VALUES (1, ?, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET password_hash = excluded.password_hash, updated_at = excluded.updated_at
  `).run(hash);

  // Write .env if it doesn't exist
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) {
    const secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(envPath, `SESSION_SECRET=${secret}\nPORT=3000\n`);
    console.log('.env file created with SESSION_SECRET.');
  } else {
    console.log('.env file already exists, skipping.');
  }

  console.log('\nSetup complete! Run "npm run dev" to start the server.');
  rl.close();
}

main().catch(err => {
  console.error('Setup failed:', err);
  process.exit(1);
});
