const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const routes = require('./routes');
const { httpLogger } = require('./logger');
const errorMiddleware = require('./middleware/errorMiddleware');

const app = express();

app.use(helmet());
app.use(cors({ origin: config.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(httpLogger);

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/auth', authLimiter);
app.use('/api/wallet', authLimiter);

app.use('/api', routes);

// Simple client log passthrough
app.post('/api/log', (req, res) => {
  const { event, details, timestamp } = req.body || {};
  if (config.NODE_ENV !== 'test') {
    console.log(`[CLIENT] [${timestamp || new Date().toISOString()}] [${event}] ${JSON.stringify(details)}`);
  }
  res.sendStatus(200);
});

app.use(errorMiddleware);

module.exports = app;
