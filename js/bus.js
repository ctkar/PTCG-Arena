/* ================= UNIFIED PTCG_BUS EVENT BUS (v78) ================= */
const _ls = Object.create(null);

export const Bus = {
  on(evt, fn) {
    if (typeof fn !== 'function') return () => {};
    (_ls[evt] ||= []).push(fn);
    return () => this.off(evt, fn);
  },
  off(evt, fn) {
    const arr = _ls[evt];
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  },
  once(evt, fn) {
    const off = this.on(evt, d => { off(); fn(d); });
    return off;
  },
  emit(evt, payload) {
    const arr = _ls[evt];
    if (!arr || !arr.length) return 0;
    let hits = 0;
    for (const fn of [...arr]) {
      try { fn(payload); hits++; } catch (_) {}
    }
    return hits;
  }
};

if (typeof window !== 'undefined') window.PTCG_BUS = Bus;
