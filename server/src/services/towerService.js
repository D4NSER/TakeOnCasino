const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

const ROWS = 8;

const DIFFICULTY = {
  easy:   { tilesPerRow: 3, trapsPerRow: 1 },
  medium: { tilesPerRow: 3, trapsPerRow: 2 },
  hard:   { tilesPerRow: 2, trapsPerRow: 1 },
};

// Pre-defined multiplier tables per difficulty (cumulative after each safe row)
const MULT_TABLE = {
  easy:   [1.30, 1.70, 2.20, 2.90, 3.80, 4.90, 6.40, 8.30],
  medium: [1.60, 2.60, 4.20, 6.70, 10.8, 17.3, 27.7, 44.4],
  hard:   [1.80, 3.25, 5.85, 10.5, 18.9, 34.1, 61.4, 110.0],
};

// userId -> { floors, betCents, difficulty, currentRow, active }
const games = new Map();

function generateFloors(difficulty) {
  const { tilesPerRow, trapsPerRow } = DIFFICULTY[difficulty];
  const floors = [];
  for (let r = 0; r < ROWS; r++) {
    const indices = Array.from({ length: tilesPerRow }, (_, i) => i);
    // Shuffle and pick trapsPerRow as traps
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    floors.push({ traps: indices.slice(0, trapsPerRow) });
  }
  return floors;
}

async function start(userId, betAmount, difficulty = 'medium') {
  const diff = DIFFICULTY[difficulty] ? difficulty : 'medium';
  const betCents = toCents(betAmount);

  const deducted = await prisma.user.updateMany({
    where: { id: userId, balance: { gte: toDollars(betCents) } },
    data: { balance: { decrement: toDollars(betCents) } },
  });
  if (deducted.count === 0) throw new Error('INSUFFICIENT_FUNDS');
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const floors = generateFloors(diff);
  games.set(userId, { floors, betCents, difficulty: diff, currentRow: 0, active: true });

  const user = await prisma.user.findUnique({ where: { id: userId } });

  return {
    rows: ROWS,
    tilesPerRow: DIFFICULTY[diff].tilesPerRow,
    difficulty: diff,
    multiplierTable: MULT_TABLE[diff],
    newBalance: user.balance,
  };
}

async function climb(userId, tileIndex) {
  const game = games.get(userId);
  if (!game || !game.active) throw new Error('NO_ACTIVE_GAME');

  const { floors, betCents, difficulty, currentRow } = game;
  const floor = floors[currentRow];
  const isTrap = floor.traps.includes(tileIndex);

  if (isTrap) {
    game.active = false;
    // Reveal all trap positions
    const allTraps = floors.map(f => f.traps);
    await recordGameActivity(userId, 'Tower', toDollars(betCents), 0);
    return {
      safe: false,
      tileIndex,
      allTraps,
      win: 0,
      newBalance: null,
    };
  }

  game.currentRow += 1;
  const multiplier = MULT_TABLE[difficulty][currentRow];
  const winCents = Math.round(betCents * multiplier);

  if (game.currentRow >= ROWS) {
    // Auto-cashout: reached the top
    game.active = false;
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { balance: { increment: toDollars(winCents) } },
    });
    await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
    await recordGameActivity(userId, 'Tower', toDollars(betCents), toDollars(winCents));
    const allTraps = floors.map(f => f.traps);
    return {
      safe: true,
      tileIndex,
      currentRow: game.currentRow,
      multiplier,
      win: toDollars(winCents),
      newBalance: updatedUser.balance,
      completed: true,
      allTraps,
    };
  }

  return {
    safe: true,
    tileIndex,
    currentRow: game.currentRow,
    multiplier,
    potentialWin: toDollars(winCents),
    completed: false,
  };
}

async function cashout(userId) {
  const game = games.get(userId);
  if (!game || !game.active) throw new Error('NO_ACTIVE_GAME');
  if (game.currentRow === 0) throw new Error('MUST_CLIMB_ONE_ROW');

  const { betCents, difficulty, currentRow, floors } = game;
  game.active = false;

  const multiplier = MULT_TABLE[difficulty][currentRow - 1];
  const winCents = Math.round(betCents * multiplier);

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { balance: { increment: toDollars(winCents) } },
  });
  await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
  await recordGameActivity(userId, 'Tower', toDollars(betCents), toDollars(winCents));

  const allTraps = floors.map(f => f.traps);
  return {
    multiplier,
    win: toDollars(winCents),
    newBalance: updatedUser.balance,
    allTraps,
  };
}

module.exports = { start, climb, cashout, DIFFICULTY, MULT_TABLE, ROWS };
