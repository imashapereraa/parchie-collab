import { HocuspocusProvider } from '@hocuspocus/provider';
import * as Y from 'yjs';
import WebSocket from 'ws';

const SESSION_ID = '11111111-1111-1111-1111-111111111111';

const doc = new Y.Doc();

const provider = new HocuspocusProvider({
  url: 'ws://localhost:1234',
  name: SESSION_ID,
  document: doc,
  WebSocketPolyfill: WebSocket,
});

provider.on('status', ({ status }) => console.log('status:', status));
provider.on('synced', ({ state }) => {
  console.log('sync:', state);
  if (state) {
    const text = doc.getText('content');
    text.insert(text.length, `hello ${new Date().toISOString()}\n`);
    setTimeout(() => {
      console.log('final text:', text.toString());
      provider.destroy();
      process.exit(0);
    }, 500);
  }
});

setTimeout(() => {
  console.error('TIMEOUT: did not sync within 5s');
  process.exit(1);
}, 5000);
