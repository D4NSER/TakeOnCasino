const { prisma } = require('../utils/prisma');

const recordGameActivity = async (userId, gameName, betAmount, winAmount) => {
  try {
    let game = await prisma.game.findUnique({ where: { name: gameName } });
    if (!game) {
      game = await prisma.game.create({ data: { name: gameName, type: 'CASINO' } });
    }

    await prisma.gameSession.create({
      data: {
        userId,
        gameId: game.id,
        totalBet: betAmount,
        totalWin: winAmount,
        endTime: new Date(),
      },
    });
  } catch (err) {
    // Avoid throwing to keep games responsive; log instead
    // eslint-disable-next-line no-console
    console.error('Error recording game activity:', err);
  }
};

module.exports = { recordGameActivity };
