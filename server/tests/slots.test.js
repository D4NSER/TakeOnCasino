const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/utils/prisma');
const { resetDb } = require('./helpers/db');

let token;
let username;

beforeAll(async () => {
  await resetDb();
  username = `slotsUser_${Date.now()}`;
  const res = await request(app).post('/api/auth/register').send({ username, password: 'secret123' });
  token = res.body.token;
  await prisma.user.update({ where: { username }, data: { balance: 1000 } });
});

describe('Slots game flow', () => {
  it('plays slots and returns result', async () => {
    const res = await request(app)
      .post('/api/games/slots')
      .set('Authorization', `Bearer ${token}`)
      .send({ betAmount: 10 });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('result');
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
