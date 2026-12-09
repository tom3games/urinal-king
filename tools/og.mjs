import '../mute-auto.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
const ROOT = new URL('..', import.meta.url).pathname, PORT = 8873
const sv = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 2, locale: 'ja-JP' })
const p = await ctx.newPage()
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__urinalReady)
await p.evaluate(() => { window.__fast = false; urinal.startStage(2) }); await p.waitForTimeout(300)
// プレイヤーの隣の人に爆笑（隣が無ければ空きへ歩いてから）
let id = await p.evaluate(() => { const G = urinal.G, me = urinal.S.byId(G.sim, 0), o = G.sim.people.find(x => x.id && Math.abs(x.pos - me.pos) === 1); return o ? o.id : null })
if (id == null) { const to = await p.evaluate(() => { const G = urinal.G, S = urinal.S, o = S.occ(G.sim); for (const q of G.sim.people) if (q.id) for (const i of [q.pos - 1, q.pos + 1]) if (i >= 0 && i < G.sim.n && o[i] == null) return [i, q.id]; return null }); await p.evaluate(i => urinal.doWalk(i), to[0]); await p.waitForFunction(() => !urinal.G.busy); id = to[1] }
await p.evaluate(id => { window.__freeze = true; urinal.doPeek(id, 'big') }, id)
for (let k = 0; k < +(process.env.FR || 44); k++) await p.evaluate(() => urinal.dbg.step(1))
await p.waitForTimeout(150)
await p.screenshot({ path: ROOT + 'shots/og-full.png' }); console.log(JSON.stringify(await p.evaluate(() => ({ s: urinal.G.sim.people.map(x => x.type + x.pos), v: Object.values(urinal.V).map(v => v.type + ':' + Math.round(v.x) + ':' + Math.round(v.yoff) + ':' + (v.an && v.an.k)) }))))
await p.screenshot({ path: ROOT + 'shots/og-raw.png', clip: { x: 0, y: 60, width: 390, height: 520 } })
const c2 = await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
const q = await c2.newPage()
await q.setContent(`<body style="margin:0;width:1200px;height:630px;background:#2b4f57;overflow:hidden;font-family:'Hiragino Sans','Noto Sans JP',sans-serif;position:relative">
<div style="position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 79px,rgba(255,255,255,.07) 79px 81px),repeating-linear-gradient(0deg,transparent 0 79px,rgba(255,255,255,.07) 79px 81px)"></div>
<img src="data:image/png;base64,${readFileSync(ROOT + 'shots/og-raw.png').toString('base64')}" style="position:absolute;right:46px;top:34px;height:562px;border-radius:10px;box-shadow:0 14px 40px rgba(0,0,0,.5);border:6px solid #f7f3e8;transform:rotate(1.6deg)">
<div style="position:absolute;left:56px;top:92px;width:560px">
 <div style="background:#143a6b;border-radius:14px;padding:12px;box-shadow:0 8px 0 rgba(0,0,0,.3)"><div style="border:4px solid #fff;border-radius:7px;padding:20px 18px 24px;text-align:center;color:#fff"><svg viewBox="0 0 44 26" width="76" height="45"><path d="M3 22L6 6l9 8 7-12 7 12 9-8 3 16z" fill="#ffd34d" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><rect x="3" y="21" width="38" height="4" rx="1" fill="#ffd34d"/></svg><div style="font-size:56px;font-weight:900;letter-spacing:.04em;line-height:1;white-space:nowrap">URINAL KING</div></div></div>
 <div style="margin-top:34px;color:#fff;font-size:44px;font-weight:900;line-height:1.35;text-shadow:0 3px 0 #0c2547">隣を覗いて笑って、<br>1つおきに並べろ。</div>
 <div style="margin-top:22px;color:#cfe0e3;font-size:24px;font-weight:700;letter-spacing:.08em">男子トイレの配置パズル｜無料・ブラウザ</div>
</div></body>`)
await q.waitForTimeout(400)
await q.screenshot({ path: ROOT + 'og.png' })
await b.close(); sv.kill(); console.log('og ok')
