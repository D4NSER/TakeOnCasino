const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

async function playSlots(userId, betAmount) {
  const betCents = toCents(betAmount);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const balanceCents = toCents(user?.balance);
  if (!user || balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  const symbols = ['🍒', '🍋', '🍊', '🍇', '🔔', '💎'];
  const reel = () => symbols[Math.floor(Math.random() * symbols.length)];
  const result = [reel(), reel(), reel()];

  let winCents = 0;
  if (result[0] === result[1] && result[1] === result[2]) {
    if (result[0] === '💎') winCents = betCents * 50;
    else if (result[0] === '🔔') winCents = betCents * 20;
    else winCents = betCents * 10;
  } else if (new Set(result).size === 2) {
    winCents = betCents * 2;
  }

  const newBalanceCents = balanceCents - betCents + winCents;

  await prisma.$transaction([
    prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } }),
    winCents > 0 ? prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } }) : null,
    prisma.user.update({ where: { id: userId }, data: { balance: toDollars(newBalanceCents) } })
  ].filter(Boolean));

  await recordGameActivity(userId, 'Slots', toDollars(betCents), toDollars(winCents));

  return { result, winAmount: toDollars(winCents), newBalance: toDollars(newBalanceCents) };
}

module.exports = { playSlots };
