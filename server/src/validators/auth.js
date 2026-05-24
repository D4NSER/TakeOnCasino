const { z } = require('zod');

const registerSchema = z.object({
  body: z.object({
    username: z.string().min(3).max(32),
    password: z.string().min(6).max(128),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const loginSchema = registerSchema;

module.exports = { registerSchema, loginSchema };
