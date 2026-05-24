const { z } = require('zod');

const money = z.number().positive();

module.exports = {
  slots: z.object({ body: z.object({ betAmount: money }) }),
  blackjackDeal: z.object({ body: z.object({ betAmount: money }) }),
  blackjackAction: z.object({ body: z.object({ gameId: z.number().int(), action: z.enum(['hit','stand','double']) }) }),
  roulette: z.object({ body: z.object({ bets: z.array(z.object({ type: z.string(), value: z.any(), amount: money })) }) }),
  minesStart: z.object({ body: z.object({ betAmount: money, bombCount: z.number().int().min(1).max(24) }) }),
  minesFlip: z.object({ body: z.object({ gameId: z.number().int(), tileIndex: z.number().int().min(0).max(24) }) }),
  minesCashout: z.object({ body: z.object({ gameId: z.number().int() }) }),
  plinko: z.object({ body: z.object({ betAmount: money, rows: z.number().optional(), risk: z.string().optional(), ballCount: z.number().optional() }) }),
  crashStart: z.object({ body: z.object({ betAmount: money }) }),
  crashCashout: z.object({ body: z.object({ multiplier: z.number().positive() }) }),
  limbo: z.object({ body: z.object({ betAmount: money, targetMultiplier: z.number().min(1.01) }) }),
  hiloStart: z.object({ body: z.object({ betAmount: money }) }),
  hiloGuess: z.object({ body: z.object({ guess: z.enum(['higher','lower']) }) }),
  hiloCashout: z.object({ body: z.object({}) }),
  balatro: z.object({ body: z.object({ betAmount: money }) }),
  highNoon: z.object({ body: z.object({ betAmount: money }) }),
  videoPokerDeal: z.object({ body: z.object({ betAmount: money }) }),
  videoPokerDraw: z.object({ body: z.object({ holdIndices: z.array(z.number().int().min(0).max(4)) }) }),
  wheel: z.object({ body: z.object({ betAmount: money }) }),
  towerStart: z.object({ body: z.object({ betAmount: money, difficulty: z.enum(['easy','medium','hard']).optional() }) }),
  towerClimb: z.object({ body: z.object({ tileIndex: z.number().int().min(0).max(3) }) }),
  towerCashout: z.object({ body: z.object({}) }),
  keno: z.object({ body: z.object({ betAmount: money, picks: z.array(z.number().int().min(1).max(80)).min(1).max(10) }) }),
  dice: z.object({ body: z.object({ betAmount: money, betType: z.enum(['high','low','seven','double']) }) }),
};
