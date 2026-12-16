import { getEnvConfig } from './config/env.js';
import app from './app.js';

const { port, nodeEnv } = getEnvConfig();

app.listen(port, () => {
  console.log(`TickerView API listening on http://localhost:${port} (${nodeEnv})`);
});
