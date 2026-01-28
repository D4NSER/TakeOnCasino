const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/stats', authMiddleware, userController.getUserStats);

module.exports = router;
