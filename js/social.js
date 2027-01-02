export const FRIEND_CODE_LEN = 6;
export const ONLINE_WINDOW_MS = 20 * 60 * 1000;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeFriendCode(raw) {
  return String(raw || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidFriendCode(raw) {
  return /^[A-Z0-9]{6}$/.test(normalizeFriendCode(raw));
}

export function genFriendCode() {
  let out = "";
  const buf = new Uint8Array(FRIEND_CODE_LEN);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < FRIEND_CODE_LEN; i++) buf[i] = Math.floor(Math.random() * 256);
  }
  for (let i = 0; i < FRIEND_CODE_LEN; i++) {
    out += CODE_ALPHABET[buf[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function pairId(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  return sa < sb ? (sa + "_" + sb) : (sb + "_" + sa);
}

export function cleanNick(raw) {
  const s = String(raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 20);
  return s || "訓練家";
}

export function isOnlineRecent(updatedAt, now = Date.now()) {
  const ts = Number(updatedAt);
  return Number.isFinite(ts) && ts > 0 && (now - ts) < ONLINE_WINDOW_MS;
}

function cloneJson(v) {
  return v === undefined ? null : JSON.parse(JSON.stringify(v));
}

function projectSide(side, roleKey) {
  if (!side || typeof side !== "object") return null;
  const hand = Array.isArray(side.hand) ? cloneJson(side.hand) : [];
  const przCnt = Array.isArray(side.prz) ? side.prz.length : (Number(side.przCnt) || 0);
  const dkCnt = Array.isArray(side.dk) ? side.dk.length : (Number(side.dkCnt) || 0);
  const maskedPrz = [];
  for (let i = 0; i < przCnt; i++) {
    maskedPrz.push({ id: "_back", u: roleKey + "_pz_" + i });
  }
  return {
    act: cloneJson(side.act || null),
    ben: Array.isArray(side.ben) ? cloneJson(side.ben) : [],
    dis: Array.isArray(side.dis) ? cloneJson(side.dis) : [],
    hand,
    handCnt: hand.length,
    dk: [],
    dkCnt,
    prz: maskedPrz,
    przCnt,
    gx: Boolean(side.gx),
    vstar: Boolean(side.vstar)
  };
}

export function projectPublicState(state) {
  if (!state || typeof state !== "object") return null;
  const safeLog = Array.isArray(state.log) ? cloneJson(state.log.slice(-20)) : [];
  return {
    seed: Number(state.seed) || 0,
    rev: Number(state.rev) || 0,
    ph: String(state.ph || "setup"),
    t: Number(state.t) || 0,
    turn: state.turn || "host",
    firstTurn: state.firstTurn || "host",
    firstChosen: state.firstChosen !== undefined ? Boolean(state.firstChosen) : true,
    coinCall: cloneJson(state.coinCall || null),
    coinWinner: cloneJson(state.coinWinner || null),
    sta: state.sta ? String(state.sta) : null,
    q: cloneJson(state.q || { en: 0, sup: 0, sta: 0, staU: 0, ret: 0 }),
    tm: Number.isFinite(Number(state.tm)) ? Number(state.tm) : 60,
    turnEndsAt: Number.isFinite(Number(state.turnEndsAt)) ? Number(state.turnEndsAt) : null,
    dmg: Number(state.dmg) || 0,
    winner: state.winner || null,
    endReason: state.endReason ? String(state.endReason) : null,
    pendingPromote: state.pendingPromote || null,
    pendingNextTurn: state.pendingNextTurn || null,
    atkEvt: cloneJson(state.atkEvt || null),
    coinEvt: cloneJson(state.coinEvt || null),
    mull: cloneJson(state.mull || null),
    log: safeLog,
    host: projectSide(state.host, "host"),
    guest: projectSide(state.guest, "guest")
  };
}
