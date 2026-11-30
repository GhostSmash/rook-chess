/* Firebase: Auth (Google, Email/Пароль) и Cloud Firestore. Подключается как ES-модуль с CDN Google.
   Если конфиг не заполнен или CDN недоступен, window.RookCloud.enabled = false и сайт работает локально. */
const V = '10.12.2', CDN = 'https://www.gstatic.com/firebasejs/' + V + '/';
let api = { enabled: false, reason: '' };
try {
  const { firebaseConfig } = await import('./firebase-config.js');
  if (!firebaseConfig.apiKey || /^PASTE|^YOUR/i.test(firebaseConfig.apiKey)) throw new Error('config');
  const [{ initializeApp }, A, F] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')]);
  const app = initializeApp(firebaseConfig), auth = A.getAuth(app), db = F.getFirestore(app);
  A.getRedirectResult(auth).catch(() => {});
  api = {
    enabled: true,
    onAuth: cb => A.onAuthStateChanged(auth, cb),
    async google() {
      const p = new A.GoogleAuthProvider();
      try { return await A.signInWithPopup(auth, p) }
      catch (e) { if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return A.signInWithRedirect(auth, p); throw e }
    },
    signIn: (e, p) => A.signInWithEmailAndPassword(auth, e, p),
    signUp: (e, p) => A.createUserWithEmailAndPassword(auth, e, p),
    reset: e => A.sendPasswordResetEmail(auth, e),
    out: () => A.signOut(auth),
    async load(uid) { const s = await F.getDoc(F.doc(db, 'users', uid)); return s.exists() ? s.data() : null },
    async create(uid, data) { await F.setDoc(F.doc(db, 'users', uid), data) },
    async save(uid, data) { await F.setDoc(F.doc(db, 'users', uid), data, { merge: true }) },
    /* кто уже привязал этот ник: uid или null */
    async linkOwner(name) { const s = await F.getDoc(F.doc(db, 'chesscomLinks', name.toLowerCase())); return s.exists() ? s.data().uid : null },
    /* атомарно: документ-замок chesscomLinks/{ник} + поле chesscom в профиле. Если ник занят другим, транзакция падает. */
    async link(uid, cc) {
      const lr = F.doc(db, 'chesscomLinks', cc.username.toLowerCase()), ur = F.doc(db, 'users', uid);
      await F.runTransaction(db, async t => {
        const s = await t.get(lr);
        if (s.exists() && s.data().uid !== uid) throw Object.assign(new Error('taken'), { code: 'cc/taken' });
        if (!s.exists()) t.set(lr, { uid, username: cc.username, linkedAt: F.serverTimestamp() });
        t.set(ur, { chesscom: { ...cc, linkedAt: Date.now() } }, { merge: true });
      });
    },
    async unlink(uid, name) {
      await F.runTransaction(db, async t => { t.delete(F.doc(db, 'chesscomLinks', name.toLowerCase())); t.set(F.doc(db, 'users', uid), { chesscom: null }, { merge: true }) });
    }
  };
} catch (e) { api = { enabled: false, reason: e.message === 'config' ? 'config' : 'load' }; }
window.RookCloud = api;
window.__cloudResolve && window.__cloudResolve(api);
