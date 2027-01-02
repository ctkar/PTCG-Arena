import { mergeDeckMetaMap } from './deck-meta.js?v=143';
import { FIREBASE_CONFIG, ADMIN_UID, FIREBASE_SDK_VER, isFirebaseConfigured } from './firebase-config.js?v=143';
import { S, mergeCardMap } from './data.js?v=143';
import { isRoomHost } from './pvp-perms.js?v=143';

export const Net = {
  online: false,
  ready: false,
  user: null,
  _auth: null,
  _db: null,
  _fbAuth: null,
  _fbFs: null,
  _roomCode: null,
  _roomData: null,
  _roomUnsub: null,
  _onRoomSnapshot: null,
  _onRematchReset: null,
  _lastActionSeq: 0,
  _roomVer: 0,
  _lastSnapSig: '',

  _nextVer() {
    this._roomVer = Math.max(this._roomVer, this._roomData?.ver || 0) + 1;
    return this._roomVer;
  },

  _bumpVer() {
    return typeof this._fbFs?.increment === 'function'
      ? this._fbFs.increment(1)
      : this._nextVer();
  },

  _snapSig(data) {
    return JSON.stringify([
      data?.ver ?? '',
      data?.status ?? '',
      data?.guestUid ?? '',
      data?.guestName ?? '',
      Boolean(data?.guestDeck),
      data?.firstTurn ?? '',
      data?.state?.rev ?? data?.stateRev ?? '',
      data?.state?.seed ?? '',
      data?.lastAction?.seq ?? data?.seq ?? '',
      data?.r0 ?? 0,
      data?.r1 ?? 0,
      data?.leftBy ?? '',
      data?.updatedAt ?? ''
    ]);
  },

  _clean(obj) {
    return JSON.parse(JSON.stringify(obj));
  },

  _detachRoom() {
    if (this._roomUnsub) {
      this._roomUnsub();
      this._roomUnsub = null;
    }
  },

  async init(onAuthChange) {
    if (!isFirebaseConfigured()) {
      this.online = false;
      this.ready = true;
      return false;
    }
    try {
      const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VER}`;
      const [appMod, authMod, fsMod] = await Promise.all([
        import(`${base}/firebase-app.js`),
        import(`${base}/firebase-auth.js`),
        import(`${base}/firebase-firestore.js`)
      ]);
      const app = appMod.initializeApp(FIREBASE_CONFIG);
      this._auth = authMod.getAuth(app);
      this._db = fsMod.getFirestore(app);
      this._fbAuth = authMod;
      this._fbFs = fsMod;
      this.online = true;
      this.ready = true;

      authMod.onAuthStateChanged(this._auth, async u => {
        this.user = u || null;
        if (u) {
          S.d.user = u.displayName || '訓練家';
          await this.loadProfile();
        }
        if (typeof onAuthChange === 'function') onAuthChange(this.user);
      });
      return true;
    } catch (_) {
      this.online = false;
      this.ready = true;
      return false;
    }
  },

  isAdmin() {
    return Boolean(this.online && this.user && ADMIN_UID && !ADMIN_UID.startsWith('REPLACE_') && this.user.uid === ADMIN_UID);
  },

  async signInGoogle(fallbackNick = '訓練家', forceSelect = false) {
    if (this.online && this._auth && this._fbAuth) {
      const provider = new this._fbAuth.GoogleAuthProvider();
      if (forceSelect && typeof provider.setCustomParameters === 'function') {
        provider.setCustomParameters({ prompt: 'select_account' });
      }
      try {
        const res = await this._fbAuth.signInWithPopup(this._auth, provider);
        this.user = res.user;
        S.d.user = res.user.displayName || fallbackNick || '訓練家';
        await this.loadProfile();
        S.save();
        return { mode: 'firebase', user: this.user };
      } catch (err) {
        const code = err?.code || '';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          await this._fbAuth.signInWithRedirect(this._auth, provider);
          return { mode: 'redirect' };
        }
        throw err;
      }
    }
    throw new Error('Firebase 尚未連線，無法使用 Google 登入');
  },

  async switchAccount() {
    await this.signOut();
    if (this.online && this._auth && this._fbAuth) {
      return this.signInGoogle('訓練家', true);
    }
    return { mode: 'offline' };
  },

  async signOut() {
    this.leaveRoom();
    if (this.online && this._auth && this._fbAuth) {
      await this._fbAuth.signOut(this._auth);
    }
    this.user = null;
    S.d.user = null;
    S.save();
  },

  async loadProfile() {
    if (!this.online || !this.user || !this._db) return;
    try {
      const ref = this._fbFs.doc(this._db, 'users', this.user.uid);
      const snap = await this._fbFs.getDoc(ref);
      if (snap.exists()) {
        const remote = snap.data();
        if (Array.isArray(remote.decks) && remote.decks.length) S.d.decks = remote.decks;
        if (typeof remote.w === 'number') S.d.w = remote.w;
        if (typeof remote.l === 'number') S.d.l = remote.l;
        if (remote.actDk) S.d.actDk = remote.actDk;
        if (Array.isArray(remote.hist)) S.d.hist = remote.hist;
        if (remote.art && typeof remote.art === 'object') S.d.art = { ...S.d.art, ...remote.art };
        if (remote.deckMeta && typeof remote.deckMeta === 'object') {
          S.d.deckMeta = mergeDeckMetaMap(S.d.deckMeta, remote.deckMeta);
        } else {
          S.d.deckMeta ||= {};
        }
        const _presetDirty = S.syncPresets(S.d);
      S.save();
      if (_presetDirty) this.syncProfile();
      } else {
        await this.syncProfile();
      }
    } catch (_) {}
  },

  async syncProfile() {
    S.save();
    if (!this.online || !this.user || !this._db) return;
    try {
      const ref = this._fbFs.doc(this._db, 'users', this.user.uid);
      await this._fbFs.setDoc(ref, {
        name: S.d.user || '訓練家',
        decks: S.d.decks,
        w: S.d.w,
        l: S.d.l,
        actDk: S.d.actDk,
        hist: S.d.hist,
        art: S.d.art,
        deckMeta: S.d.deckMeta || {},
        updatedAt: Date.now()
      }, { merge: true });
    } catch (_) {}
  },

  async loadCardPatches() {
    if (!this.online || !this._db) return 0;
    try {
      const colRef = this._fbFs.collection(this._db, 'cards_patch');
      const snap = await this._fbFs.getDocs(colRef);
      const patches = {};
      snap.forEach(doc => { patches[doc.id] = doc.data(); });
      return mergeCardMap(patches);
    } catch (_) {
      return 0;
    }
  },

  async saveCardPatch(cardId, data) {
    const clean = { ...data, id: cardId, updatedAt: Date.now() };
    mergeCardMap({ [cardId]: clean });
    if (!this.online || !this._db || !this.isAdmin()) {
      return { saved: 'local' };
    }
    const ref = this._fbFs.doc(this._db, 'cards_patch', cardId);
    await this._fbFs.setDoc(ref, clean, { merge: true });
    return { saved: 'firestore' };
  },

  _activeDeck() {
    const pd = S.d.decks.find(x => x.id === S.d.actDk) || S.d.decks[0];
    return pd ? { id: pd.id, n: pd.n, c: { ...pd.c } } : null;
  },

  isHost() {
    return isRoomHost(this._roomData, this.user?.uid);
  },

  getRoomState() {
    return this._roomData?.state || null;
  },

  setRoomSnapshotHandler(fn) {
    this._onRoomSnapshot = typeof fn === 'function' ? fn : null;
  },

  setRematchResetHandler(fn) {
    this._onRematchReset = typeof fn === 'function' ? fn : null;
  },

  /* Friend 4-Digit Room PvP (Firestore `rooms/{code}`) */
  async createRoom(onUpdate) {
    if (!this.online || !this.user || !this._db) {
      throw new Error('請先登入 Google 帳號並確認已連線 Firebase');
    }
    if (this._roomCode || this._roomUnsub) this.leaveRoom();
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const coinSeed = Math.random();
    this._roomVer = 1;
    this._lastSnapSig = '';
    this._lastSeenVer = -1;
    const initData = this._clean({
      code,
      ver: 1,
      hostUid: this.user.uid,
      hostName: S.d.user || '訓練家',
      hostDeck: this._activeDeck(),
      guestUid: null,
      guestName: null,
      guestDeck: null,
      participants: [this.user.uid],
      status: 'waiting',
      firstTurn: null,
      coinSeed,
      state: null,
      stateRev: 0,
      r0: 0,
      r1: 0,
      seq: 0,
      lastAction: null,
      createdAt: Date.now()
    });
    const ref = this._fbFs.doc(this._db, 'rooms', code);
    await this._fbFs.setDoc(ref, initData);
    this._roomData = initData;
    this._subscribeRoom(code, onUpdate);
    return { code, coinSeed, ver: 1, mode: 'firebase' };
  },

  async joinRoom(code, onUpdate) {
    code = String(code || '').trim();
    if (!/^\d{4}$/.test(code)) throw new Error('請輸入 4 位數字房號');
    if (!this.online || !this.user || !this._db) {
      throw new Error('請先登入 Google 帳號並確認已連線 Firebase');
    }
    const ref = this._fbFs.doc(this._db, 'rooms', code);
    const snap = await this._fbFs.getDoc(ref);
    if (!snap.exists()) throw new Error('找不到此房號');
    const data = snap.data();
    const isMember = data.hostUid === this.user.uid || data.guestUid === this.user.uid;
    if (data.guestUid && !isMember) {
      throw new Error('房間已滿');
    }
    if (!isMember && data.status !== 'waiting') {
      throw new Error('此房間已開始對戰，無法加入');
    }
    const firstTurn = data.firstTurn || (data.coinSeed < 0.5 ? 'host' : 'guest');
    this._roomData = data;
    this._roomVer = Math.max(this._roomVer, data.ver || 0);
    if (data.hostUid !== this.user.uid) {
      await this._fbFs.updateDoc(ref, this._clean({
        ver: this._nextVer(),
        guestUid: this.user.uid,
        guestName: S.d.user || '訓練家',
        guestDeck: this._activeDeck(),
        participants: [data.hostUid, this.user.uid],
        firstTurn,
        updatedAt: Date.now()
      }));
    }
    this._subscribeRoom(code, onUpdate);
    return { code, coinSeed: data.coinSeed, firstTurn, hostName: data.hostName, mode: 'firebase' };
  },

  async startRoomMatch({ firstTurn, state }) {
    if (!this._roomCode || !this.online || !this.user || !this._db || !state) return;
    const ref = this._fbFs.doc(this._db, 'rooms', this._roomCode);
    const payload = this._clean({
      status: 'playing',
      firstTurn,
      state,
      stateRev: state.rev || 1,
      r0: 0,
      r1: 0,
      seq: 0,
      lastAction: null,
      updatedAt: Date.now()
    });
    payload.ver = typeof this._bumpVer === 'function' ? this._bumpVer() : this._nextVer();
    await this._fbFs.updateDoc(ref, payload);
  },

  async pushRoomState(state) {
    if (!this._roomCode || !this.online || !this.user || !this._db || !state) return;
    const clean = this._clean(state);
    const ref = this._fbFs.doc(this._db, 'rooms', this._roomCode);
    const payload = this._clean({
      state: clean,
      stateRev: clean.rev || 0,
      updatedAt: Date.now()
    });
    payload.ver = typeof this._bumpVer === 'function' ? this._bumpVer() : this._nextVer();
    await this._fbFs.updateDoc(ref, payload);
  },

  async requestRematch() {
    if (!this._roomCode || !this.online || !this.user || !this._db) return;
    const ref = this._fbFs.doc(this._db, 'rooms', this._roomCode);
    const payload = this._clean({
      ['r' + +this.isHost()]: 1,
      updatedAt: Date.now()
    });
    payload.ver = typeof this._bumpVer === 'function' ? this._bumpVer() : this._nextVer();
    await this._fbFs.updateDoc(ref, payload);
  },

  async resetRoom(nextState = null, firstTurn = null) {
    if (!this._roomCode || !this.online || !this.user || !this._db) return;
    const ref = this._fbFs.doc(this._db, 'rooms', this._roomCode);
    const raw = {
      r0: 0,
      r1: 0,
      leftBy: null,
      leftName: null,
      state: nextState,
      stateRev: nextState?.rev || 0,
      seq: 0,
      lastAction: null,
      status: 'playing',
      updatedAt: Date.now()
    };
    if (firstTurn) raw.firstTurn = firstTurn;
    if (typeof nextState?.seed === 'number') raw.coinSeed = nextState.seed;
    const payload = this._clean(raw);
    payload.ver = typeof this._bumpVer === 'function' ? this._bumpVer() : this._nextVer();
    await this._fbFs.updateDoc(ref, payload);
  },

  async pushRoomAction(action) {
    if (!this._roomCode || !this.online || !this.user || !this._db) return;
    const seq = ++this._lastActionSeq;
    const ref = this._fbFs.doc(this._db, 'rooms', this._roomCode);
    try {
      await this._fbFs.updateDoc(ref, this._clean({
        ver: this._nextVer(),
        seq,
        lastAction: { ...action, seq, uid: this.user.uid, at: Date.now() }
      }));
    } catch (_) {}
  },

  _subscribeRoom(code, onUpdate) {
    if (typeof this._detachRoom === 'function') this._detachRoom();
    else if (this._roomUnsub) { this._roomUnsub(); this._roomUnsub = null; }
    this._roomCode = code;
    this._lastSnapSig = '';
    this._lastSeenVer = -1;
    const ref = this._fbFs.doc(this._db, 'rooms', code);
    this._roomUnsub = this._fbFs.onSnapshot(ref, snap => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (typeof data.ver === 'number' && data.ver < this._lastSeenVer && !data.leftBy) return;
      const sig = this._snapSig(data);
      if (sig === this._lastSnapSig) return;
      this._lastSnapSig = sig;
      if (typeof data.ver === 'number') {
        this._lastSeenVer = Math.max(this._lastSeenVer, data.ver);
        this._roomVer = Math.max(this._roomVer, data.ver);
      }
      this._roomData = data;
      if (data.r0 && data.r1 && this.isHost()) {
        if (typeof this._onRematchReset === 'function') this._onRematchReset(data);
        else this.resetRoom().catch(() => {});
        return;
      }
      if (typeof this._onRoomSnapshot === 'function') this._onRoomSnapshot(data);
      if (typeof onUpdate === 'function') onUpdate(data);
    }, err => {
      if (typeof onUpdate === 'function') onUpdate({ code, _error: err });
    });
  },

  leaveRoom(notifyRole = null) {
    const code = this._roomCode;
    const canNotify = Boolean(notifyRole && code && this.online && this.user && this._db);
    const leaveVer = canNotify
      ? (typeof this._bumpVer === 'function' ? this._bumpVer() : this._nextVer())
      : null;
    this._onRoomSnapshot = null;
    this._onRematchReset = null;
    this._detachRoom();
    this._roomCode = null;
    this._roomData = null;
    this._lastActionSeq = 0;
    this._roomVer = 0;
    this._lastSnapSig = '';
    this._lastSeenVer = -1;
    if (canNotify) {
      const ref = this._fbFs.doc(this._db, 'rooms', code);
      const payload = this._clean({
        leftBy: notifyRole,
        leftName: S.d.user || '訓練家',
        updatedAt: Date.now()
      });
      payload.ver = leaveVer;
      this._fbFs.updateDoc(ref, payload).catch(() => {});
    }
  }
};
