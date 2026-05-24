const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

const games = new Map();

async function start(userId, betAmount) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const betCents = toCents(betAmount);
  const balanceCents = toCents(user?.balance);
  if (!user || balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  await prisma.user.update({ where: { id: userId }, data: { balance: toDollars(balanceCents - betCents) } });
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const firstCard = Math.floor(Math.random() * 13) + 1;
  games.set(userId, { betAmount, currentCard: firstCard, multiplier: 1.0, history: [firstCard] });

  const updatedUser = await prisma.user.findUnique({ where: { id: userId } });
  return { currentCard: firstCard, multiplier: 1.0, potentialWin: betAmount, newBalance: updatedUser.balance };
}

async function guess(userId, guessDir) {
  const game = games.get(userId);
  if (!game) throw new Error('NO_ACTIVE_GAME');

  const currentCard = game.currentCard;
  const nextCard = Math.floor(Math.random() * 13) + 1;

  let correct = false;
  if (guessDir === 'higher' && nextCard > currentCard) correct = true;
  if (guessDir === 'lower' && nextCard < currentCard) correct = true;
  if (nextCard === currentCard) correct = true;

  if (correct) {
    let probability;
    if (guessDir === 'higher') probability = (13 - currentCard) / 13;
    else probability = (currentCard - 1) / 13;
    probability = Math.max(0.1, probability);
    const addedMultiplier = 0.99 / probability;
    game.multiplier = Number((game.multiplier * addedMultiplier).toFixed(2));
    game.currentCard = nextCard;
    game.history.push(nextCard);

    const potentialWinCents = Math.round(toCents(game.betAmount) * game.multiplier);
    return { correct: true, previousCard: currentCard, currentCard: nextCard, multiplier: game.multiplier, potentialWin: toDollars(potentialWinCents), history: game.history };
  }

  games.delete(userId);
  await recordGameActivity(userId, 'Hi-Lo', game.betAmount, 0);
  return { correct: false, previousCard: currentCard, drawnCard: nextCard, multiplier: 0, potentialWin: 0, bust: true };
}

async function cashout(userId) {
  const game = games.get(userId);
  if (!game) throw new Error('NO_ACTIVE_GAME');

  const winCents = Math.round(toCents(game.betAmount) * game.multiplier);
  const user = await prisma.user.update({ where: { id: userId }, data: { balance: { increment: toDollars(winCents) } } });
  await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
  await recordGameActivity(userId, 'Hi-Lo', game.betAmount, toDollars(winCents));
  games.delete(userId);

  return { win: toDollars(winCents), multiplier: game.multiplier, newBalance: user.balance };
}

module.exports = { start, guess, cashout };
