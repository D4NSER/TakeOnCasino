const express = require('express');
const { getBalance, transaction, createDepositIntent, confirmDeposit } = require('../controllers/walletController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/balance', authMiddleware, getBalance);
router.post('/transaction', authMiddleware, transaction);
router.post('/deposit-intent', authMiddleware, createDepositIntent);
router.post('/confirm-deposit', authMiddleware, confirmDeposit);

module.exports = router;
