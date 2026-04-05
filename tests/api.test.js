const path = require('path');
const fs = require('fs');
const request = require('supertest');
const bcrypt = require('bcryptjs');

const dbFile = path.join(__dirname, 'test.db');
process.env.DB_PATH = dbFile;
process.env.JWT_SECRET = 'test-secret';

const app = require('../src/app');
const { init, run, get, all, close } = require('../src/db');
const { nowIso } = require('../src/utils/time');

const seedUser = async ({ fullName, email, password, role, status = 'active' }) => {
  const hashed = await bcrypt.hash(password, 10);
  const timestamp = nowIso();
  const result = await run(
    `INSERT INTO users (full_name, email, password_hash, role, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)` ,
    [fullName, email.toLowerCase(), hashed, role, status, timestamp, timestamp]
  );
  return result.id;
};

let adminToken;
let analystToken;
let viewerToken;
let recordId;
let recordIdTwo;

beforeAll(async () => {
  if (fs.existsSync(dbFile)) {
    fs.unlinkSync(dbFile);
  }

  await init();

  await seedUser({
    fullName: 'System Admin',
    email: 'admin@zorvyn.local',
    password: 'admin123',
    role: 'admin',
  });

  await seedUser({
    fullName: 'Mira Analyst',
    email: 'mira@zorvyn.local',
    password: 'analyst123',
    role: 'analyst',
  });

  await seedUser({
    fullName: 'Vivek Viewer',
    email: 'vivek@zorvyn.local',
    password: 'viewer123',
    role: 'viewer',
  });

  adminToken = (
    await request(app)
      .post('/auth/login')
      .send({ email: 'admin@zorvyn.local', password: 'admin123' })
  ).body.token;

  analystToken = (
    await request(app)
      .post('/auth/login')
      .send({ email: 'mira@zorvyn.local', password: 'analyst123' })
  ).body.token;

  viewerToken = (
    await request(app)
      .post('/auth/login')
      .send({ email: 'vivek@zorvyn.local', password: 'viewer123' })
  ).body.token;
});

afterAll(async () => {
  await close();
  if (fs.existsSync(dbFile)) {
    fs.unlinkSync(dbFile);
  }
});

describe('Health', () => {
  test('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('Auth', () => {
  test('POST /auth/login rejects wrong password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'admin@zorvyn.local', password: 'nope' });
    expect(res.status).toBe(401);
  });

  test('GET /auth/me requires token', async () => {
    const res = await request(app).get('/auth/me');
    expect(res.status).toBe(401);
  });

  test('GET /auth/me returns user payload', async () => {
    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('admin@zorvyn.local');
  });
});

describe('Users', () => {
  test('Admin can create a user', async () => {
    const res = await request(app)
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Ava Patel',
        email: 'ava@zorvyn.local',
        password: 'securepass',
        role: 'analyst',
      });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('analyst');
  });

  test('Duplicate email is rejected', async () => {
    const res = await request(app)
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Duplicate',
        email: 'ava@zorvyn.local',
        password: 'securepass',
        role: 'viewer',
      });

    expect(res.status).toBe(409);
  });

  test('Analyst cannot create a user', async () => {
    const res = await request(app)
      .post('/users')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        fullName: 'No Access',
        email: 'noaccess@zorvyn.local',
        password: 'securepass',
        role: 'viewer',
      });

    expect(res.status).toBe(403);
  });

  test('Admin can list users with filters', async () => {
    const res = await request(app)
      .get('/users?role=analyst')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.users.length).toBeGreaterThan(0);
  });

  test('Admin can update user status', async () => {
    const userRow = await get('SELECT id FROM users WHERE email = ?', ['ava@zorvyn.local']);

    const res = await request(app)
      .patch(`/users/${userRow.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'inactive' });

    expect(res.status).toBe(200);
    expect(res.body.user.status).toBe('inactive');
  });
});

describe('Records', () => {
  test('Viewer cannot create record', async () => {
    const res = await request(app)
      .post('/records')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        amount: 1200,
        kind: 'income',
        category: 'Sales',
        occurredOn: '2026-04-01',
      });

    expect(res.status).toBe(403);
  });

  test('Admin cannot create record with invalid payload', async () => {
    const res = await request(app)
      .post('/records')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        amount: -1,
        kind: 'income',
        category: 'Sales',
        occurredOn: '2026-04-01',
      });

    expect(res.status).toBe(400);
  });

  test('Admin can create records', async () => {
    const first = await request(app)
      .post('/records')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        amount: 4200,
        kind: 'income',
        category: 'Consulting',
        occurredOn: '2026-04-01',
        notes: 'April retainer',
      });

    expect(first.status).toBe(201);
    recordId = first.body.record.id;

    const second = await request(app)
      .post('/records')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        amount: 950,
        kind: 'expense',
        category: 'Travel',
        occurredOn: '2026-04-02',
      });

    expect(second.status).toBe(201);
    recordIdTwo = second.body.record.id;
  });

  test('Analyst can list records and use filters', async () => {
    const res = await request(app)
      .get('/records?kind=income&from=2026-04-01&to=2026-04-30')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.records.length).toBeGreaterThan(0);
  });

  test('Analyst can fetch a record by id', async () => {
    const res = await request(app)
      .get(`/records/${recordId}`)
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.record.id).toBe(recordId);
  });

  test('Admin can update record', async () => {
    const res = await request(app)
      .patch(`/records/${recordId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ notes: 'Updated note' });

    expect(res.status).toBe(200);
    expect(res.body.record.notes).toBe('Updated note');
  });

  test('Admin can delete record', async () => {
    const res = await request(app)
      .delete(`/records/${recordIdTwo}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(204);

    const check = await request(app)
      .get(`/records/${recordIdTwo}`)
      .set('Authorization', `Bearer ${analystToken}`);

    expect(check.status).toBe(404);
  });
});

describe('Dashboard', () => {
  test('Viewer can access summary', async () => {
    const res = await request(app)
      .get('/dashboard/summary')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.summary.totalIncome).toBeGreaterThan(0);
    expect(res.body.summary.totalExpense).toBeGreaterThanOrEqual(0);
  });

  test('Summary respects date filters', async () => {
    const res = await request(app)
      .get('/dashboard/summary?from=2026-04-01&to=2026-04-01')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.summary.totalExpense).toBe(0);
  });

  test('Summary requires auth token', async () => {
    const res = await request(app).get('/dashboard/summary');
    expect(res.status).toBe(401);
  });
});
