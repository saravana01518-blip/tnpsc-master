/**
 * Where the API lives.
 *
 * This is the single most common thing to get wrong on Android: `localhost`
 * inside the app is the *phone*, not your development machine, so a dev server
 * on your laptop is unreachable under that name.
 *
 *   Android emulator   ->  http://10.0.2.2:PORT     (the emulator's alias for the host)
 *   Genymotion         ->  http://10.0.3.2:PORT
 *   Real device on Wi-Fi -> http://<your-LAN-IP>:PORT   e.g. http://192.168.1.7:4000
 *   Capacitor `npx cap run` with live reload -> same LAN IP
 *
 * Plain http also needs a cleartext exception on Android 9+; see mobile/README.md.
 */

export const API_PORT = 4000;

export const DEV_HOSTS = {
  androidEmulator: `http://10.0.2.2:${API_PORT}`,
  genymotion: `http://10.0.3.2:${API_PORT}`,
  iosSimulator: `http://localhost:${API_PORT}`,
  web: `http://localhost:${API_PORT}`
} as const;

export type DevTarget = keyof typeof DEV_HOSTS;

export interface ApiConfig {
  baseUrl: string;
  /** Milliseconds before a request is aborted. Mobile networks stall silently. */
  timeoutMs: number;
}

/**
 * Picks a development base URL. Pass the target explicitly rather than sniffing
 * the platform, so this file needs no dependency on react-native or Capacitor:
 *
 *   import { Platform } from 'react-native';
 *   const target = Platform.OS === 'android' ? 'androidEmulator' : 'iosSimulator';
 *
 * On a real device, skip this and pass your LAN IP straight to createApi().
 */
export function devBaseUrl(target: DevTarget): string {
  return DEV_HOSTS[target];
}

export const DEFAULT_CONFIG: ApiConfig = {
  baseUrl: DEV_HOSTS.androidEmulator,
  timeoutMs: 15000
};
