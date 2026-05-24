const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { prisma } = require('../utils/prisma');
const config = require('../config');
const { badRequest, notFound } = require('../helpers/errors');

const signToken = (user) => jwt.sign({ userId: user.id }, config.JWT_SECRET, { expiresIn: '1d' });

const register = async (req, res, next) => {
  const { username, password } = req.body;
  try {
    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) throw badRequest('USER_EXISTS', 'Username already exists');

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { username, password: hashedPassword, balance: 0 } });
    const token = signToken(user);
    res.json({ token, user: { id: user.id, username: user.username, balance: user.balance } });
  } catch (error) {
    error.code = error.code || 'AUTH_REGISTER_FAILED';
    next(error);
  }
};

const login = async (req, res, next) => {
  const { username, password } = req.body;
  try {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) throw badRequest('INVALID_CREDENTIALS', 'Invalid credentials');

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw badRequest('INVALID_CREDENTIALS', 'Invalid credentials');

    const token = signToken(user);
    res.json({ token, user: { id: user.id, username: user.username, balance: user.balance } });
  } catch (error) {
    error.code = error.code || 'AUTH_LOGIN_FAILED';
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) throw notFound('USER_NOT_FOUND', 'User not found');
    res.json({ user: { id: user.id, username: user.username, balance: user.balance } });
  } catch (error) {
    error.code = error.code || 'AUTH_ME_FAILED';
    next(error);
  }
};

module.exports = { register, login, getMe };
