import { z } from 'zod';
import { chatwoot } from '../chatwoot/client.js';
import type { ToolDef } from './types.js';

const searchContacts: ToolDef = {
  name: 'search_contacts',
  config: {
    title: 'Search contacts',
    description:
      'Search contacts by name, email, phone, or identifier. 15 results per page.',
    inputSchema: {
      q: z.string().min(1),
      page: z.number().int().min(1).optional(),
      sort: z
        .enum(['name', '-name', 'email', '-email', 'phone_number', '-phone_number', 'last_activity_at', '-last_activity_at'])
        .optional(),
    },
  },
  handler: async (args) => {
    const params: Record<string, unknown> = { q: args.q };
    if (args.page !== undefined) params.page = args.page;
    if (args.sort) params.sort = args.sort;
    return chatwoot.get('/contacts/search', params);
  },
};

const getContact: ToolDef = {
  name: 'get_contact',
  config: {
    title: 'Get contact details',
    description: 'Fetch a single contact by ID.',
    inputSchema: {
      contact_id: z.number().int(),
    },
  },
  handler: async ({ contact_id }) => chatwoot.get(`/contacts/${contact_id}`),
};

const getContactConversations: ToolDef = {
  name: 'get_contact_conversations',
  config: {
    title: 'Get conversations for a contact',
    description: 'List all conversations associated with a contact across all inboxes.',
    inputSchema: {
      contact_id: z.number().int(),
    },
  },
  handler: async ({ contact_id }) =>
    chatwoot.get(`/contacts/${contact_id}/conversations`),
};

export const contactTools: ToolDef[] = [searchContacts, getContact, getContactConversations];
