import { z } from 'zod';
import { chatwoot } from '../chatwoot/client.js';
import type { ToolDef } from './types.js';

const listInboxes: ToolDef = {
  name: 'list_inboxes',
  config: {
    title: 'List inboxes',
    description: 'List all inboxes configured for the account (website, email, API, WhatsApp, etc.).',
    inputSchema: {},
  },
  handler: async () => chatwoot.get('/inboxes'),
};

const listAgents: ToolDef = {
  name: 'list_agents',
  config: {
    title: 'List agents',
    description: 'List all agents in the account — useful for resolving assignee_id values.',
    inputSchema: {},
  },
  handler: async () => chatwoot.get('/agents'),
};

const listTeams: ToolDef = {
  name: 'list_teams',
  config: {
    title: 'List teams',
    description: 'List all teams in the account.',
    inputSchema: {},
  },
  handler: async () => chatwoot.get('/teams'),
};

const listAccountLabels: ToolDef = {
  name: 'list_account_labels',
  config: {
    title: 'List account labels',
    description: 'List all labels defined at the account level.',
    inputSchema: {},
  },
  handler: async () => chatwoot.get('/labels'),
};

export const metaTools: ToolDef[] = [listInboxes, listAgents, listTeams, listAccountLabels];
