const { z } = require('zod');

const amountSchema = z.number().positive().finite();

const depositIntentSchema = z.object({
  body: z.object({
    amount: amountSchema,
    idempotencyKey: z.string().min(8).max(120).optional(),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const confirmDepositSchema = z.object({
  body: z.object({ paymentIntentId: z.string().min(1) }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const transactionSchema = z.object({
  body: z.object({
    amount: amountSchema,
    type: z.enum(['DEPOSIT', 'WITHDRAW']),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

module.exports = { depositIntentSchema, confirmDepositSchema, transactionSchema };
