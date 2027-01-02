export const MAX_DECK_ALIAS_LEN = 24;

export function cleanDeckAlias(raw) {
  return String(raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_DECK_ALIAS_LEN);
}

export function getDeckMetaEntry(deckId, deckMeta) {
  if (!deckId || !deckMeta || typeof deckMeta !== "object") return null;
  const e = deckMeta[deckId];
  return e && typeof e === "object" ? e : null;
}

export function isDeckPinned(deckId, deckMeta) {
  return Boolean(getDeckMetaEntry(deckId, deckMeta)?.pinned);
}

export function deckDisplayName(deck, deckMeta) {
  const alias = cleanDeckAlias(getDeckMetaEntry(deck?.id, deckMeta)?.alias || "");
  return alias || String(deck?.n || "未命名牌組");
}

export function sortDecksByPin(decks, deckMeta) {
  if (!Array.isArray(decks)) return [];
  return decks
    .map((d, idx) => ({ d, idx, meta: getDeckMetaEntry(d?.id, deckMeta) }))
    .sort((a, b) => {
      const ap = a.meta?.pinned ? 1 : 0;
      const bp = b.meta?.pinned ? 1 : 0;
      if (ap !== bp) return bp - ap;
      if (ap && bp) {
        const ad = (Number(b.meta?.pinnedAt) || 0) - (Number(a.meta?.pinnedAt) || 0);
        if (ad !== 0) return ad;
      }
      return a.idx - b.idx;
    })
    .map((x) => x.d);
}

export function mergeDeckMetaMap(localMap, remoteMap) {
  const out = {};
  const add = (src) => {
    if (!src || typeof src !== "object") return;
    Object.entries(src).forEach(([k, v]) => {
      if (!k || !v || typeof v !== "object") return;
      const prev = out[k];
      const vu = Number(v.updatedAt) || 0;
      const pu = prev ? (Number(prev.updatedAt) || 0) : -1;
      if (!prev || vu >= pu) {
        out[k] = {
          alias: cleanDeckAlias(v.alias || ""),
          pinned: Boolean(v.pinned),
          pinnedAt: Number(v.pinnedAt) || 0,
          updatedAt: vu
        };
      }
    });
  };
  add(localMap);
  add(remoteMap);
  return out;
}
