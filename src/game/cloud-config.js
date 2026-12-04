// Firebase web config for cloud saves (Google sign-in + Firestore). These values are public by
// design (they identify the project; access is controlled by Firestore security rules that only
// let a signed-in player read and write their own save, see firestore.rules).
export const CLOUD = {
  apiKey: 'AIzaSyBThDflEXQwkEwm6XurGUq6ulT1VdWLg2U',
  authDomain: 'slowslow-f43e8.firebaseapp.com',
  projectId: 'slowslow-f43e8',
  storageBucket: 'slowslow-f43e8.firebasestorage.app',
  messagingSenderId: '634588936944',
  appId: '1:634588936944:web:bc1305d312fe42f9efa035',
};

// 回報問題 → Discord (James 2026-12-04): the address of the Cloudflare Worker in relay/ that passes
// reports on to the Discord channel. Public on purpose: the Discord webhook itself is a secret kept
// inside the Worker. Empty = reports only go to Firestore.
export const REPORT_RELAY = 'https://slowslow-report.james8209044.workers.dev/';
