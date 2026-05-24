const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

// Payout table: PAYOUT[picks][hits] = multiplier
const PAYOUT = {
  1:  [0, 3.72],
  2:  [0, 0, 12],
  3:  [0, 0, 1.5, 20],
  4:  [0, 0, 1,   5,   75],
  5:  [0, 0, 0,   3,   15,  100],
  6:  [0, 0, 0,   1.5, 6,   60,  300],
  7:  [0, 0, 0,   0.5, 3,   25,  200,  2000],
  8:  [0, 0, 0,   0,   2,   12,  80,   600,  5000],
  9:  [0, 0, 0,   0,   1.5, 8,   40,   250,  2500, 15000],
  10: [0, 0, 0,   0,   0.5, 4,   20,   100,  800,  5000,  50000],
};

function drawNumbers() {
  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 20).sort((a, b) => a - b);
}

async function play(userId, betAmount, picks) {
  if (!Array.isArray(picks) || picks.length < 1 || picks.length > 10) {
    throw new Error('INVALID_PICKS');
  }
  const uniquePicks = [...new Set(picks.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 80))];
  if (uniquePicks.length !== picks.length) throw new Error('INVALID_PICKS');

  const betCents = toCents(betAmount);

  const deducted = await prisma.user.updateMany({
    where: { id: userId, balance: { gte: toDollars(betCents) } },
    data: { balance: { decrement: toDollars(betCents) } },
  });
  if (deducted.count === 0) throw new Error('INSUFFICIENT_FUNDS');
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const drawn = drawNumbers();
  const hits = uniquePicks.filter(p => drawn.includes(p)).length;
  const payoutRow = PAYOUT[uniquePicks.length];
  const multiplier = payoutRow[hits] ?? 0;
  const winCents = Math.round(betCents * multiplier);

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { balance: { increment: toDollars(winCents) } },
  });
  if (winCents > 0) {
    await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
  }
  await recordGameActivity(userId, 'Keno', toDollars(betCents), toDollars(winCents));

  return {
    drawn,
    picks: uniquePicks,
    hits,
    multiplier,
    win: toDollars(winCents),
    newBalance: updatedUser.balance,
  };
}

module.exports = { play, PAYOUT };
