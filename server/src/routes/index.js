const express = require('express');
const authRoutes = require('./authRoutes');
const walletRoutes = require('./walletRoutes');
const gameRoutes = require('./gameRoutes');
const userRoutes = require('./userRoutes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/wallet', walletRoutes);
router.use('/games', gameRoutes);
router.use('/user', userRoutes);

module.exports = router;
