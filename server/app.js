import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getEnvConfig } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiRoutes from './routes/apiRoutes.js';

export function createApp() {
  const app = express();
  const { clientOrigin } = getEnvConfig();

  const allowedOrigins = clientOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    })
  );
  app.use(express.json());

  app.use('/api', apiRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
