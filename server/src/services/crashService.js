const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

const crashGames = new Map();

async function start(userId, betAmount) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const betCents = toCents(betAmount);
  const balanceCents = toCents(user?.balance);
  if (!user || balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  await prisma.user.update({ where: { id: userId }, data: { balance: toDollars(balanceCents - betCents) } });
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const random = Math.random();
  const crashPoint = Math.max(1.0, Math.floor((0.99 / (1 - random)) * 100) / 100);
  crashGames.set(userId, { betAmount, crashPoint });

  const updatedUser = await prisma.user.findUnique({ where: { id: userId } });
  return { crashPoint, newBalance: updatedUser.balance };
}

async function cashout(userId, multiplier) {
  const game = crashGames.get(userId);
  if (!game) throw new Error('NO_ACTIVE_GAME');

  const crashPoint = game.crashPoint;
  let winCents = 0;
  let cashed = false;
  if (multiplier <= crashPoint) {
    winCents = Math.round(toCents(game.betAmount) * multiplier);
    cashed = true;
    await prisma.user.update({ where: { id: userId }, data: { balance: { increment: toDollars(winCents) } } });
    await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
  }

  await recordGameActivity(userId, 'Crash', game.betAmount, toDollars(winCents));
  crashGames.delete(userId);

  const updatedUser = await prisma.user.findUnique({ where: { id: userId } });
  return { crashPoint, cashed, win: toDollars(winCents), newBalance: updatedUser.balance };
}

module.exports = { start, cashout };
