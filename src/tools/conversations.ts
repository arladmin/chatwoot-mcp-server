import { z } from 'zod';
import { chatwoot } from '../chatwoot/client.js';
import type { ToolDef } from './types.js';

const listConversations: ToolDef = {
  name: 'list_conversations',
  config: {
    title: 'List conversations',
    description:
      'List conversations with optional filters (status, assignee, inbox, team, labels, page). Paginates in groups of 25 per Chatwoot default.',
    inputSchema: {
      assignee_type: z
        .enum(['me', 'unassigned', 'assigned', 'all'])
        .optional()
        .describe('Whose conversations to list. Default: all'),
      status: z
        .enum(['open', 'resolved', 'pending', 'snoozed', 'all'])
        .optional()
        .describe('Conversation status filter. Default: open'),
      q: z.string().optional().describe('Full-text search over message content'),
      inbox_id: z.number().int().optional(),
      team_id: z.number().int().optional(),
      labels: z.array(z.string()).optional().describe('Match conversations having ALL listed labels'),
      page: z.number().int().min(1).optional().describe('1-indexed page number'),
      updated_within: z
        .number()
        .int()
        .optional()
        .describe('Seconds — return conversations updated within this window'),
    },
  },
  handler: async (args) => {
    const params: Record<string, unknown> = {};
    if (args.assignee_type) params.assignee_type = args.assignee_type;
    if (args.status) params.status = args.status;
    if (args.q) params.q = args.q;
    if (args.inbox_id !== undefined) params.inbox_id = args.inbox_id;
    if (args.team_id !== undefined) params.team_id = args.team_id;
    if (args.labels) params['labels[]'] = args.labels;
    if (args.page !== undefined) params.page = args.page;
    if (args.updated_within !== undefined) params.updated_within = args.updated_within;
    return chatwoot.get('/conversations', params);
  },
};

const getConversation: ToolDef = {
  name: 'get_conversation',
  config: {
    title: 'Get conversation details',
    description: 'Fetch a single conversation with messages and metadata.',
    inputSchema: {
      conversation_id: z.number().int().describe('Numeric conversation ID'),
    },
  },
  handler: async ({ conversation_id }) => chatwoot.get(`/conversations/${conversation_id}`),
};

const getConversationCounts: ToolDef = {
  name: 'get_conversation_counts',
  config: {
    title: 'Conversation counts',
    description:
      'Returns mine_count, unassigned_count, assigned_count, all_count. Useful for a quick dashboard snapshot.',
    inputSchema: {
      status: z.enum(['open', 'resolved', 'pending', 'snoozed', 'all']).optional(),
      q: z.string().optional(),
    },
  },
  handler: async (args) => {
    const params: Record<string, unknown> = {};
    if (args.status) params.status = args.status;
    if (args.q) params.q = args.q;
    return chatwoot.get('/conversations/meta', params);
  },
};

/**
 * Advanced filter — POST body, but semantically a read operation.
 * https://developers.chatwoot.com/api-reference/conversations/conversations-filter
 */
const filterConversations: ToolDef = {
  name: 'filter_conversations',
  config: {
    title: 'Filter conversations (advanced, read-only)',
    description:
      'Advanced conversation filtering with boolean logic. Filter rows shape: { attribute_key, filter_operator, values, query_operator }. Operators: equal_to, not_equal_to, contains, does_not_contain, is_present, is_not_present, is_greater_than, is_less_than, days_before. Attribute keys: status, assignee_id, team_id, inbox_id, campaign_id, labels, browser_language, country_code, referer, or any custom attribute. Uses HTTP POST but is non-mutating — Chatwoot uses POST here only because the filter payload is too complex for query strings.',
    inputSchema: {
      payload: z.array(
        z.object({
          attribute_key: z.string(),
          filter_operator: z.enum([
            'equal_to',
            'not_equal_to',
            'contains',
            'does_not_contain',
            'is_present',
            'is_not_present',
            'is_greater_than',
            'is_less_than',
            'days_before',
          ]),
          values: z.array(z.union([z.string(), z.number(), z.boolean()])),
          query_operator: z.enum(['AND', 'OR']).optional(),
        }),
      ),
      page: z.number().int().min(1).optional(),
    },
  },
  handler: async ({ payload, page }) => {
    const qs = page ? `?page=${page}` : '';
    return chatwoot.post(`/conversations/filter${qs}`, { payload });
  },
};

const getConversationLabels: ToolDef = {
  name: 'get_conversation_labels',
  config: {
    title: 'Get labels on a conversation',
    description: 'List labels attached to a specific conversation.',
    inputSchema: {
      conversation_id: z.number().int(),
    },
  },
  handler: async ({ conversation_id }) => chatwoot.get(`/conversations/${conversation_id}/labels`),
};

const getReportingEvents: ToolDef = {
  name: 'get_reporting_events',
  config: {
    title: 'Get conversation reporting events',
    description:
      'Returns timing metrics for a conversation — first response time, resolution time, and other SLA-relevant events — sorted by creation time ascending.',
    inputSchema: {
      conversation_id: z.number().int(),
    },
  },
  handler: async ({ conversation_id }) =>
    chatwoot.get(`/conversations/${conversation_id}/reporting_events`),
};

export const conversationTools: ToolDef[] = [
  listConversations,
  getConversation,
  getConversationCounts,
  filterConversations,
  getConversationLabels,
  getReportingEvents,
];
