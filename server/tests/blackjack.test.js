const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/utils/prisma');
const { resetDb } = require('./helpers/db');

let token;

beforeAll(async () => {
  await resetDb();
  const username = `blackjackUser_${Date.now()}`;
  const register = await request(app).post('/api/auth/register').send({ username, password: 'secret123' });
  token = register.body.token;
  await prisma.user.update({ where: { username }, data: { balance: 1000 } });
});

describe('Blackjack flow', () => {
  it('deals and processes an action', async () => {
    const deal = await request(app)
      .post('/api/games/blackjack/deal')
      .set('Authorization', `Bearer ${token}`)
      .send({ betAmount: 10 });

    expect(deal.status).toBe(200);
    expect(deal.body.gameId).toBeDefined();
    expect(Array.isArray(deal.body.playerHand)).toBe(true);
    expect(Array.isArray(deal.body.dealerHand)).toBe(true);
    expect(deal.body.status).toBeDefined();

    // Some deals resolve immediately (e.g. natural blackjack), so action is only valid for ACTIVE games.
    if (deal.body.status !== 'ACTIVE') {
      expect(['PLAYER_WIN', 'PUSH']).toContain(deal.body.status);
      expect(deal.body.newBalance).toBeDefined();
      return;
    }

    const action = await request(app)
      .post('/api/games/blackjack/action')
      .set('Authorization', `Bearer ${token}`)
      .send({ gameId: deal.body.gameId, action: 'stand' });

    expect(action.status).toBe(200);
    expect(action.body.gameId).toBe(deal.body.gameId);
    expect(action.body.status).toBeDefined();
    expect(action.body.newBalance).toBeDefined();
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
