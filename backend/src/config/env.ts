export interface EnvConfig {
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  CORS_ORIGIN: string;
}

export function parseEnv(_source: NodeJS.ProcessEnv = process.env): EnvConfig {
  throw new Error('Not implemented');
}
