// Copy this file to environment.ts (dev) and environment.prod.ts (production)
// and fill in your Firebase project values from:
// Firebase Console → Project Settings → Your apps → SDK setup & configuration

export const environment = {
  production: false, // set to true in environment.prod.ts
  firebase: {
    apiKey: 'YOUR_API_KEY',
    authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
    projectId: 'YOUR_PROJECT_ID',
    storageBucket: 'YOUR_PROJECT_ID.firebasestorage.app',
    messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
    appId: 'YOUR_APP_ID'
  }
};
