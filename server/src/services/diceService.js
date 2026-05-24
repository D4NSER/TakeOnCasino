const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

// Bet types and their payouts
// HIGH  (total 8-12): P=15/36, pays 2×
// LOW   (total 2-6):  P=15/36, pays 2×
// SEVEN (total = 7):  P=6/36,  pays 5×
// DOUBLE (same face): P=6/36,  pays 5×
const BET_TYPES = {
  high:   { payout: 2 },
  low:    { payout: 2 },
  seven:  { payout: 5 },
  double: { payout: 5 },
};

function roll() {
  return [Math.ceil(Math.random() * 6), Math.ceil(Math.random() * 6)];
}

function evaluate(d1, d2, betType) {
  const total = d1 + d2;
  switch (betType) {
    case 'high':   return total >= 8 && total <= 12;
    case 'low':    return total >= 2 && total <= 6;
    case 'seven':  return total === 7;
    case 'double': return d1 === d2;
    default:       return false;
  }
}

async function play(userId, betAmount, betType) {
  if (!BET_TYPES[betType]) throw new Error('INVALID_BET_TYPE');
  const betCents = toCents(betAmount);

  const deducted = await prisma.user.updateMany({
    where: { id: userId, balance: { gte: toDollars(betCents) } },
    data: { balance: { decrement: toDollars(betCents) } },
  });
  if (deducted.count === 0) throw new Error('INSUFFICIENT_FUNDS');
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const [d1, d2] = roll();
  const won = evaluate(d1, d2, betType);
  const payout = BET_TYPES[betType].payout;
  const winCents = won ? Math.round(betCents * payout) : 0;

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { balance: { increment: toDollars(winCents) } },
  });
  if (winCents > 0) {
    await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
  }
  await recordGameActivity(userId, 'Dice', toDollars(betCents), toDollars(winCents));

  return {
    dice: [d1, d2],
    total: d1 + d2,
    won,
    payout: won ? payout : 0,
    win: toDollars(winCents),
    newBalance: updatedUser.balance,
  };
}

module.exports = { play, BET_TYPES };
