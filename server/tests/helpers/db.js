const { prisma } = require('../../src/utils/prisma');

const resetDb = async () => {
  // Delete child records first to satisfy SQLite foreign keys.
  await prisma.gameSession.deleteMany({});
  await prisma.blackjackGame.deleteMany({});
  await prisma.minesGame.deleteMany({});
  await prisma.transaction.deleteMany({});
  await prisma.user.deleteMany({});
};

module.exports = { resetDb };
