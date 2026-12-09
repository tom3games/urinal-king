import { analyze, solved, create, adjPairs, parHuman } from './sim.js'
const ev = {
  none: () => [],
  exit1: t => [{ t, kind: 'exit', id: 1 }],
}
const specs = [
 { n:5, need:2, types:['normal'], ev:[], par:[1,1] },
 { n:5, need:3, types:['normal','normal'], ev:[], par:[2,3] },
 { n:6, need:3, types:['timid','normal'], ev:[], par:[2,4] },
 { n:6, need:3, types:['cocky','normal'], ev:[], par:[3,5] },
 { n:7, need:4, types:['hot','timid','normal'], ev:[], par:[4,7] },
 { n:7, need:4, types:['phone','normal','timid'], ev:[{t:40,kind:'exit',id:1},{t:44,kind:'enter',id:20,type:'normal',pol:'polite'}], par:[3,9] },
 { n:8, need:4, types:['muscle','cocky','timid'], ev:[], par:[3,10] },
 { n:8, need:4, types:['normal','hot','timid'], ev:[{t:35,kind:'exit',id:1},{t:39,kind:'enter',id:20,type:'timid',pol:"polite"}], par:[3,9] },
 { n:8, need:4, types:['phone','cocky','muscle'], ev:[{t:40,kind:'exit',id:1},{t:44,kind:'enter',id:20,type:'normal',pol:'ky'}], par:[5,9] },
 { n:8, need:4, types:['muscle','hot','timid'], ev:[{t:45,kind:'exit',id:3},{t:49,kind:'enter',id:20,type:'king',pol:'ky'}], par:[6,10] },
 { n:7, need:4, types:['rage','normal','timid'], ev:[], par:[4,6] },
 { n:8, need:4, types:['rage','cocky','timid'], ev:[{t:40,kind:'exit',id:3},{t:44,kind:'enter',id:20,type:'normal',pol:'ky'}], par:[6,9] },
 // 13〜20（v=6）。後半の難しい面。採った盤面は stages.js。2回の退場入場（17）は解析の状態が増えるので analyze の cap を 300000 に上げて探した。par は 12（7）より少し上の 9〜10
 { n:8, need:4, types:['king','rage','timid'], ev:[], par:[7,9] },
 { n:8, need:4, types:['phone','rage','cocky'], ev:[{t:40,kind:'exit',id:1},{t:44,kind:'enter',id:21,type:'normal',pol:'ky'}], par:[7,10] },
 { n:8, need:4, types:['muscle','rage','hot'], ev:[{t:40,kind:'exit',id:3},{t:44,kind:'enter',id:23,type:'timid',pol:'polite'}], par:[7,10] },
 { n:8, need:4, types:['muscle','cocky','phone'], ev:[{t:35,kind:'exit',id:1},{t:39,kind:'enter',id:21,type:'normal',pol:'ky'}], par:[7,12] },
 { n:8, need:4, types:['timid','cocky','muscle','normal'], ev:[{t:35,kind:'exit',id:1},{t:39,kind:'enter',id:21,type:'normal',pol:'polite'},{t:60,kind:'exit',id:3},{t:64,kind:'enter',id:23,type:'timid',pol:'polite'}], par:[4,10] },
 { n:8, need:4, types:['hot','muscle','cocky'], ev:[{t:35,kind:'exit',id:1},{t:39,kind:'enter',id:21,type:'normal',pol:'ky'}], par:[7,10] },
 { n:8, need:4, types:['rage','phone','king'], ev:[{t:40,kind:'exit',id:1},{t:44,kind:'enter',id:21,type:'timid',pol:'ky'}], par:[8,12] },
 { n:8, need:4, types:['king','rage','muscle'], ev:[{t:40,kind:'exit',id:2},{t:44,kind:'enter',id:22,type:'cocky',pol:'ky'}], par:[8,11] },
]
let seed = +(process.env.SEED || 7); const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
const only = process.argv[2] ? +process.argv[2] - 1 : null
specs.forEach((sp, i) => {
  if (only != null && only !== i) return
  let best = null
  for (let k = 0; k < 1500; k++) {
    const slots = [...Array(sp.n).keys()]; for (let j = slots.length - 1; j > 0; j--) { const r = Math.floor(rnd() * (j + 1)); [slots[j], slots[r]] = [slots[r], slots[j]] }
    const st = { n: sp.n, need: sp.need, player: slots[0], npcs: sp.types.map((t, j) => ({ type: t, pos: slots[j + 1] })), events: sp.ev }
    const s0 = create(st); if (solved(s0)) continue
    if (adjPairs(s0).length < 1) continue
    const r = analyze(st, 40000); if (r.par == null || r.capped) continue; r.par = parHuman(st, 40000); if (r.par == null || r.par < sp.par[0] || r.par > sp.par[1]) continue
    if (process.env.MAXDEAD && r.dead / r.states > +process.env.MAXDEAD) continue; const score = (r.dead / r.states < 0.02 ? 100 : 0) + r.par - 20 * r.dead / r.states
    if (!best || score > best.score) best = { score, st, par: r.par, dead: r.dead, states: r.states }
  }
  if (best) console.log('S'+(i+1)+'='+JSON.stringify({n:sp.n,need:sp.need,player:best.st.player,npcs:best.st.npcs,events:sp.ev}));console.log(i + 1, best ? JSON.stringify({ par: best.par, dead: best.dead, states: best.states, player: best.st.player, npcs: best.st.npcs.map(q => q.type[0] + q.pos).join(' ') }) : 'none')
})
