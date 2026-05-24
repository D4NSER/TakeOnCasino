const { AppError } = require('../helpers/errors');

// Simple request validator using zod schemas
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });

  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    const first = issues[0];
    const message = first ? `${first.path}: ${first.message}` : 'Validation failed';
    return next(new AppError('VALIDATION_ERROR', message, 422, issues));
  }

  req.validated = result.data;
  next();
};

module.exports = validate;
