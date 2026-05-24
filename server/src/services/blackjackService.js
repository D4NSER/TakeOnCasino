const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

const createDeck = () => {
  const suits = ['H', 'D', 'C', 'S'];
  const values = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const deck = [];
  suits.forEach((s) => values.forEach((v) => deck.push({ suit: s, value: v })));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

const score = (hand) => {
  let total = 0;
  let aces = 0;
  hand.forEach((c) => {
    if (['J', 'Q', 'K'].includes(c.value)) total += 10;
    else if (c.value === 'A') { total += 11; aces += 1; }
    else total += Number(c.value);
  });
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
};

async function deal(userId, betAmount) {
  const betCents = toCents(betAmount);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const balanceCents = toCents(user?.balance);
  if (!user || balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  await prisma.user.update({ where: { id: user.id }, data: { balance: toDollars(balanceCents - betCents) } });
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const deck = createDeck();
  const playerHand = [deck.pop(), deck.pop()];
  const dealerHand = [deck.pop(), deck.pop()];

  let status = 'ACTIVE';
  let payoutCents = 0;
  const playerScore = score(playerHand);
  const dealerScore = score(dealerHand);
  if (playerScore === 21) {
    if (dealerScore === 21) { status = 'PUSH'; payoutCents = betCents; }
    else { status = 'PLAYER_WIN'; payoutCents = betCents + Math.floor(betCents * 1.5); }
  }

  const game = await prisma.blackjackGame.create({
    data: {
      userId,
      betAmount: toDollars(betCents),
      playerHand: JSON.stringify(playerHand),
      dealerHand: JSON.stringify(dealerHand),
      deck: JSON.stringify(deck),
      status,
    },
  });

  if (payoutCents > 0) {
    const updated = await prisma.user.update({ where: { id: userId }, data: { balance: { increment: toDollars(payoutCents) } } });
    await prisma.transaction.create({ data: { userId, amount: toDollars(payoutCents), type: WIN } });
    await recordGameActivity(userId, 'Blackjack', betAmount, toDollars(payoutCents));
    return { gameId: game.id, playerHand, dealerHand, status, winAmount: toDollars(payoutCents), newBalance: updated.balance };
  }

  return { gameId: game.id, playerHand, dealerHand: [dealerHand[0], { value: '?', suit: '?' }], status, newBalance: toDollars(balanceCents - betCents) };
}

async function act(userId, gameId, action) {
  const game = await prisma.blackjackGame.findUnique({ where: { id: gameId } });
  if (!game || game.userId !== userId || game.status !== 'ACTIVE') throw new Error('INVALID_GAME');

  let playerHand = JSON.parse(game.playerHand);
  let dealerHand = JSON.parse(game.dealerHand);
  let deck = JSON.parse(game.deck);
  let status = 'ACTIVE';
  let winCents = 0;
  let betCents = toCents(game.betAmount);

  if (action === 'hit') {
    playerHand.push(deck.pop());
    if (score(playerHand) > 21) status = 'DEALER_WIN';
  } else if (action === 'stand') {
    while (score(dealerHand) < 17) dealerHand.push(deck.pop());
    const p = score(playerHand), d = score(dealerHand);
    if (d > 21 || p > d) { status = 'PLAYER_WIN'; winCents = betCents * 2; }
    else if (p === d) { status = 'PUSH'; winCents = betCents; }
    else status = 'DEALER_WIN';
  } else if (action === 'double') {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (toCents(user.balance) < betCents) throw new Error('INSUFFICIENT_FUNDS');
    await prisma.user.update({ where: { id: userId }, data: { balance: { decrement: game.betAmount } } });
    await prisma.transaction.create({ data: { userId, amount: game.betAmount, type: BET } });
    betCents *= 2;

    playerHand.push(deck.pop());
    if (score(playerHand) > 21) { status = 'DEALER_WIN'; }
    else {
      while (score(dealerHand) < 17) dealerHand.push(deck.pop());
      const d = score(dealerHand), p = score(playerHand);
      if (d > 21 || p > d) { status = 'PLAYER_WIN'; winCents = betCents * 2; }
      else if (p === d) { status = 'PUSH'; winCents = betCents; }
      else status = 'DEALER_WIN';
    }
  }

  await prisma.blackjackGame.update({
    where: { id: game.id },
    data: { playerHand: JSON.stringify(playerHand), dealerHand: JSON.stringify(dealerHand), deck: JSON.stringify(deck), status, betAmount: toDollars(betCents) },
  });

  let newBalance;
  if (status !== 'ACTIVE') {
    if (winCents > 0) {
      const updated = await prisma.user.update({ where: { id: userId }, data: { balance: { increment: toDollars(winCents) } } });
      newBalance = updated.balance;
      await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
    } else {
      const u = await prisma.user.findUnique({ where: { id: userId } });
      newBalance = u.balance;
    }
    await recordGameActivity(userId, 'Blackjack', toDollars(betCents), toDollars(winCents));
  } else {
    const u = await prisma.user.findUnique({ where: { id: userId } });
    newBalance = u.balance;
  }

  return {
    gameId,
    playerHand,
    dealerHand: status === 'ACTIVE' ? [dealerHand[0], { value: '?', suit: '?' }] : dealerHand,
    status,
    winAmount: toDollars(winCents),
    newBalance,
  };
}

module.exports = { deal, act };
