import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';
import { config } from '../config.js';
import { log } from '../logger.js';

export class ChatwootError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly data?: unknown,
  ) {
    super(message);
    this.name = 'ChatwootError';
  }
}

function buildClient(): AxiosInstance {
  const instance = axios.create({
    baseURL: `${config.chatwootUrl}/api/v1/accounts/${config.chatwootAccountId}`,
    headers: {
      api_access_token: config.chatwootToken,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    timeout: 30_000,
    // Let callers handle non-2xx — we translate to ChatwootError.
    validateStatus: () => true,
  });

  instance.interceptors.request.use((req) => {
    log.debug('chatwoot:request', {
      method: req.method,
      url: req.url,
      params: req.params,
    });
    return req;
  });

  return instance;
}

const client = buildClient();

async function send<T>(cfg: AxiosRequestConfig): Promise<T> {
  try {
    const res = await client.request<T>(cfg);
    if (res.status >= 200 && res.status < 300) {
      return res.data;
    }
    throw new ChatwootError(
      `Chatwoot API ${res.status} on ${cfg.method?.toUpperCase()} ${cfg.url}`,
      res.status,
      res.data,
    );
  } catch (err) {
    if (err instanceof ChatwootError) throw err;
    if (err instanceof AxiosError) {
      throw new ChatwootError(`Chatwoot transport error: ${err.message}`, err.response?.status, err.response?.data);
    }
    throw err;
  }
}

export const chatwoot = {
  get: <T = unknown>(path: string, params?: Record<string, unknown>) =>
    send<T>({ method: 'GET', url: path, params }),
  post: <T = unknown>(path: string, body?: unknown) =>
    send<T>({ method: 'POST', url: path, data: body }),
  patch: <T = unknown>(path: string, body?: unknown) =>
    send<T>({ method: 'PATCH', url: path, data: body }),
  delete: <T = unknown>(path: string, params?: Record<string, unknown>) =>
    send<T>({ method: 'DELETE', url: path, params }),
};
