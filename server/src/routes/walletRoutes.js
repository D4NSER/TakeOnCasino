const express = require('express');
const { getBalance, transaction, createDepositIntent, confirmDeposit } = require('../controllers/walletController');
const authMiddleware = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { depositIntentSchema, confirmDepositSchema, transactionSchema } = require('../validators/wallet');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

router.get('/balance', authMiddleware, asyncHandler(getBalance));
router.post('/transaction', authMiddleware, validate(transactionSchema), asyncHandler(transaction));
router.post('/deposit-intent', authMiddleware, validate(depositIntentSchema), asyncHandler(createDepositIntent));
router.post('/confirm-deposit', authMiddleware, validate(confirmDepositSchema), asyncHandler(confirmDeposit));

module.exports = router;
