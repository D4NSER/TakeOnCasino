const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.game.upsert({
    where: { name: 'Slots' },
    update: {},
    create: { name: 'Slots', type: 'slots' },
  });
  await prisma.game.upsert({
    where: { name: 'Blackjack' },
    update: {},
    create: { name: 'Blackjack', type: 'blackjack' },
  });
  await prisma.game.upsert({
    where: { name: 'Roulette' },
    update: {},
    create: { name: 'Roulette', type: 'roulette' },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
