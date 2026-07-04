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
  // connection object that all subsequent hooks (onStoreDocument, etc.) receive.
  async onAuthenticate(data) {
    const { documentName, token } = data;
    const result = await authenticate(documentName, token || undefined);
    return { sessionId: result.sessionId, isLocked: result.isLocked };
  },

  async onLoadDocument(data) {
    const ctx = data.context as { sessionId: string };
    console.log(`[onLoadDocument] sessionId=${ctx.sessionId} doc=${data.documentName}`);
    const blob = await loadDocument(ctx.sessionId);
    if (blob) {
      await applyLoadedState(data.document, blob);
    }
  },

  async onStoreDocument(data) {
    const ctx = data.context as { sessionId: string };
    console.log(`[onStoreDocument] sessionId=${ctx.sessionId} doc=${data.documentName}`);
    await storeDocument(ctx.sessionId, data.document);
  },

  async onConnect(data) {
    console.log(`[onConnect] doc=${data.documentName}`);
  },

  async onDisconnect(data) {
    console.log(`[onDisconnect] doc=${data.documentName} remaining=${data.clientsCount}`);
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
