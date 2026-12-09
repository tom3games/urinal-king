// 盤面の本体。DOM なし（ブラウザと node の検査で同じものを回す）
// 便器は 0..n-1 の横一列。ドア（入口）は右端。人は pos を持つ。player は id 0。
export const TYPES = {
  timid:  { weak: 2, big: 4 },    // 気弱
  normal: { weak: 1, big: 2 },    // 一般
  cocky:  { weak: 0, big: 2 },    // 自信満々
  hot:    { weak: 1, big: 99 },   // 短気（爆笑で怒って一番はしへ）
  phone:  { weak: 0, big: 0 },    // スマホ男（笑っても動かない。時間で帰る）
  muscle: { weak: 0, big: 1 },    // 筋肉
  king:   { weak: 0, big: 2 },    // 王様（最後の客。マント）
  rage:   { weak: 1, big: 2 },    // ブチ切れ男（動きは一般と同じ。覗かれるたびに怒りがたまり、限界を超えるとゲームオーバー）
}
export const TYPE_ORDER = ['timid', 'normal', 'cocky', 'hot', 'phone', 'muscle', 'king', 'rage']
// ブチ切れ男の怒り。ニヤッ+1・爆笑+2。合計が RAGE_MAX を超える覗き方をするとブチ切れ（s.dead に本人の id が入り、その盤面は負け）
export const RAGE_MAX = 3
export const ANGER = { weak: 1, big: 2 }

export function create(stage) {
  const people = [{ id: 0, type: 'player', pos: stage.player }]
  stage.npcs.forEach((q, i) => people.push({ id: i + 1, type: q.type, pos: q.pos }))
  return { n: stage.n, need: stage.need, people, ev: 0, events: stage.events || [], moves: 0, peeks: 0, big: 0 }
}
export const clone = s => ({ ...s, people: s.people.map(p => ({ ...p })) })
export const byId = (s, id) => s.people.find(p => p.id === id)
export function occ(s) { const a = new Array(s.n).fill(null); for (const p of s.people) a[p.pos] = p.id; return a }
export function adjPairs(s) { const o = occ(s), r = []; for (let i = 0; i + 1 < s.n; i++) if (o[i] != null && o[i + 1] != null) r.push([i, i + 1]); return r }
export const solved = s => s.people.length >= s.need && adjPairs(s).length === 0

// peek の行き先。無ければ null（動けない）
export function dest(s, id, level) {
  const me = byId(s, 0), t = byId(s, id)
  if (!t || Math.abs(t.pos - me.pos) !== 1) return null
  const dir = Math.sign(t.pos - me.pos), step = TYPES[t.type][level], o = occ(s)
  if (!step) return null
  // 逃げる向きはプレイヤーと反対。そちらに空きが無ければ反対側（プレイヤーの向こう）へ
  for (const dd of [dir, -dir]) for (let d = Math.min(step, s.n); d >= 1; d--) { const x = t.pos + dd * d; if (x < 0 || x >= s.n) continue; if (o[x] == null) return x }
  return null
}
export function peek(s, id, level) {
  const x = dest(s, id, level); s.peeks++; if (level === 'big') s.big++
  const rg = byId(s, id)
  if (rg && rg.type === 'rage') { rg.rage = (rg.rage || 0) + ANGER[level]; if (rg.rage > RAGE_MAX) { s.dead = id; return { moved: false, burst: true, from: rg.pos, to: null } } }
  if (x == null) return { moved: false, from: byId(s, id).pos, to: null }
  const t = byId(s, id), from = t.pos; t.pos = x; return { moved: true, from, to: x }
}
export function walk(s, to) { const me = byId(s, 0); if (!Number.isInteger(to) || to < 0 || to >= s.n || occ(s)[to] != null || to === me.pos) return false; me.pos = to; s.moves++; return true }

// 入場の行き先。ふつうの客は誰ともとなり合わない空きのうち一番ドアに近い所、ずうずうしい客はドアに一番近い空き
export function entrySlot(s, ev) {
  const o = occ(s)
  for (let i = s.n - 1; i >= 0; i--) {
    if (o[i] != null) continue
    if (ev.pol === 'ky') return i
    if ((i > 0 && o[i - 1] != null) || (i + 1 < s.n && o[i + 1] != null)) continue
    return i
  }
  return -1
}
export function nextEvent(s) { return s.events[s.ev] || null }
// 次の出来事を起こせるか（入場は空きが無いと待つ）
export function canFire(s) {
  const e = nextEvent(s); if (!e) return false
  if (e.kind === 'enter') return entrySlot(s, e) >= 0
  return true
}
export function fire(s) {
  const e = nextEvent(s); s.ev++
  if (e.kind === 'exit') { const i = s.people.findIndex(p => p.id === e.id); if (i > 0) { s.people.splice(i, 1); return { ev: e, ok: true } } return { ev: e, ok: false } }
  const x = entrySlot(s, e); s.people.push({ id: e.id, type: e.type, pos: x }); return { ev: e, ok: true, slot: x }
}

