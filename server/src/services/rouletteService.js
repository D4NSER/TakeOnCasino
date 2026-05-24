const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

async function play(userId, bets) {
  const totalBetCents = toCents(bets.reduce((s, b) => s + Number(b.amount || 0), 0));
  if (totalBetCents <= 0) throw new Error('INVALID_BET');

  const user = await prisma.user.findUnique({ where: { id: userId } });
  const balanceCents = toCents(user?.balance);
  if (!user || balanceCents < totalBetCents) throw new Error('INSUFFICIENT_FUNDS');

  const resultNumber = Math.floor(Math.random() * 37);
  const colors = { 0: 'green' };
  [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36].forEach(n => colors[n] = 'red');
  [2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35].forEach(n => colors[n] = 'black');

  const resultColor = colors[resultNumber];
  const resultParity = resultNumber === 0 ? 'none' : (resultNumber % 2 === 0 ? 'even' : 'odd');
  const resultDozen = resultNumber === 0 ? 'none' : (resultNumber <= 12 ? '1st 12' : (resultNumber <= 24 ? '2nd 12' : '3rd 12'));
  const resultColumn = resultNumber === 0 ? 'none' : (resultNumber % 3 === 1 ? '1st Col' : (resultNumber % 3 === 2 ? '2nd Col' : '3rd Col'));
  const resultHalf = resultNumber === 0 ? 'none' : (resultNumber <= 18 ? '1-18' : '19-36');

  let totalWinCents = 0;

  bets.forEach(bet => {
    const amountCents = toCents(bet.amount);
    let winMultiplier = 0;
    if (bet.type === 'number' && Number(bet.value) === resultNumber) winMultiplier = 35;
    else if (bet.type === 'color' && bet.value === resultColor) winMultiplier = 1;
    else if (bet.type === 'parity' && bet.value === resultParity) winMultiplier = 1;
    else if (bet.type === 'dozen' && bet.value === resultDozen) winMultiplier = 2;
    else if (bet.type === 'column' && bet.value === resultColumn) winMultiplier = 2;
    else if (bet.type === 'half' && bet.value === resultHalf) winMultiplier = 1;

    if (winMultiplier > 0) totalWinCents += amountCents + (amountCents * winMultiplier);
  });

  await prisma.transaction.create({ data: { userId, amount: toDollars(totalBetCents), type: BET } });
  let newBalanceCents = balanceCents - totalBetCents;

  if (totalWinCents > 0) {
    await prisma.transaction.create({ data: { userId, amount: toDollars(totalWinCents), type: WIN } });
    newBalanceCents += totalWinCents;
  }

  await prisma.user.update({ where: { id: userId }, data: { balance: toDollars(newBalanceCents) } });
  await recordGameActivity(userId, 'Roulette', toDollars(totalBetCents), toDollars(totalWinCents));

  return {
    resultNumber,
    resultColor,
    totalWinAmount: toDollars(totalWinCents),
    newBalance: toDollars(newBalanceCents),
    results: { number: resultNumber, color: resultColor, parity: resultParity, dozen: resultDozen, column: resultColumn, half: resultHalf }
  };
}

module.exports = { play };
