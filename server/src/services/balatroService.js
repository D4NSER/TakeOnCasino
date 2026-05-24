const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

async function play(userId, betAmount) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const betCents = toCents(betAmount);
  const balanceCents = toCents(user?.balance);
  if (!user || balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  const symbols = ['♠', '♣', '♥', '♦', 'J', 'Q', 'K', 'A', '🃏'];
  const weights = [15, 15, 15, 15, 10, 8, 6, 5, 2];

  const grid = [];
  for (let i = 0; i < 6; i++) {
    const row = [];
    for (let j = 0; j < 6; j++) {
      let totalWeight = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * totalWeight;
      let symbol = symbols[0];
      for (let k = 0; k < symbols.length; k++) {
        if (r < weights[k]) { symbol = symbols[k]; break; }
        r -= weights[k];
      }
      row.push(symbol);
    }
    grid.push(row);
  }

  const jokers = [];
  if (Math.random() < 0.3) {
    const jokerTypes = [
      { name: 'Multiplying Joker', effect: 'mult', value: 2 },
      { name: 'Bounty Joker', effect: 'flat', value: betAmount * 5 },
      { name: 'Neon Joker', effect: 'wild_bonus', value: 1.5 },
    ];
    jokers.push(jokerTypes[Math.floor(Math.random() * jokerTypes.length)]);
  }

  let visited = Array(6).fill(0).map(() => Array(6).fill(false));
  let totalWinCents = 0;
  let winningClusters = [];
  const dirs = [[0,1],[0,-1],[1,0],[-1,0]];

  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      if (visited[i][j]) continue;
      const symbol = grid[i][j];
      const stack = [[i,j]];
      const cluster = [[i,j]];
      visited[i][j] = true;
      let ptr = 0;
      while (ptr < stack.length) {
        const [cx, cy] = stack[ptr++];
        for (const [dx, dy] of dirs) {
          const nx = cx + dx, ny = cy + dy;
          if (nx>=0 && nx<6 && ny>=0 && ny<6 && !visited[nx][ny]) {
            if (grid[nx][ny] === symbol) {
              visited[nx][ny] = true; cluster.push([nx, ny]); stack.push([nx, ny]);
            }
          }
        }
      }

        // Lower threshold to 3 to increase hit rate
        if (cluster.length >= 3) {
        let baseValue = 0;
        if (['♠','♣','♥','♦'].includes(symbol)) baseValue = 0.3;
        else if (['J','Q','K'].includes(symbol)) baseValue = 0.7;
        else if (symbol === 'A') baseValue = 1.2;
        let clusterWin = toCents(betAmount) * baseValue * cluster.length;
        if (jokers.find(j => j.effect === 'wild_bonus')) clusterWin *= 1.5;
        const clusterWinCents = Math.round(clusterWin);
        totalWinCents += clusterWinCents;
        winningClusters.push({ symbol, count: cluster.length, win: toDollars(clusterWinCents), cells: cluster });
      }
    }
  }

  let jokerCount = 0;
  grid.flat().forEach((s) => { if (s === '🃏') jokerCount++; });
  if (jokerCount > 0) {
    const scatterWinCents = Math.round(toCents(betAmount) * (jokerCount * 3));
    totalWinCents += scatterWinCents;
    winningClusters.push({ symbol: '🃏', count: jokerCount, win: toDollars(scatterWinCents), scatter: true });
  }

  const multJoker = jokers.find(j => j.effect === 'mult');
  if (multJoker) totalWinCents = Math.round(totalWinCents * multJoker.value);
  const flatJoker = jokers.find(j => j.effect === 'flat');
  if (flatJoker) totalWinCents += toCents(flatJoker.value);

  let consolation = false;
  if (totalWinCents === 0) {
    totalWinCents = Math.round(betCents * 0.2);
    consolation = true;
  }

  const newBalanceCents = balanceCents - betCents + totalWinCents;
  await prisma.user.update({ where: { id: userId }, data: { balance: toDollars(newBalanceCents) } });
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });
  if (totalWinCents > 0) await prisma.transaction.create({ data: { userId, amount: toDollars(totalWinCents), type: WIN } });
  await recordGameActivity(userId, 'Balatro Spin', toDollars(betCents), toDollars(totalWinCents));

  return { grid, jokers, winningClusters, totalWin: toDollars(totalWinCents), newBalance: toDollars(newBalanceCents), consolation };
}

module.exports = { play };
