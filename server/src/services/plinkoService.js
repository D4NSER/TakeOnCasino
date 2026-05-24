const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

const table = {
  8: {
    low: [5.6, 2.1, 1.1, 1.0, 0.5, 1.0, 1.1, 2.1, 5.6],
    medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29]
  },
  12: {
    low: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    medium: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    high: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170]
  },
  16: {
    low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
    medium: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
    high: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000]
  }
};

async function play(userId, betAmount, rows = 12, risk = 'medium', ballCount = 1) {
  const betCents = toCents(betAmount);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const balanceCents = toCents(user?.balance);
  if (!user || balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  const count = Math.max(1, Math.min(20, Number(ballCount)));
  const betPerBall = betAmount / count;

  // Atomic deduct: only succeeds if balance is still sufficient (prevents double-spend race)
  const deducted = await prisma.user.updateMany({
    where: { id: userId, balance: { gte: toDollars(betCents) } },
    data: { balance: { decrement: toDollars(betCents) } },
  });
  if (deducted.count === 0) throw new Error('INSUFFICIENT_FUNDS');
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const activeRows = [8, 12, 16].includes(Number(rows)) ? Number(rows) : 12;
  const activeRisk = ['low', 'medium', 'high'].includes(risk) ? risk : 'medium';

  let totalWinCents = 0;
  const ballResults = [];

  for (let b = 0; b < count; b++) {
    const path = [];
    let pocket = 0;
    for (let i = 0; i < activeRows; i++) {
      const step = Math.random() < 0.5 ? 0 : 1;
      path.push(step);
      pocket += step;
    }
    const multiplier = table[activeRows][activeRisk][pocket];
    const winCents = Math.round(toCents(betPerBall) * multiplier);
    totalWinCents += winCents;
    ballResults.push({ path, pocket, multiplier, win: toDollars(winCents) });
  }

  // Atomic credit: always safe to increment
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { balance: { increment: toDollars(totalWinCents) } },
  });
  if (totalWinCents > 0) await prisma.transaction.create({ data: { userId, amount: toDollars(totalWinCents), type: WIN } });
  await recordGameActivity(userId, 'Plinko', toDollars(betCents), toDollars(totalWinCents));

  return { results: ballResults, totalWin: toDollars(totalWinCents), newBalance: updatedUser.balance };
}

module.exports = { play };
