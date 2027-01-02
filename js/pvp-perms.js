/**
 * Pure PvP permission & read-only UI projection helpers (zero DOM/network side effects).
 * NOTE: Client-side projection does NOT replace server-side secrecy; DevTools can still
 * read Firestore rooms/{code}.state until private zones move to rooms/{code}/private/{uid}.
 */

export const MAX_TURN_SEC = 60;

export function otherRole(role) {
  if (role === 'host') return 'guest';
  if (role === 'guest') return 'host';
  return null;
}

export function isRoomHost(room, uid) {
  return Boolean(room && uid && room.hostUid === uid);
}

export function getPvpRole(room, uid) {
  if (!room || !uid) return null;
  if (room.hostUid === uid) return 'host';
  if (room.guestUid === uid) return 'guest';
  return null;
}

export function canCallCoin(g, role, callerRole = 'guest') {
  if (!g || g.mode !== 'pvp' || g.ph !== 'setup') return false;
  if (g.firstChosen || g.coinCall) return false;
  if (role !== 'host' && role !== 'guest') return false;
  return callerRole === 'any' || role === callerRole;
}

export function canChooseFirst(g, role) {
  if (!g || g.mode !== 'pvp' || g.ph !== 'setup') return false;
  if (g.firstChosen || !g.coinWinner) return false;
  return role === g.coinWinner;
}

export function canConfirmSetup(g, role) {
  if (!g || g.ph !== 'setup' || !g.firstChosen) return false;
  if (g.mode === 'pvp' && role !== 'host' && role !== 'guest') return false;
  return Boolean(g.p && g.p.act);
}

export function canActInTurn(g, role) {
  if (!g) return false;
  if (g.mode !== 'pvp') return g.ph === 'main';
  if (role !== 'host' && role !== 'guest') return false;
  if (g.pendingPromote && g.pendingPromote !== role) return false;
  if (g.ph !== 'main') return false;
  return !g.turnRole || g.turnRole === role;
}

export function canExtendTimer(g, role) {
  return canActInTurn(g, role);
}

export function canRematch(room, role) {
  if (!room || (role !== 'host' && role !== 'guest')) return false;
  return Boolean(room.hostUid && room.guestUid);
}

export function nextTurnEndsAt(sec = MAX_TURN_SEC, now = Date.now(), maxSec = MAX_TURN_SEC) {
  const clamped = Math.max(0, Math.min(maxSec, Number.isFinite(sec) ? sec : maxSec));
  return Math.floor(now + clamped * 1000);
}

export function computeRemainingSeconds(turnEndsAt, fallbackTm = MAX_TURN_SEC, now = Date.now(), maxSec = MAX_TURN_SEC) {
  if (Number.isFinite(turnEndsAt) && turnEndsAt > 0) {
    return Math.max(0, Math.min(maxSec, Math.ceil((turnEndsAt - now) / 1000)));
  }
  const fb = Number.isFinite(fallbackTm) ? fallbackTm : maxSec;
  return Math.max(0, Math.min(maxSec, Math.floor(fb)));
}

export function extendTurnEndsAt(turnEndsAt, addSec = 5, fallbackTm = MAX_TURN_SEC, now = Date.now(), maxSec = MAX_TURN_SEC) {
  const cur = computeRemainingSeconds(turnEndsAt, fallbackTm, now, maxSec);
  const inc = Number.isFinite(addSec) ? addSec : 0;
  return nextTurnEndsAt(Math.min(maxSec, Math.max(0, cur + inc)), now, maxSec);
}

/**
 * Read-only UI projection for a specific role.
 * NEVER feed the returned object back into E.serializeState() or Firestore writes.
 */
export function projectRoomView(state, role) {
  if (!state || (role !== 'host' && role !== 'guest')) return null;
  const oppKey = otherRole(role);
  const me = state[role] || null;
  const opp = state[oppKey] || null;
  return {
    rev: state.rev || 0,
    ph: state.ph || 'setup',
    turn: state.turn || state.firstTurn || null,
    isMyTurn: (state.turn || state.firstTurn) === role,
    turnEndsAt: Number.isFinite(state.turnEndsAt) ? state.turnEndsAt : null,
    pendingPromote: state.pendingPromote || null,
    me,
    oppPublic: opp ? {
      act: opp.act || null,
      ben: Array.isArray(opp.ben) ? opp.ben : [],
      dis: Array.isArray(opp.dis) ? opp.dis : [],
      handCount: Array.isArray(opp.hand) ? opp.hand.length : 0,
      deckCount: Array.isArray(opp.dk) ? opp.dk.length : 0,
      prizeCount: Array.isArray(opp.prz) ? opp.prz.length : 0
    } : null
  };
}
