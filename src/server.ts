import 'dotenv/config';
import { Server } from '@hocuspocus/server';
import { authenticate } from './auth.js';
import { applyLoadedState, loadDocument, storeDocument } from './persistence.js';
import { shutdown } from './db.js';

const PORT = Number(process.env.PORT ?? 1234);

Server.configure({
  port: PORT,

  // onAuthenticate is called after the client sends its AUTH frame.
  // @hocuspocus/provider always sends AUTH before SYNC, so this hook runs
  // before setUpNewConnection — meaning the returned context lands on the
  // Connection object that all subsequent hooks (onStoreDocument, etc.) receive.
  async onAuthenticate(data) {
    const { documentName, token } = data;
    const result = await authenticate(documentName, token || undefined);
    return { sessionId: result.sessionId, isLocked: result.isLocked };
  },

  async onLoadDocument(data) {
    const ctx = data.context as { sessionId: string };
    const blob = await loadDocument(ctx.sessionId);
    if (blob) {
      await applyLoadedState(data.document, blob);
    }
  },

  async onStoreDocument(data) {
    const ctx = data.context as { sessionId: string };
    await storeDocument(ctx.sessionId, data.document);
  },

  async beforeHandleMessage(data) {
    const ctx = data.context as { isLocked: boolean };
    if (ctx.isLocked) {
      throw new Error('Session is locked');
    }
  },
});

Server.listen().then(() => {
  console.log(`parchie-collab listening on ws://localhost:${PORT}`);
});

const stop = async () => {
  console.log('Shutting down…');
  await Server.destroy();
  await shutdown();
  process.exit(0);
};

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
