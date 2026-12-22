const express = require('express');
const cors = require('cors');
const labRoutes = require('./routes/labRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  const corsOriginEnv = process.env.CORS_ORIGIN;
  const corsOptions =
    !corsOriginEnv || corsOriginEnv.trim() === '*'
      ? { origin: '*' }
      : {
          origin: corsOriginEnv
            .split(',')
            .map((origin) => origin.trim())
            .filter(Boolean),
        };

  app.use(cors(corsOptions));
  app.use(express.json({ limit: '1mb' }));

  // Uptime monitoring health check
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Lab tracker REST API
  app.use('/api', labRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
