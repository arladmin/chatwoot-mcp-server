import express, { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { config } from './config.js';
import { log } from './logger.js';
import { buildMcpServer } from './server.js';
import { ipAllowlist, sharedSecret } from './middleware/ipAllowlist.js';

const app = express();

// We terminate TLS at a reverse proxy (NPM / Cloudflare). Trust one hop.
app.set('trust proxy', 1);

app.use(express.json({ limit: '4mb' }));

app.get('/healthz', (_req, res) => {
  res.json({ ok: true, service: 'chatwoot-mcp-server', version: '0.1.0' });
});

// Auth / network gates.
app.use('/mcp', ipAllowlist(), sharedSecret());

/**
 * Stateful StreamableHTTP: one transport per session id, shared across
 * initialise → subsequent requests. This mirrors the SDK's recommended
 * pattern for remote HTTP deployments.
 *
 * See: https://github.com/modelcontextprotocol/typescript-sdk#streamable-http
 */
const transports: Record<string, StreamableHTTPServerTransport> = {};

app.post('/mcp', async (req: Request, res: Response) => {
  try {
    const sessionId = req.headers['mcp-session-id'] as string | undefined;
    let transport: StreamableHTTPServerTransport;

    if (sessionId && transports[sessionId]) {
      transport = transports[sessionId]!;
    } else if (!sessionId && isInitializeRequest(req.body)) {
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (sid) => {
          transports[sid] = transport;
          log.info('mcp:session_init', { sid });
        },
      });
      transport.onclose = () => {
        if (transport.sessionId) {
          delete transports[transport.sessionId];
          log.info('mcp:session_close', { sid: transport.sessionId });
        }
      };

      const server = buildMcpServer();
      await server.connect(transport);
    } else {
      res.status(400).json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Bad Request: missing or unknown session id' },
        id: null,
      });
      return;
    }

    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    log.error('mcp:handler_error', { err: (err as Error).message, stack: (err as Error).stack });
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal server error' },
        id: null,
      });
    }
  }
});

// Reusable handler for GET (SSE stream) and DELETE (session termination).
const sessionHandler = async (req: Request, res: Response) => {
  const sessionId = req.headers['mcp-session-id'] as string | undefined;
  if (!sessionId || !transports[sessionId]) {
    res.status(400).send('Invalid or missing session id');
    return;
  }
  await transports[sessionId]!.handleRequest(req, res);
};

app.get('/mcp', sessionHandler);
app.delete('/mcp', sessionHandler);

app.listen(config.port, () => {
  log.info('http:listening', {
    port: config.port,
    chatwoot_url: config.chatwootUrl,
    account_id: config.chatwootAccountId,
    allowlist_enabled: config.allowedCidrs.length > 0,
    shared_secret_enabled: Boolean(config.sharedSecret),
  });
});
