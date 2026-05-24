const pino = require('pino');
const pinoHttp = require('pino-http');
const config = require('./config');
const isTest = config.NODE_ENV === 'test';

// Use pretty transport only if available; fallback to default JSON logger
let transport;
if (!config.isProd && !isTest) {
  try {
    // Lazy require to avoid crash when pino-pretty is not installed
    require.resolve('pino-pretty');
    transport = { target: 'pino-pretty', options: { colorize: true } };
  } catch (err) {
    transport = undefined;
  }
}

const logger = pino({ level: isTest ? 'silent' : config.LOG_LEVEL, transport });

const httpLogger = pinoHttp({ logger, customProps: () => ({ service: 'casino-server' }) });

module.exports = { logger, httpLogger };
