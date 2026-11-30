/* Настройки подключения Firebase. Проект: rook-chess.
   Как получить значения: см. FIREBASE_SETUP.md, шаг 6 (Project settings → Your apps → Web app → SDK setup and configuration → Config).
   Пока в apiKey стоит "PASTE_...", сайт работает локально, без входа через облако. */
export const PROJECT_NAME = 'rook-chess';
export const firebaseConfig = {
  apiKey: 'PASTE_API_KEY',
  authDomain: 'rook-chess.firebaseapp.com',
  projectId: 'rook-chess',
  storageBucket: 'rook-chess.firebasestorage.app',
  messagingSenderId: 'PASTE_SENDER_ID',
  appId: 'PASTE_APP_ID'
};
