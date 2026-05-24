const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/utils/prisma');
const { resetDb } = require('./helpers/db');

let token;
let userId;

beforeAll(async () => {
  await resetDb();
  const username = `minesUser_${Date.now()}`;
  const register = await request(app).post('/api/auth/register').send({ username, password: 'secret123' });
  token = register.body.token;

  const user = await prisma.user.findUnique({ where: { username } });
  userId = user.id;
  await prisma.user.update({ where: { id: userId }, data: { balance: 1000 } });
});

describe('Mines flow', () => {
  it('starts, flips a safe tile, and cashes out', async () => {
    const start = await request(app)
      .post('/api/games/mines/start')
      .set('Authorization', `Bearer ${token}`)
      .send({ betAmount: 10, bombCount: 3 });

    expect(start.status).toBe(200);
    expect(start.body.gameId).toBeDefined();

    const game = await prisma.minesGame.findUnique({ where: { id: start.body.gameId } });
    const bombs = JSON.parse(game.bombs);
    const safeTile = [...Array(25).keys()].find((n) => !bombs.includes(n));
    expect(typeof safeTile).toBe('number');

    const flip = await request(app)
      .post('/api/games/mines/flip')
      .set('Authorization', `Bearer ${token}`)
      .send({ gameId: start.body.gameId, tileIndex: safeTile });

    expect(flip.status).toBe(200);
    expect(flip.body.status).toBe('ACTIVE');
    expect(Array.isArray(flip.body.revealed)).toBe(true);

    const cashout = await request(app)
      .post('/api/games/mines/cashout')
      .set('Authorization', `Bearer ${token}`)
      .send({ gameId: start.body.gameId });

    expect(cashout.status).toBe(200);
    expect(cashout.body.status).toBe('WON');
    expect(cashout.body.winAmount).toBeGreaterThan(0);
    expect(cashout.body.newBalance).toBeGreaterThan(0);
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
