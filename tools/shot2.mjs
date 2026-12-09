import '../mute-auto.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const PORT = 8871, W = +process.argv[2] || 390, H = +process.argv[3] || 844, ST = +process.argv[4] || 0
const sv = spawn(process.execPath, ['server.mjs'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H }, locale: 'ja-JP', hasTouch: true })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__urinalReady)
await p.evaluate(s => urinal.startStage(s), ST); await p.waitForTimeout(300)
const adj = await p.evaluate(() => { const S = urinal.S, G = urinal.G; const me = S.byId(G.sim, 0); const o = G.sim.people.find(x => x.id && Math.abs(x.pos - me.pos) === 1); return o ? o.pos : -1 })
console.log('adj slot', adj)
if (adj >= 0) { const xy = await p.evaluate(i => urinal.slotXY(i), adj); await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(250); await p.screenshot({ path: `shots/sel-${W}-s${ST}.png` })
  await p.click('#bBig'); for (const t of [500, 450, 400]) { await p.waitForTimeout(t); await p.screenshot({ path: `shots/anim${t}-${W}.png` }) } }
await p.waitForTimeout(2500)
console.log(JSON.stringify(await p.evaluate(() => ({ st: urinal.G.state, pk: urinal.G.sim.peeks }))), errs, await p.evaluate(() => window.__errs))
await b.close(); sv.kill()
