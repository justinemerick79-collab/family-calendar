import { persistentSingleTabManager } from 'firebase/firestore';
import { onThePi } from './wall';

/**
 * Each tab has its own connection to Firestore. When tabs share one, a tab that is awake but has lost its connection
 * keeps all the others on the saved copy, also after a reload (seen 2026-12-30: a town that was missing in one browser).
 * The price: a second tab of one browser keeps no copy on the device, so it cannot open with no connection.
 * The Pi has one tab, and takes the copy at once: after a crash the copy still belongs to the old page for 5 seconds.
 */
export const tabManager = () => persistentSingleTabManager({ forceOwnership: onThePi() });
