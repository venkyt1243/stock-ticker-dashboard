import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

function requireEnv(name) {
  const value = (process.env[name] || '').trim();
  if (!value || value.startsWith('your-')) {
    throw new Error(`Missing or placeholder environment variable: ${name}`);
  }
  return value;
}

export function getEnvConfig() {
  const supabaseUrl = requireEnv('SUPABASE_URL').replace(/\/+$/, '');
  if (supabaseUrl.endsWith('/rest/v1')) {
    throw new Error("SUPABASE_URL must be the base Project URL without '/rest/v1'.");
  }

  const supabaseServiceRoleKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY');
  const port = Number.parseInt(process.env.PORT || '5000', 10);

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number.isInteger(port) && port > 0 ? port : 5000,
    clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    supabaseUrl,
    supabaseServiceRoleKey,
  };
}
