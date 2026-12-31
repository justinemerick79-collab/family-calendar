// A page with the same Firestore settings as the app, for tests/tabs.test.ts. It shows one document of the emulator.
import { initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, initializeFirestore, onSnapshot, persistentLocalCache } from 'firebase/firestore';
import { tabManager } from '../../src/tabs';

const db = initializeFirestore(initializeApp({ projectId: 'demo-tabs', apiKey: 'none' }), { localCache: persistentLocalCache({ tabManager: tabManager() }) });
connectFirestoreEmulator(db, '127.0.0.1', 8085, { mockUserToken: { sub: 'parent', email: 'parent@example.com', email_verified: true } });
onSnapshot(doc(db, 'settings/weather'), { includeMetadataChanges: true }, (snap) => {
  document.title = `${snap.data()?.name ?? 'none'}${snap.metadata.fromCache ? ', saved copy' : ''}`;
});
