import '../mute-auto.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const PORT = 8871
const sv = spawn(process.execPath, ['server.mjs'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch(); const W = +process.argv[2] || 390, H = +process.argv[3] || 844
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'ja-JP' })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.goto(`http://localhost:${PORT}/?dev=1`); await p.waitForFunction(() => window.__urinalReady, null, { timeout: 15000 }).catch(() => {})
await p.waitForTimeout(1500)
await p.screenshot({ path: `shots/title-${W}.png` })
const stage = +(process.argv[4] || 0)
await p.evaluate(s => urinal.startStage(s), stage); await p.waitForTimeout(500)
await p.screenshot({ path: `shots/play-${W}-s${stage}.png` })
console.log('errs', errs, await p.evaluate(() => window.__errs))
await b.close(); sv.kill()
