import type { IncomingMessage, ServerResponse } from 'http';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const { getApp } = await import('../server/dist/app.js');
  const app = await getApp();
  return app(req as any, res as any);
}
