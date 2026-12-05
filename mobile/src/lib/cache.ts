import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { AsyncStorage } from './storage';

const KEY = 'mytvcal.query-cache';

/** Keeps the last answers on the phone so the app still shows shows and episodes without a connection. */
export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: KEY, throttleTime: 2000 });

export async function clearPersistedCache(): Promise<void> {
  await persister.removeClient();
}
