const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/utils/prisma');
const { resetDb } = require('./helpers/db');

beforeAll(async () => {
  await resetDb();
});

describe('Auth', () => {
  it('registers and logins', async () => {
    const username = `tester_${Date.now()}`;
    const register = await request(app).post('/api/auth/register').send({ username, password: 'secret123' });
    expect(register.status).toBe(200);
    expect(register.body.token).toBeDefined();

    const login = await request(app).post('/api/auth/login').send({ username, password: 'secret123' });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeDefined();
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
