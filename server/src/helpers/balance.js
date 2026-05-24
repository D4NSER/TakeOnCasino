const toCents = (dollars) => Math.round(Number(dollars || 0) * 100);
const toDollars = (cents) => Number((Number(cents || 0) / 100).toFixed(2));

const add = (...values) => values.reduce((sum, v) => sum + toCents(v), 0);

module.exports = { toCents, toDollars, add };
