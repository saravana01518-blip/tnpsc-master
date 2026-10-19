import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tnpscmaster.app',
  appName: 'TNPSC Master',
  webDir: 'dist',

  // Capacitor mirrors plugin call results into logcat, and reading the session
  // token out of Preferences is one of those results -- so the default of
  // 'debug' prints a usable JWT on every launch, readable by anyone with adb
  // access to the device. Its own docs warn logging "can leak information on
  // device". Nothing here needs it: console output still reaches the browser
  // during `npm run dev`, which is where the app is actually debugged. Flip
  // this to 'debug' temporarily if you ever need device-side JS logs.
  loggingBehavior: 'none',

  server: {
    // Capacitor defaults this to 'https', which makes the page origin
    // https://localhost -- and a page on https may not call a plain http API,
    // so every request to the dev server would be blocked as mixed content.
    // On 'http' the origin is http://localhost, which matches the CORS_ORIGIN
    // in server/.env.example and still counts as a secure context because it
    // is localhost. Revisit when the API is behind real HTTPS.
    //
    // This key belongs to `server`. It sat under `android` until it was found
    // to be the cause of every POST from the device failing: Capacitor ignores
    // an unknown key there without complaint, the default https applied, and
    // the resulting origin was absent from CORS_ORIGIN -- so the browser
    // blocked each request before sending it and the app, which cannot tell a
    // blocked request from an unreachable host, reported "Cannot reach the
    // server." capacitor.config.ts is now type-checked (tsconfig.node.json)
    // so a misplaced key here fails the build instead.
    androidScheme: 'http'
  },

  plugins: {
    // Starting values only. On current Android the web view is drawn edge to
    // edge under a transparent status bar, so the background colour is ignored
    // and App.tsx sets the icon style from the theme at run time.
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#1B3A72'
    },
    Keyboard: {
      resize: 'body'
    }
  }
};

export default config;
