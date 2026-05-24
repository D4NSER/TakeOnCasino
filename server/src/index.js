const { logger } = require('./logger');
const config = require('./config');
const app = require('./app');
const { enableShutdownHooks } = require('./utils/prisma');

const server = app.listen(config.PORT, () => {
  logger.info(`Server running on port ${config.PORT}`);
});

enableShutdownHooks(app);

module.exports = server;
