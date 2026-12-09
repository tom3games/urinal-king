// ノードだけで全ステージを bot が解く。普通の bot と、人っぽく間違える bot（25%でランダム・出来事は数手ごとに起きる）
import { STAGES } from '../stages.js'
import { create, plan, solved, clone, peek, walk, fire, canFire, nextEvent, occ, byId, dest, analyze } from '../sim.js'
let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
function randomAction(s) {
  const me = byId(s, 0), o = occ(s), acts = []
  for (let i = 0; i < s.n; i++) if (o[i] == null) acts.push({ t: 'walk', to: i })
  for (const p of s.people) if (p.id && Math.abs(p.pos - me.pos) === 1) for (const lv of ['weak', 'big']) acts.push({ t: 'peek', id: p.id, lv })
  return acts[Math.floor(rnd() * acts.length)]
}
const apply = (s, a) => { if (a.t === 'walk') walk(s, a.to); else if (a.t === 'peek') peek(s, a.id, a.lv); else if (a.t === 'fire') fire(s) }
let bad = 0
STAGES.forEach((st, i) => {
  const r = analyze(st); const par = r.par
  // 普通の bot
  let s = create(st), steps = 0, p
  while (!solved(s) && steps < 60) { p = plan(s); if (!p) break; apply(s, p[0]); steps++ }
  const ok1 = solved(s)
  // 間違える bot（40回）
  let okN = 0, tot = 0, hist = []
  for (let k = 0; k < 40; k++) {
    let t = create(st), n = 0, acts = 0
    while (!solved(t) && n < 70) {
      n++
      if (n % 4 === 0 && canFire(t)) { fire(t); continue }
      let a = rnd() < 0.25 ? randomAction(t) : null
      if (!a) { const pp = plan(t, 60000); if (!pp) break; a = pp[0] }
      if (a.t === 'fire') { if (canFire(t)) fire(t); continue }
      apply(t, a); acts++
    }
    if (solved(t)) { okN++; tot += t.peeks + t.moves }
  }
  console.log(`stage ${i + 1}: par ${par} bot ${ok1 ? 'ok' : 'NG'} 手数${s.peeks + s.moves} / 間違える bot ${okN}/40 平均手数 ${okN ? (tot / okN).toFixed(1) : '-'}`)
  if (!ok1 || par == null || okN < 36) bad++
})
console.log(bad ? 'NG ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0)
