const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

module.exports = async () => {
  const root = path.resolve(__dirname, '..');
  const testDbPath = path.join(root, 'test.db');
  const testDbWal = `${testDbPath}-wal`;
  const testDbShm = `${testDbPath}-shm`;

  [testDbPath, testDbWal, testDbShm].forEach((filePath) => {
    if (fs.existsSync(filePath)) {
      fs.rmSync(filePath, { force: true });
    }
  });

  execSync('npx prisma db push --skip-generate', {
    cwd: root,
    stdio: 'ignore',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: 'file:./test.db',
      JWT_SECRET: process.env.JWT_SECRET || 'test-jwt-secret',
      STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || 'sk_test_dummy',
      STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY || 'pk_test_dummy',
    },
  });
};
