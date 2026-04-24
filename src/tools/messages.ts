import { z } from 'zod';
import { chatwoot } from '../chatwoot/client.js';
import type { ToolDef } from './types.js';

const listMessages: ToolDef = {
  name: 'list_messages',
  config: {
    title: 'List messages in a conversation',
    description:
      'Fetch messages for a conversation. Chatwoot returns up to 20 per page by default; use "before" (message id) to paginate backward through history.',
    inputSchema: {
      conversation_id: z.number().int(),
      before: z
        .number()
        .int()
        .optional()
        .describe('Return messages with id < this value (for pagination)'),
      after: z
        .number()
        .int()
        .optional()
        .describe('Return messages with id > this value'),
    },
  },
  handler: async ({ conversation_id, before, after }) => {
    const params: Record<string, unknown> = {};
    if (before !== undefined) params.before = before;
    if (after !== undefined) params.after = after;
    return chatwoot.get(`/conversations/${conversation_id}/messages`, params);
  },
};

export const messageTools: ToolDef[] = [listMessages];
