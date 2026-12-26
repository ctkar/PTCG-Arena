/**
 * Standalone PTCG Firebase Configuration
 * Replace placeholder strings with your own Firebase project values.
 * When apiKey is empty or still starts with "REPLACE_", the app automatically
 * runs in offline localStorage mode with zero errors.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBA77CZyUGFE2hJBx1pW18DKHqMTYc1aqU',
  authDomain: 'ptcg-arena-d6909.firebaseapp.com',
  projectId: 'ptcg-arena-d6909',
  storageBucket: 'ptcg-arena-d6909.firebasestorage.app',
  messagingSenderId: '143978785593',
  appId: '1:143978785593:web:20250c70f0f321c8c956e8',
  databaseURL: '' // Optional: only if you enable Realtime Database
};

/**
 * Only the Firebase Auth user with this UID sees the "Admin 卡庫管理" button
 * and is permitted by firestore.rules to write to `cards_patch/{cardId}`.
 */
export const ADMIN_UID = 'mHTs5MsukkZoZ0oBvgrIqzjFdhA2';

/**
 * Pinned Firebase Web SDK CDN version (ES Modules, zero build step).
 */
export const FIREBASE_SDK_VER = '10.14.1';

export const isFirebaseConfigured = () =>
  Boolean(
    FIREBASE_CONFIG.apiKey &&
    !FIREBASE_CONFIG.apiKey.startsWith('REPLACE_') &&
    FIREBASE_CONFIG.projectId &&
    !FIREBASE_CONFIG.projectId.startsWith('REPLACE_')
  );