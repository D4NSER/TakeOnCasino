const { logger } = require('../logger');

// Unified error response: { error: { code, message, details? } }
const errorMiddleware = (err, req, res, next) => {
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || 'Unexpected error';
  const details = err.details;

  if (status >= 500) {
    logger.error({ err, path: req.path, code }, message);
  } else {
    logger.warn({ err, path: req.path, code }, message);
  }

  const errorPayload = { code, message };
  if (typeof details !== 'undefined') {
    errorPayload.details = details;
  }

  res.status(status).json({ error: errorPayload });
};

module.exports = errorMiddleware;
