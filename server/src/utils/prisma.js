const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const enableShutdownHooks = (app) => {
  const shutdown = async () => {
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('beforeExit', shutdown);
};

module.exports = { prisma, enableShutdownHooks };
