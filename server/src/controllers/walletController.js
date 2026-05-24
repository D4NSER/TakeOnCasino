const config = require('../config');
const { stripeClient } = require('../config/stripe');
const { prisma } = require('../utils/prisma');
const { toCents, toDollars } = require('../helpers/balance');
const { DEPOSIT, WITHDRAW, STRIPE_DEPOSIT } = require('../constants/transactionTypes');
const { badRequest, forbidden, notFound } = require('../helpers/errors');

const MIN_STRIPE_DEPOSIT_CENTS = 50;

const getIdempotencyKey = (req, amountCents) => {
  const bodyKey = typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey.trim() : '';
  const headerKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].trim() : '';
  return bodyKey || headerKey || `deposit-${req.userId}-${amountCents}-${Date.now()}`;
};

const getBalance = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) throw notFound('USER_NOT_FOUND', 'User not found');
    res.json({ balance: user.balance });
  } catch (error) {
    next(error);
  }
};

const createDepositIntent = async (req, res, next) => {
  const { amount } = req.body;
  try {
    const amountCents = toCents(amount);
    if (amountCents < MIN_STRIPE_DEPOSIT_CENTS) {
      throw badRequest('INVALID_AMOUNT', 'Deposit amount must be at least $0.50');
    }

    const intent = await stripeClient.paymentIntents.create(
      {
        amount: amountCents,
        currency: 'usd',
        metadata: { userId: String(req.userId) },
      },
      { idempotencyKey: getIdempotencyKey(req, amountCents) }
    );
    res.json({ clientSecret: intent.client_secret, intentId: intent.id });
  } catch (error) {
    next(error);
  }
};

const confirmDeposit = async (req, res, next) => {
  const { paymentIntentId } = req.body;
  try {
    const intent = await stripeClient.paymentIntents.retrieve(paymentIntentId);
    if (intent.status !== 'succeeded') {
      throw badRequest('PAYMENT_NOT_SUCCEEDED', 'Payment not successful yet');
    }
    if (intent.metadata?.userId && Number(intent.metadata.userId) !== req.userId) {
      throw forbidden('PAYMENT_USER_MISMATCH', 'Payment does not belong to this user');
    }

    const amountCents = intent.amount_received || intent.amount;
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw badRequest('INVALID_AMOUNT', 'Invalid payment amount');
    }
    const amount = toDollars(amountCents);

    // Idempotency: skip if we already recorded this intent
    const existingTx = await prisma.transaction.findUnique({ where: { paymentIntentId } });
    if (existingTx) {
      if (existingTx.userId !== req.userId) {
        throw forbidden('PAYMENT_USER_MISMATCH', 'Payment already linked to another user');
      }
      const user = await prisma.user.findUnique({ where: { id: req.userId } });
      if (!user) throw notFound('USER_NOT_FOUND', 'User not found');
      return res.json({ success: true, newBalance: user.balance });
    }

    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) throw notFound('USER_NOT_FOUND', 'User not found');
    const newBalanceCents = toCents(user.balance) + amountCents;

    const [updatedUser] = await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { balance: toDollars(newBalanceCents) } }),
      prisma.transaction.create({
        data: {
          userId: user.id,
          amount,
          type: STRIPE_DEPOSIT,
          paymentIntentId
        }
      })
    ]);

    res.json({ success: true, newBalance: updatedUser.balance });
  } catch (error) {
    next(error);
  }
};

const transaction = async (req, res, next) => {
  const { amount, type } = req.body;
  const amountCents = toCents(amount);

  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) throw notFound('USER_NOT_FOUND', 'User not found');

    let newBalanceCents = toCents(user.balance);

    if (type === DEPOSIT) {
      newBalanceCents += amountCents;
    } else if (type === WITHDRAW) {
      if (newBalanceCents < amountCents) throw badRequest('INSUFFICIENT_FUNDS', 'Insufficient funds');
      newBalanceCents -= amountCents;
    } else {
      throw badRequest('INVALID_TYPE', 'Invalid transaction type');
    }

    await prisma.$transaction([
      prisma.user.update({ where: { id: req.userId }, data: { balance: toDollars(newBalanceCents) } }),
      prisma.transaction.create({ data: { userId: req.userId, amount, type } })
    ]);

    res.json({ balance: toDollars(newBalanceCents) });
  } catch (error) {
    next(error);
  }
};

module.exports = { getBalance, createDepositIntent, confirmDeposit, transaction };
