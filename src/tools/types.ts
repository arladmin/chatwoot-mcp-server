import type { ZodRawShape } from 'zod';

export type ToolDef = {
  name: string;
  config: {
    title: string;
    description: string;
    inputSchema: ZodRawShape;
  };
  handler: (args: Record<string, any>) => Promise<unknown>;
};
