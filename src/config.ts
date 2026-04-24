import 'dotenv/config';

function required(name: string): string {
  const v = process.env[name];
  if (!v || v.trim() === '') {
    throw new Error(`Missing required env var: ${name}`);
  }
  return v.trim();
}

function optional(name: string, fallback = ''): string {
  const v = process.env[name];
  return (v ?? fallback).trim();
}

export const config = {
  chatwootUrl: required('CHATWOOT_URL').replace(/\/+$/, ''),
  chatwootToken: required('CHATWOOT_API_TOKEN'),
  chatwootAccountId: Number(required('CHATWOOT_ACCOUNT_ID')),
  port: Number(optional('PORT', '3000')),
  allowedCidrs: optional('ALLOWED_CIDRS')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  sharedSecret: optional('MCP_SHARED_SECRET'),
  logLevel: optional('LOG_LEVEL', 'info') as 'error' | 'warn' | 'info' | 'debug',
} as const;

if (Number.isNaN(config.chatwootAccountId)) {
  throw new Error('CHATWOOT_ACCOUNT_ID must be a number');
}
if (Number.isNaN(config.port)) {
  throw new Error('PORT must be a number');
}
