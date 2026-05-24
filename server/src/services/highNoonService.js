const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');
const { badRequest } = require('../helpers/errors');

const REELS = 5;
const ROWS = 3;
const MAX_CASCADES = 5;

const symbols = ['Q', 'K', 'A', 'BOOT', 'WHISKEY', 'HAT', 'DYNAMITE', 'REVOLVER', 'HORSE', 'ARTHUR', 'SHERIFF', 'WANTED'];
const weights = [12, 12, 12, 10, 10, 9, 8, 7, 6, 4, 3, 2];

const linePay = {
  Q: 0.5,
  K: 0.5,
  A: 0.5,
  BOOT: 1.5,
  WHISKEY: 1.5,
  HAT: 3.0,
  DYNAMITE: 3.0,
  REVOLVER: 10.0,
  HORSE: 25.0,
  ARTHUR: 50.0,
};

const bonusByUser = new Map();

const pickSymbol = () => {
  const total = weights.reduce((a, b) => a + b, 0);
  let random = Math.random() * total;
  for (let i = 0; i < symbols.length; i += 1) {
    if (random < weights[i]) return symbols[i];
    random -= weights[i];
  }
  return symbols[0];
};

const createGrid = () =>
  Array.from({ length: REELS }, () =>
    Array.from({ length: ROWS }, () => pickSymbol())
  );

const positionsFromReels = (grid, reelCount, matchFn) => {
  const positions = [];
  for (let reel = 0; reel < reelCount; reel += 1) {
    for (let row = 0; row < ROWS; row += 1) {
      if (matchFn(grid[reel][row])) positions.push([reel, row]);
    }
  }
  return positions;
};

const evaluateGrid = (grid, betCents, cascadeMultiplier) => {
  const winningLines = [];
  const clearKeys = new Set();
  let totalWinCents = 0;
  let freeSpinsAwarded = 0;

  Object.keys(linePay).forEach((target) => {
    let consecutive = 0;
    for (let reel = 0; reel < REELS; reel += 1) {
      const contains = grid[reel].some((sym) => sym === target || sym === 'SHERIFF');
      if (!contains) break;
      consecutive += 1;
    }

    if (consecutive < 3) return;

    let multiplier = linePay[target];
    if (consecutive === 4) multiplier *= 2;
    if (consecutive === 5) multiplier *= 5;
    multiplier *= cascadeMultiplier;

    const lineWinCents = Math.round(betCents * multiplier);
    totalWinCents += lineWinCents;

    const positions = positionsFromReels(
      grid,
      consecutive,
      (sym) => sym === target || sym === 'SHERIFF'
    );
    positions.forEach(([reel, row]) => clearKeys.add(`${reel}-${row}`));

    winningLines.push({
      symbol: target,
      count: consecutive,
      multiplier: Number(multiplier.toFixed(2)),
      win: toDollars(lineWinCents),
      positions,
    });
  });

  const scatterPositions = positionsFromReels(grid, REELS, (sym) => sym === 'WANTED');
  const scatterCount = scatterPositions.length;
  if (scatterCount >= 3) {
    const scatterWinCents = Math.round(betCents * 10 * cascadeMultiplier);
    totalWinCents += scatterWinCents;
    freeSpinsAwarded = 5 + (scatterCount - 3) * 2;
    scatterPositions.forEach(([reel, row]) => clearKeys.add(`${reel}-${row}`));
    winningLines.push({
      symbol: 'WANTED',
      count: scatterCount,
      multiplier: Number((10 * cascadeMultiplier).toFixed(2)),
      win: toDollars(scatterWinCents),
      isBonus: true,
      freeSpinsAwarded,
      positions: scatterPositions,
    });
  }

  const sheriffCount = positionsFromReels(grid, REELS, (sym) => sym === 'SHERIFF').length;

  return { winningLines, clearKeys, totalWinCents, freeSpinsAwarded, sheriffCount, scatterCount };
};

const tumbleGrid = (grid, clearKeys) =>
  grid.map((reel, reelIndex) => {
    const survivors = [];
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      if (!clearKeys.has(`${reelIndex}-${row}`)) {
        survivors.push(reel[row]);
      }
    }

    const next = new Array(ROWS);
    let cursor = ROWS - 1;
    survivors.forEach((sym) => {
      next[cursor] = sym;
      cursor -= 1;
    });
    while (cursor >= 0) {
      next[cursor] = pickSymbol();
      cursor -= 1;
    }
    return next;
  });

async function play(userId, betAmount) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw badRequest('USER_NOT_FOUND', 'User not found');

  const state = bonusByUser.get(userId) || { freeSpins: 0, baseBetCents: 0 };
  const isFreeSpin = state.freeSpins > 0;

  const requestedBetCents = toCents(betAmount);
  if (!isFreeSpin && requestedBetCents <= 0) throw new Error('INVALID_BET');

  const betCents = isFreeSpin ? (state.baseBetCents || requestedBetCents) : requestedBetCents;
  const balanceCents = toCents(user.balance);

  if (!isFreeSpin && balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  if (!isFreeSpin) {
    state.baseBetCents = betCents;
  } else {
    state.freeSpins -= 1;
  }

  const cascades = [];
  let grid = createGrid();
  let totalWinCents = 0;
  let totalFreeSpinsAwarded = 0;
  let totalSheriff = 0;
  let totalScatter = 0;

  for (let cascadeIndex = 1; cascadeIndex <= MAX_CASCADES; cascadeIndex += 1) {
    const evalResult = evaluateGrid(grid, betCents, cascadeIndex);
    totalSheriff += evalResult.sheriffCount;
    totalScatter += evalResult.scatterCount;

    if (evalResult.totalWinCents <= 0) break;

    totalWinCents += evalResult.totalWinCents;
    totalFreeSpinsAwarded += evalResult.freeSpinsAwarded;
    cascades.push({
      multiplier: cascadeIndex,
      grid,
      winningLines: evalResult.winningLines,
      win: toDollars(evalResult.totalWinCents),
    });

    if (evalResult.clearKeys.size === 0) break;
    grid = tumbleGrid(grid, evalResult.clearKeys);
  }

  if (totalFreeSpinsAwarded > 0) {
    state.freeSpins += totalFreeSpinsAwarded;
  }

  if (state.freeSpins > 0) {
    bonusByUser.set(userId, state);
  } else {
    bonusByUser.delete(userId);
  }

  const totalBetCents = isFreeSpin ? 0 : betCents;
  const newBalanceCents = balanceCents - totalBetCents + totalWinCents;

  await prisma.user.update({
    where: { id: user.id },
    data: { balance: toDollars(newBalanceCents) },
  });

  if (!isFreeSpin) {
    await prisma.transaction.create({
      data: { userId, amount: toDollars(totalBetCents), type: BET },
    });
  }

  if (totalWinCents > 0) {
    await prisma.transaction.create({
      data: { userId, amount: toDollars(totalWinCents), type: WIN },
    });
  }

  await recordGameActivity(userId, 'High Noon Slots', toDollars(totalBetCents), toDollars(totalWinCents));

  return {
    grid,
    totalWin: toDollars(totalWinCents),
    newBalance: toDollars(newBalanceCents),
    winningLines: cascades.flatMap((step) => step.winningLines),
    freeSpins: state.freeSpins,
    freeSpinUsed: isFreeSpin,
    freeSpinsAwarded: totalFreeSpinsAwarded,
    cascadeSteps: cascades,
    powerups: {
      sheriffCount: totalSheriff,
      scatterCount: totalScatter,
      cascadeCount: cascades.length,
    },
  };
}

module.exports = { play };
