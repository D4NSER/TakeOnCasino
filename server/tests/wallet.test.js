const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/utils/prisma');
const { resetDb } = require('./helpers/db');

let token;
let username;

beforeAll(async () => {
  await resetDb();
  username = `walletUser_${Date.now()}`;
  const res = await request(app).post('/api/auth/register').send({ username, password: 'secret123' });
  token = res.body.token;
});

describe('Wallet withdraw validation', () => {
  it('rejects withdraw with insufficient funds', async () => {
    const res = await request(app)
      .post('/api/wallet/transaction')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 100, type: 'WITHDRAW' });
    expect(res.status).toBe(400);
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
