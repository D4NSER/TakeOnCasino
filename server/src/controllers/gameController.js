const slotsService = require('../services/slotsService');
const blackjackService = require('../services/blackjackService');
const rouletteService = require('../services/rouletteService');
const minesService = require('../services/minesService');
const plinkoService = require('../services/plinkoService');
const crashService = require('../services/crashService');
const limboService = require('../services/limboService');
const hiloService = require('../services/hiloService');
const balatroService = require('../services/balatroService');
const highNoonService = require('../services/highNoonService');
const videoPokerService = require('../services/videoPokerService');
const wheelService = require('../services/wheelService');
const towerService = require('../services/towerService');
const kenoService = require('../services/kenoService');
const diceService = require('../services/diceService');
const { prisma } = require('../utils/prisma');
const { normalizeServiceError } = require('../helpers/errors');

const getLastWin = async (req, res, next) => {
  try {
    const lastWin = await prisma.transaction.findFirst({ where: { userId: req.userId, type: 'WIN' }, orderBy: { createdAt: 'desc' } });
    res.json({ amount: lastWin?.amount || 0 });
  } catch (error) {
    next(error);
  }
};

const wrap = (fn) => async (req, res, next) => {
  try { await fn(req, res); } catch (err) {
    const normalized = normalizeServiceError(err);
    if (normalized) return next(normalized);
    next(err);
  }
};

module.exports = {
  playSlots: wrap(async (req, res) => {
    const { betAmount } = req.body;
    const result = await slotsService.playSlots(req.userId, betAmount);
    res.json(result);
  }),

  startBlackjack: wrap(async (req, res) => {
    const { betAmount } = req.body;
    const result = await blackjackService.deal(req.userId, betAmount);
    res.json(result);
  }),

  actionBlackjack: wrap(async (req, res) => {
    const { gameId, action } = req.body;
    const result = await blackjackService.act(req.userId, gameId, action);
    res.json(result);
  }),

  playRoulette: wrap(async (req, res) => {
    const { bets } = req.body;
    const result = await rouletteService.play(req.userId, bets);
    res.json(result);
  }),

  startMines: wrap(async (req, res) => {
    const { betAmount, bombCount } = req.body;
    const result = await minesService.start(req.userId, betAmount, bombCount);
    res.json(result);
  }),
  flipMines: wrap(async (req, res) => {
    const { gameId, tileIndex } = req.body;
    const result = await minesService.flip(req.userId, gameId, tileIndex);
    res.json(result);
  }),
  cashoutMines: wrap(async (req, res) => {
    const { gameId } = req.body;
    const result = await minesService.cashout(req.userId, gameId);
    res.json(result);
  }),

  playPlinko: wrap(async (req, res) => {
    const { betAmount, rows, risk, ballCount } = req.body;
    const result = await plinkoService.play(req.userId, betAmount, rows, risk, ballCount);
    res.json(result);
  }),

  startCrash: wrap(async (req, res) => {
    const { betAmount } = req.body;
    const result = await crashService.start(req.userId, betAmount);
    res.json({ success: true, ...result });
  }),
  cashoutCrash: wrap(async (req, res) => {
    const { multiplier } = req.body;
    const result = await crashService.cashout(req.userId, multiplier);
    res.json(result);
  }),

  playLimbo: wrap(async (req, res) => {
    const { betAmount, targetMultiplier } = req.body;
    const result = await limboService.play(req.userId, betAmount, targetMultiplier);
    res.json(result);
  }),

  startHiLo: wrap(async (req, res) => {
    const { betAmount } = req.body;
    const result = await hiloService.start(req.userId, betAmount);
    res.json(result);
  }),
  guessHiLo: wrap(async (req, res) => {
    const { guess } = req.body;
    const result = await hiloService.guess(req.userId, guess);
    res.json(result);
  }),
  cashoutHiLo: wrap(async (req, res) => {
    const result = await hiloService.cashout(req.userId);
    res.json(result);
  }),

  playBalatroSpin: wrap(async (req, res) => {
    const { betAmount } = req.body;
    const result = await balatroService.play(req.userId, betAmount);
    res.json(result);
  }),

  playHighNoonSlots: wrap(async (req, res) => {
    const { betAmount } = req.body;
    const result = await highNoonService.play(req.userId, betAmount);
    res.json(result);
  }),

  dealVideoPoker: wrap(async (req, res) => {
    const { betAmount } = req.body;
    const result = await videoPokerService.deal(req.userId, betAmount);
    res.json(result);
  }),

  drawVideoPoker: wrap(async (req, res) => {
    const { holdIndices } = req.body;
    const result = await videoPokerService.draw(req.userId, holdIndices);
    res.json(result);
  }),

  spinWheel: wrap(async (req, res) => {
    const { betAmount } = req.body;
    const result = await wheelService.spin(req.userId, betAmount);
    res.json(result);
  }),

  startTower: wrap(async (req, res) => {
    const { betAmount, difficulty } = req.body;
    const result = await towerService.start(req.userId, betAmount, difficulty);
    res.json(result);
  }),
  climbTower: wrap(async (req, res) => {
    const { tileIndex } = req.body;
    const result = await towerService.climb(req.userId, tileIndex);
    res.json(result);
  }),
  cashoutTower: wrap(async (req, res) => {
    const result = await towerService.cashout(req.userId);
    res.json(result);
  }),

  playKeno: wrap(async (req, res) => {
    const { betAmount, picks } = req.body;
    const result = await kenoService.play(req.userId, betAmount, picks);
    res.json(result);
  }),

  playDice: wrap(async (req, res) => {
    const { betAmount, betType } = req.body;
    const result = await diceService.play(req.userId, betAmount, betType);
    res.json(result);
  }),

  getLastWin,
};
