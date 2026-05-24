const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/utils/prisma');
const { resetDb } = require('./helpers/db');

let token;

beforeAll(async () => {
  await resetDb();

  const username = `errorUser_${Date.now()}`;
  const res = await request(app).post('/api/auth/register').send({ username, password: 'secret123' });
  token = res.body.token;
});

describe('Unified error shape', () => {
  it('returns UNAUTHORIZED for protected route without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing token',
      },
    });
  });

  it('returns VALIDATION_ERROR with details for invalid payload', async () => {
    const res = await request(app)
      .post('/api/games/slots')
      .set('Authorization', `Bearer ${token}`)
      .send({ betAmount: -5 });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  it('returns mapped INSUFFICIENT_FUNDS for game service errors', async () => {
    const res = await request(app)
      .post('/api/games/slots')
      .set('Authorization', `Bearer ${token}`)
      .send({ betAmount: 999999 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'INSUFFICIENT_FUNDS',
        message: 'Insufficient funds',
      },
    });
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
