import { conversationTools } from './conversations.js';
import { messageTools } from './messages.js';
import { contactTools } from './contacts.js';
import { metaTools } from './meta.js';
import type { ToolDef } from './types.js';

export const allTools: ToolDef[] = [
  ...conversationTools,
  ...messageTools,
  ...contactTools,
  ...metaTools,
];
