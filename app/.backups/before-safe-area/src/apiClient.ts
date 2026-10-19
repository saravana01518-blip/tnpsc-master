import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { createApi, createCapacitorPreferences, devBaseUrl } from './api';

/**
 * The one API client the app uses.
 *
 * Base URL matters more than it looks: inside an Android app `localhost` is the
 * phone, not the development machine, so the emulator has to reach the host
 * through its 10.0.2.2 alias. Running the same build in a browser during
 * development, localhost is correct. See mobile/README.md.
 */
function baseUrl(): string {
  const override = import.meta.env.VITE_API_BASE_URL;
  if (override) return override;

  if (import.meta.env.PROD) return 'https://api.tnpscmaster.example';

  return Capacitor.getPlatform() === 'android'
    ? devBaseUrl('androidEmulator')
    : devBaseUrl('web');
}

let onExpired: (() => void) | null = null;

/** Lets App.tsx drop the session when the server rejects a stale token. */
export function setSessionExpiredHandler(fn: () => void) {
  onExpired = fn;
}

export const api = createApi({
  baseUrl: baseUrl(),
  // Preferences uses SharedPreferences on Android and localStorage on the web,
  // so one adapter covers both the device build and the browser dev run.
  storage: createCapacitorPreferences(Preferences),
  onUnauthorized: () => onExpired?.()
});

export const API_BASE_URL = baseUrl();

/**
 * The exam used when an account has no target exam and the list of exams is
 * not at hand. One place, so the fallback is changed once rather than in each
 * screen that needs it.
 */
export const DEFAULT_EXAM_ID = 'g4';
