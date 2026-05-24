const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

// 12 visual segments. Weights are hidden from the player (like a slot machine).
const SEGMENTS = [
  { mult: 0,   label: 'LOSE', color: '#1e293b' },
  { mult: 1.5, label: '1.5×', color: '#3b82f6' },
  { mult: 0,   label: 'LOSE', color: '#0f172a' },
  { mult: 2,   label: '2×',   color: '#10b981' },
  { mult: 0.5, label: '½×',   color: '#475569' },
  { mult: 3,   label: '3×',   color: '#f97316' },
  { mult: 0,   label: 'LOSE', color: '#1e293b' },
  { mult: 5,   label: '5×',   color: '#f59e0b' },
  { mult: 0.5, label: '½×',   color: '#334155' },
  { mult: 10,  label: '10×',  color: '#ef4444' },
  { mult: 0,   label: 'LOSE', color: '#0f172a' },
  { mult: 20,  label: '20×',  color: '#a855f7' },
];

// Weighted probabilities — heavier weight on lower/zero outcomes
const WEIGHTS = [30, 14, 30, 10, 14, 7, 30, 5, 10, 3, 25, 1];
const TOTAL_WEIGHT = WEIGHTS.reduce((s, w) => s + w, 0);

function pickSegment() {
  let rand = Math.random() * TOTAL_WEIGHT;
  for (let i = 0; i < WEIGHTS.length; i++) {
    rand -= WEIGHTS[i];
    if (rand <= 0) return i;
  }
  return WEIGHTS.length - 1;
}

async function spin(userId, betAmount) {
  const betCents = toCents(betAmount);

  const deducted = await prisma.user.updateMany({
    where: { id: userId, balance: { gte: toDollars(betCents) } },
    data: { balance: { decrement: toDollars(betCents) } },
  });
  if (deducted.count === 0) throw new Error('INSUFFICIENT_FUNDS');
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const segmentIndex = pickSegment();
  const mult = SEGMENTS[segmentIndex].mult;
  const winCents = Math.round(betCents * mult);

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { balance: { increment: toDollars(winCents) } },
  });
  if (winCents > 0) {
    await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
  }
  await recordGameActivity(userId, 'Wheel', toDollars(betCents), toDollars(winCents));

  return {
    segmentIndex,
    multiplier: mult,
    win: toDollars(winCents),
    newBalance: updatedUser.balance,
  };
}

module.exports = { spin, SEGMENTS };
