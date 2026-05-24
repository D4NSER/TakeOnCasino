class AppError extends Error {
  constructor(code, message, status = 400, details) {
    super(message);
    this.code = code;
    this.status = status;
    if (details) this.details = details;
  }
}

const badRequest = (code, message, details) => new AppError(code, message, 400, details);
const unauthorized = (code, message, details) => new AppError(code, message, 401, details);
const forbidden = (code, message, details) => new AppError(code, message, 403, details);
const notFound = (code, message, details) => new AppError(code, message, 404, details);

const serviceErrorMap = {
  INSUFFICIENT_FUNDS: 'Insufficient funds',
  INVALID_GAME: 'Invalid game state',
  NO_ACTIVE_GAME: 'Invalid game state',
  NO_ACTIVE_DEAL: 'No active deal — please deal first',
  ALREADY_REVEALED: 'Tile already revealed',
  INVALID_BET: 'Invalid bet',
  NO_REVEAL: 'Reveal at least one tile',
};

const normalizeServiceError = (error) => {
  const code = error?.code || error?.message;
  if (!code || !serviceErrorMap[code]) {
    return null;
  }
  return badRequest(code, serviceErrorMap[code]);
};

module.exports = {
  AppError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  normalizeServiceError,
};
