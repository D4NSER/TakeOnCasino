const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

async function play(userId, betAmount, targetMultiplier) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const balanceCents = toCents(user?.balance);
  const betCents = toCents(betAmount);
  if (!user || balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  await prisma.user.update({ where: { id: userId }, data: { balance: toDollars(balanceCents - betCents) } });
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const random = Math.random();
  const result = Math.max(1.0, Math.floor((0.99 / random) * 100) / 100);

  let winCents = 0;
  const won = result >= targetMultiplier;
  if (won) {
    winCents = Math.round(betCents * targetMultiplier);
    await prisma.user.update({ where: { id: userId }, data: { balance: toDollars(balanceCents - betCents + winCents) } });
    await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
  }

  await recordGameActivity(userId, 'Limbo', toDollars(betCents), toDollars(winCents));
  const updatedUser = await prisma.user.findUnique({ where: { id: userId } });

  return { result, targetMultiplier, won, win: toDollars(winCents), newBalance: updatedUser.balance };
}

module.exports = { play };
