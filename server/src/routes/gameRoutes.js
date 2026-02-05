const express = require('express');
const { 
    playSlots, startBlackjack, actionBlackjack, playRoulette, getLastWin, 
    playBalatroSpin, startMines, flipMines, cashoutMines, playPlinko,
    startCrash, cashoutCrash, playLimbo, startHiLo, guessHiLo, cashoutHiLo,
    playHighNoonSlots
} = require('../controllers/gameController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();


router.post('/slots', authMiddleware, playSlots);
router.post('/balatro-spin', authMiddleware, playBalatroSpin);
router.post('/blackjack/deal', authMiddleware, startBlackjack);
router.post('/blackjack/action', authMiddleware, actionBlackjack);
router.post('/roulette', authMiddleware, playRoulette);
router.get('/last-win', authMiddleware, getLastWin);

router.post('/mines/start', authMiddleware, startMines);
router.post('/mines/flip', authMiddleware, flipMines);
router.post('/mines/cashout', authMiddleware, cashoutMines);
router.post('/plinko', authMiddleware, playPlinko);

// New games
router.post('/crash/start', authMiddleware, startCrash);
router.post('/crash/cashout', authMiddleware, cashoutCrash);
router.post('/highnoonslots/spin', authMiddleware, playHighNoonSlots);
router.post('/limbo', authMiddleware, playLimbo);
router.post('/hilo/start', authMiddleware, startHiLo);
router.post('/hilo/guess', authMiddleware, guessHiLo);
router.post('/hilo/cashout', authMiddleware, cashoutHiLo);

module.exports = router;
