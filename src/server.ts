import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { allTools } from './tools/index.js';
import { ChatwootError } from './chatwoot/client.js';
import { log } from './logger.js';

export function buildMcpServer(): McpServer {
  const server = new McpServer({
    name: 'chatwoot-mcp-server',
    version: '0.1.0',
  });

  for (const tool of allTools) {
    server.registerTool(tool.name, tool.config, async (args: Record<string, unknown>) => {
      try {
        const result = await tool.handler(args as Record<string, any>);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (err) {
        const isChatwoot = err instanceof ChatwootError;
        const payload = {
          error: isChatwoot ? 'chatwoot_api_error' : 'tool_error',
          message: (err as Error).message,
          ...(isChatwoot ? { status: err.status, data: err.data } : {}),
        };
        log.error('tool:error', { tool: tool.name, ...payload });
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(payload, null, 2),
            },
          ],
        };
      }
    });
  }

  log.info('mcp:ready', { tools: allTools.map((t) => t.name) });
  return server;
}
