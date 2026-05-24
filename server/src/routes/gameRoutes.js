const express = require('express');
const {
    playSlots, startBlackjack, actionBlackjack, playRoulette, getLastWin,
    playBalatroSpin, startMines, flipMines, cashoutMines, playPlinko,
    startCrash, cashoutCrash, playLimbo, startHiLo, guessHiLo, cashoutHiLo,
    playHighNoonSlots, dealVideoPoker, drawVideoPoker,
    spinWheel, startTower, climbTower, cashoutTower, playKeno, playDice,
} = require('../controllers/gameController');
const authMiddleware = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const schemas = require('../validators/games');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

router.post('/slots', authMiddleware, validate(schemas.slots), asyncHandler(playSlots));
router.post('/balatro-spin', authMiddleware, validate(schemas.balatro), asyncHandler(playBalatroSpin));
router.post('/blackjack/deal', authMiddleware, validate(schemas.blackjackDeal), asyncHandler(startBlackjack));
router.post('/blackjack/action', authMiddleware, validate(schemas.blackjackAction), asyncHandler(actionBlackjack));
router.post('/roulette', authMiddleware, validate(schemas.roulette), asyncHandler(playRoulette));
router.get('/last-win', authMiddleware, asyncHandler(getLastWin));

router.post('/mines/start', authMiddleware, validate(schemas.minesStart), asyncHandler(startMines));
router.post('/mines/flip', authMiddleware, validate(schemas.minesFlip), asyncHandler(flipMines));
router.post('/mines/cashout', authMiddleware, validate(schemas.minesCashout), asyncHandler(cashoutMines));
router.post('/plinko', authMiddleware, validate(schemas.plinko), asyncHandler(playPlinko));

router.post('/crash/start', authMiddleware, validate(schemas.crashStart), asyncHandler(startCrash));
router.post('/crash/cashout', authMiddleware, validate(schemas.crashCashout), asyncHandler(cashoutCrash));
router.post('/highnoonslots/spin', authMiddleware, validate(schemas.highNoon), asyncHandler(playHighNoonSlots));
router.post('/video-poker/deal', authMiddleware, validate(schemas.videoPokerDeal), asyncHandler(dealVideoPoker));
router.post('/video-poker/draw', authMiddleware, validate(schemas.videoPokerDraw), asyncHandler(drawVideoPoker));
router.post('/limbo', authMiddleware, validate(schemas.limbo), asyncHandler(playLimbo));
router.post('/hilo/start', authMiddleware, validate(schemas.hiloStart), asyncHandler(startHiLo));
router.post('/hilo/guess', authMiddleware, validate(schemas.hiloGuess), asyncHandler(guessHiLo));
router.post('/hilo/cashout', authMiddleware, validate(schemas.hiloCashout), asyncHandler(cashoutHiLo));

router.post('/wheel', authMiddleware, validate(schemas.wheel), asyncHandler(spinWheel));
router.post('/tower/start', authMiddleware, validate(schemas.towerStart), asyncHandler(startTower));
router.post('/tower/climb', authMiddleware, validate(schemas.towerClimb), asyncHandler(climbTower));
router.post('/tower/cashout', authMiddleware, validate(schemas.towerCashout), asyncHandler(cashoutTower));
router.post('/keno', authMiddleware, validate(schemas.keno), asyncHandler(playKeno));
router.post('/dice', authMiddleware, validate(schemas.dice), asyncHandler(playDice));

module.exports = router;
