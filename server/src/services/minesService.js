const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

const calcMultiplier = (tilesRevealed, bombCount) => {
  const totalTiles = 25;
  const safeTiles = totalTiles - bombCount;
  let probability = 1.0;
  for (let i = 0; i < tilesRevealed; i++) probability *= (safeTiles - i) / (totalTiles - i);
  const rawMult = 1 / probability;
  return Math.max(1.0, Number((rawMult * 0.99).toFixed(2)));
};

async function start(userId, betAmount, bombCount) {
  const betCents = toCents(betAmount);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const balanceCents = toCents(user?.balance);
  if (!user || balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  const bombs = [];
  while (bombs.length < bombCount) {
    const idx = Math.floor(Math.random() * 25);
    if (!bombs.includes(idx)) bombs.push(idx);
  }

  await prisma.user.update({ where: { id: userId }, data: { balance: toDollars(balanceCents - betCents) } });
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const game = await prisma.minesGame.create({
    data: {
      userId,
      betAmount,
      bombCount,
      bombs: JSON.stringify(bombs),
      revealed: JSON.stringify([]),
      status: 'ACTIVE',
      multiplier: 1.0,
    },
  });

  return { gameId: game.id, betAmount, bombCount, multiplier: 1.0, revealed: [], newBalance: toDollars(balanceCents - betCents) };
}

async function flip(userId, gameId, tileIndex) {
  const game = await prisma.minesGame.findUnique({ where: { id: gameId } });
  if (!game || game.userId !== userId || game.status !== 'ACTIVE') throw new Error('INVALID_GAME');

  const bombs = JSON.parse(game.bombs);
  const revealed = JSON.parse(game.revealed);
  if (revealed.includes(tileIndex)) throw new Error('ALREADY_REVEALED');

  if (bombs.includes(tileIndex)) {
    await prisma.minesGame.update({ where: { id: gameId }, data: { status: 'BUST' } });
    await recordGameActivity(userId, 'Mines', game.betAmount, 0);
    return { status: 'BUST', bombs };
  }

  revealed.push(tileIndex);
  const newMultiplier = calcMultiplier(revealed.length, game.bombCount);
  await prisma.minesGame.update({ where: { id: gameId }, data: { revealed: JSON.stringify(revealed), multiplier: newMultiplier } });

  return { status: 'ACTIVE', revealed, multiplier: newMultiplier, nextMultiplier: calcMultiplier(revealed.length + 1, game.bombCount) };
}

async function cashout(userId, gameId) {
  const game = await prisma.minesGame.findUnique({ where: { id: gameId } });
  if (!game || game.userId !== userId || game.status !== 'ACTIVE') throw new Error('INVALID_GAME');

  const revealed = JSON.parse(game.revealed);
  if (revealed.length === 0) throw new Error('NO_REVEAL');

  const winCents = Math.round(toCents(game.betAmount) * game.multiplier);
  const user = await prisma.user.update({ where: { id: userId }, data: { balance: { increment: toDollars(winCents) } } });

  await prisma.minesGame.update({ where: { id: gameId }, data: { status: 'WON' } });
  await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
  await recordGameActivity(userId, 'Mines', game.betAmount, toDollars(winCents));

  return { status: 'WON', winAmount: toDollars(winCents), newBalance: user.balance, bombs: JSON.parse(game.bombs) };
}

module.exports = { start, flip, cashout };