// ---- 解けるかの全探索（検査用） ----
const key = s => s.people.map(p => p.id + ':' + p.pos + (p.rage ? 'r' + p.rage : '')).sort().join(',') + '|' + s.ev
export function analyze(stage, cap = 400000) {
  const s0 = create(stage), seen = new Map(), q = [], rev = new Map()
  seen.set(key(s0), { d: 0, s: s0 }); q.push(s0)
  const succ = s => {
    const out = [], me = byId(s, 0), o = occ(s)
    for (let i = 0; i < s.n; i++) if (o[i] == null) { const c = clone(s); walk(c, i); out.push(c) }
    for (const p of s.people) if (p.id) for (const lv of ['weak', 'big']) { if (Math.abs(p.pos - me.pos) !== 1) continue; if (dest(s, p.id, lv) == null) continue; const c = clone(s); peek(c, p.id, lv); if (!c.dead) out.push(c) }
    if (canFire(s)) { const c = clone(s); fire(c); out.push(c) }
    return out
  }
  const solvedKeys = []
  let head = 0, par = null
  while (head < q.length) {
    if (seen.size > cap) break
    const s = q[head++], k = key(s), d = seen.get(k).d
    if (solved(s)) { solvedKeys.push(k); if (par == null) par = d; continue }
    for (const c of succ(s)) {
      const ck = key(c)
      if (!rev.has(ck)) rev.set(ck, []); rev.get(ck).push(k)
      if (!seen.has(ck)) { seen.set(ck, { d: d + 1, s: c }); q.push(c) }
    }
  }
  // 逆向きにたどって「解ける」状態を印づけ
  const good = new Set(solvedKeys), st = [...solvedKeys]
  while (st.length) { const k = st.pop(); for (const f of rev.get(k) || []) if (!good.has(f)) { good.add(f); st.push(f) } }
  const dead = []; for (const [k, v] of seen) if (!good.has(k)) dead.push(v.s)
  return { states: seen.size, par, solvedN: solvedKeys.length, dead: dead.length, deadEx: dead[0] || null, capped: seen.size > cap }
}

// 現在の盤面から、解ける最短の手順（人の操作と出来事）。'fire' は出来事が起きるのを待つこと
export function plan(s0, cap = 200000) {
  const succ = s => {
    const out = [], me = byId(s, 0), o = occ(s)
    for (let i = 0; i < s.n; i++) if (o[i] == null) { const c = clone(s); walk(c, i); out.push([c, { t: 'walk', to: i }]) }
    for (const p of s.people) if (p.id) for (const lv of ['weak', 'big']) { if (Math.abs(p.pos - me.pos) !== 1 || dest(s, p.id, lv) == null) continue; const c = clone(s); peek(c, p.id, lv); if (!c.dead) out.push([c, { t: 'peek', id: p.id, lv }]) }
    if (canFire(s)) { const c = clone(s); fire(c); out.push([c, { t: 'fire' }]) }
    return out
  }
  const seen = new Map([[key(s0), null]]), q = [[s0, key(s0)]]
  if (solved(s0)) return []
  for (let h = 0; h < q.length && seen.size < cap; h++) {
    const [s, k] = q[h]
    for (const [c, a] of succ(s)) {
      const ck = key(c); if (seen.has(ck)) continue
      seen.set(ck, { from: k, a }); if (solved(c)) { const path = []; let x = ck; while (seen.get(x)) { path.unshift(seen.get(x).a); x = seen.get(x).from } return path }
      q.push([c, ck])
    }
  }
  return null
}

// 人の手数（歩く・覗く）だけを数えた最短。出来事は無料で好きな時に起きる扱い
export function parHuman(stage, cap = 400000) {
  const s0 = create(stage), dist = new Map([[key(s0), 0]]), dq = [[s0, 0]]
  let best = null
  while (dq.length && dist.size < cap) {
    const [s, d] = dq.shift(), k = key(s); if (dist.get(k) < d) continue
    if (solved(s)) { if (best == null || d < best) best = d; continue }
    if (best != null && d >= best) continue
    const me = byId(s, 0), o = occ(s)
    const go = (c, w) => { const ck = key(c), nd = d + w; if (dist.has(ck) && dist.get(ck) <= nd) return; dist.set(ck, nd); if (w === 0) dq.unshift([c, nd]); else dq.push([c, nd]) }
    if (canFire(s)) { const c = clone(s); fire(c); go(c, 0) }
    for (let i = 0; i < s.n; i++) if (o[i] == null) { const c = clone(s); walk(c, i); go(c, 1) }
    for (const p of s.people) if (p.id && Math.abs(p.pos - me.pos) === 1) for (const lv of ['weak', 'big']) if (dest(s, p.id, lv) != null) { const c = clone(s); peek(c, p.id, lv); if (!c.dead) go(c, 1) }
  }
  return best
}
