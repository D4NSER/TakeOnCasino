const { prisma } = require('../utils/prisma');
const { recordGameActivity } = require('../helpers/gameSession');
const { toCents, toDollars } = require('../helpers/balance');
const { BET, WIN } = require('../constants/transactionTypes');

const SUITS = ['♠', '♣', '♥', '♦'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VALUE = { '2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9,'10':10,'J':11,'Q':12,'K':13,'A':14 };

const PAY_TABLE = {
  'Royal Flush':    800,
  'Straight Flush':  50,
  'Four of a Kind':  25,
  'Full House':       9,
  'Flush':            6,
  'Straight':         4,
  'Three of a Kind':  3,
  'Two Pair':         2,
  'Jacks or Better':  1,
};

const pendingDeals = new Map();

function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function evaluateHand(cards) {
  const values = cards.map(c => RANK_VALUE[c.rank]);
  const suits = cards.map(c => c.suit);

  const counts = {};
  values.forEach(v => { counts[v] = (counts[v] || 0) + 1; });
  const sortedCounts = Object.values(counts).sort((a, b) => b - a);

  const isFlush = suits.every(s => s === suits[0]);
  const uniqueValues = [...new Set(values)].sort((a, b) => a - b);

  let isStraight = false;
  if (uniqueValues.length === 5) {
    isStraight = uniqueValues[4] - uniqueValues[0] === 4;
    // Ace-low straight: A-2-3-4-5
    if (!isStraight && uniqueValues.includes(14)) {
      const lowAce = uniqueValues.filter(v => v !== 14).concat([1]).sort((a, b) => a - b);
      isStraight = lowAce[4] - lowAce[0] === 4;
    }
  }

  if (isStraight && isFlush) {
    if (uniqueValues.includes(14) && uniqueValues.includes(10)) return 'Royal Flush';
    return 'Straight Flush';
  }
  if (sortedCounts[0] === 4) return 'Four of a Kind';
  if (sortedCounts[0] === 3 && sortedCounts[1] === 2) return 'Full House';
  if (isFlush) return 'Flush';
  if (isStraight) return 'Straight';
  if (sortedCounts[0] === 3) return 'Three of a Kind';
  if (sortedCounts[0] === 2 && sortedCounts[1] === 2) return 'Two Pair';
  if (sortedCounts[0] === 2) {
    const pairValue = Number(Object.keys(counts).find(v => counts[v] === 2));
    if (pairValue >= 11) return 'Jacks or Better';
    return 'High Card';
  }
  return 'High Card';
}

async function deal(userId, betAmount) {
  const betCents = toCents(betAmount);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('USER_NOT_FOUND');

  const balanceCents = toCents(user.balance);
  if (balanceCents < betCents) throw new Error('INSUFFICIENT_FUNDS');

  await prisma.user.update({ where: { id: userId }, data: { balance: toDollars(balanceCents - betCents) } });
  await prisma.transaction.create({ data: { userId, amount: toDollars(betCents), type: BET } });

  const deck = createDeck();
  const hand = deck.slice(0, 5);
  const remaining = deck.slice(5);

  pendingDeals.set(userId, { hand, remaining, betCents });

  return {
    hand,
    newBalance: toDollars(balanceCents - betCents),
  };
}

async function draw(userId, holdIndices) {
  const state = pendingDeals.get(userId);
  if (!state) throw new Error('NO_ACTIVE_DEAL');

  const { hand, remaining, betCents } = state;
  let deckIdx = 0;
  const finalHand = hand.map((card, i) => {
    if (holdIndices.includes(i)) return card;
    return remaining[deckIdx++];
  });

  const handName = evaluateHand(finalHand);
  const multiplier = PAY_TABLE[handName] || 0;
  const winCents = Math.round(betCents * multiplier);

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { balance: { increment: toDollars(winCents) } },
  });
  // Only clear pending state after DB succeeds — if DB throws, user can retry draw
  pendingDeals.delete(userId);
  const newBalanceCents = toCents(updatedUser.balance);
  if (winCents > 0) {
    await prisma.transaction.create({ data: { userId, amount: toDollars(winCents), type: WIN } });
  }

  await recordGameActivity(userId, 'Video Poker', toDollars(betCents), toDollars(winCents));

  return {
    hand: finalHand,
    handName,
    multiplier,
    win: toDollars(winCents),
    newBalance: updatedUser.balance,
  };
}

module.exports = { deal, draw };
