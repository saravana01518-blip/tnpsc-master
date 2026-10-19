/**
 * Token storage.
 *
 * The session token has to outlive the process, and where it goes differs by
 * shell — AsyncStorage or SecureStore under React Native, Preferences under
 * Capacitor, localStorage in a plain WebView. So this file defines the
 * interface and hands back adapters you build by passing in the module you
 * already depend on. Nothing here imports a package, which is what lets the
 * same data layer drop into either kind of project.
 */

export interface TokenStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

/**
 * React Native — @react-native-async-storage/async-storage.
 *
 *   import AsyncStorage from '@react-native-async-storage/async-storage';
 *   createAsyncStorage(AsyncStorage)
 *
 * Note that AsyncStorage is not encrypted. For a token that grants access to a
 * learner's history, prefer createSecureStore below.
 */
export function createAsyncStorage(asyncStorage: {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
  removeItem(k: string): Promise<void>;
}): TokenStorage {
  return {
    get: (k) => asyncStorage.getItem(k),
    set: (k, v) => asyncStorage.setItem(k, v),
    remove: (k) => asyncStorage.removeItem(k)
  };
}

/**
 * React Native — expo-secure-store, backed by the Android Keystore.
 *
 *   import * as SecureStore from 'expo-secure-store';
 *   createSecureStore(SecureStore)
 */
export function createSecureStore(secureStore: {
  getItemAsync(k: string): Promise<string | null>;
  setItemAsync(k: string, v: string): Promise<void>;
  deleteItemAsync(k: string): Promise<void>;
}): TokenStorage {
  return {
    get: (k) => secureStore.getItemAsync(k),
    set: (k, v) => secureStore.setItemAsync(k, v),
    remove: (k) => secureStore.deleteItemAsync(k)
  };
}

/**
 * Capacitor — @capacitor/preferences.
 *
 *   import { Preferences } from '@capacitor/preferences';
 *   createCapacitorPreferences(Preferences)
 */
export function createCapacitorPreferences(preferences: {
  get(o: { key: string }): Promise<{ value: string | null }>;
  set(o: { key: string; value: string }): Promise<void>;
  remove(o: { key: string }): Promise<void>;
}): TokenStorage {
  return {
    get: async (k) => (await preferences.get({ key: k })).value,
    set: (k, v) => preferences.set({ key: k, value: v }),
    remove: (k) => preferences.remove({ key: k })
  };
}

/**
 * Plain WebView / browser fallback. Every call is guarded: a WebView with site
 * data blocked throws on access rather than returning null, and that must not
 * take the app down — the session just won't survive a restart.
 */
export function createLocalStorage(): TokenStorage {
  return {
    async get(k) {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    async set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch {
        /* ignore */
      }
    },
    async remove(k) {
      try {
        localStorage.removeItem(k);
      } catch {
        /* ignore */
      }
    }
  };
}

/** In-memory only. The default, so the client works before you wire storage up. */
export function createMemoryStorage(): TokenStorage {
  const map = new Map<string, string>();
  return {
    async get(k) {
      return map.get(k) ?? null;
    },
    async set(k, v) {
      map.set(k, v);
    },
    async remove(k) {
      map.delete(k);
    }
  };
}
