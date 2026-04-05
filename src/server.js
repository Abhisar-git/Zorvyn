const bcrypt = require('bcryptjs');

const app = require('./app');
const { init, get, run } = require('./db');
const { nowIso } = require('./utils/time');

const PORT = process.env.PORT || 4000;

const ensureDefaultAdmin = async () => {
  const row = await get('SELECT COUNT(*) as count FROM users');
  if (row && row.count > 0) return;

  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || 'admin@zorvyn.local').toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || 'admin123';
  const fullName = process.env.BOOTSTRAP_ADMIN_NAME || 'System Admin';

  const hashed = await bcrypt.hash(password, 10);
  const timestamp = nowIso();

  await run(
    `INSERT INTO users (full_name, email, password_hash, role, status, created_at, updated_at)
     VALUES (?, ?, ?, 'admin', 'active', ?, ?)` ,
    [fullName, email, hashed, timestamp, timestamp]
  );

  console.log('Seeded default admin user.');
  console.log(`Email: ${email}`);
  console.log(`Password: ${password}`);
};

const start = async () => {
  await init();
  await ensureDefaultAdmin();

  app.listen(PORT, () => {
    console.log(`Finance dashboard API running on http://localhost:${PORT}`);
  });
};

start();
