import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
// URINAL KING の検査。node verify.mjs
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import { STAGES } from './stages.js'
import { create, solved, analyze, parHuman, occ, byId, dest, adjPairs } from './sim.js'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = Number(process.env.VPORT || 8872)
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0; const results = []
async function t(name, fn) { process.stdout.write('.. ' + name + '\n'); try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r).slice(0, 160) : ''}`) } catch (e) { fail++; results.push(`FAIL ${name}  ${e.message.split('\n')[0]}`) } }
const expect = (c, m) => { if (!c) throw new Error(m) }
async function open(browser, opts = {}, q = '') {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  await ctx.addInitScript(() => { try { localStorage.clear() } catch (e) {}; window.__fast = true })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => p.errs.push('reqfail ' + r.url()))
  await p.goto(URL0 + q); await p.waitForFunction(() => window.__urinalReady, null, { timeout: 30000 })
  return p
}
const fit = p => p.evaluate(() => {
  const H = innerHeight, W = innerWidth, de = document.documentElement, bad = []
  if (de.scrollHeight > H + 1) bad.push('page:' + de.scrollHeight)
  if (de.scrollWidth > W + 1) bad.push('pageW:' + de.scrollWidth)
  for (const el of document.querySelectorAll('.view:not([hidden]) button,.view:not([hidden]) a,.sheet:not([hidden]) button,.sheet:not([hidden]) .card,#hud,#ctl,#sheet,#ttl,#sign,#bottomT')) {
    if (el.closest('[hidden]')) continue
    const r = el.getBoundingClientRect(); if (!r.width) continue
    if (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1) bad.push((el.id || el.className || el.tagName) + ':' + [r.left, r.top, r.right, r.bottom].map(Math.round))
  }
  return bad
})
const settle = (p, ms = 20000) => p.waitForFunction(() => !urinal.G.busy, null, { timeout: ms })
const tapSlot = async (p, i) => { const xy = await p.evaluate(i => urinal.slotXY(i), i); await p.mouse.click(xy.x, xy.y) }

// ---------- 論理（node） ----------
await t('静的: 後読みの正規表現なし・OGP・拡大止め・合成音なし・個人名なし', () => {
  const all = ['game.js', 'data.js', 'index.html', 'support.js', 'sfx.js', 'sim.js', 'art.js', 'stages.js'].map(f => readFileSync(ROOT + '/' + f, 'utf8')).join('\n')
  expect(!/\(\?<[=!]/.test(all), '後読み')
  const html = readFileSync(ROOT + '/index.html', 'utf8')
  for (const k of ['og:image', 'og:title', 'twitter:card', 'maximum-scale=1', 'user-scalable=no', 'canonical', 'ghMove']) expect(html.includes(k), k)
  expect(!/createOscillator/.test(all), '合成音')
  expect(!new RegExp(Buffer.from('dG1rNG1lbnx0b21va2l8YW5kb3VtaXp1a2k=', 'base64').toString(), 'i').test(all), '個人名')
})
await t('全ステージ: 最初は解けていない・解ける・手数の基準が表と一致', () => {
  const pars = JSON.parse(readFileSync(ROOT + '/game.js', 'utf8').match(/const PARS = (\[[^\]]*\])/)[1])
  STAGES.forEach((st, i) => { const s = create(st); expect(!solved(s), `s${i + 1} 最初から解けている`); const a = analyze(st); expect(a.par != null && !a.capped, `s${i + 1} 解けない`); expect(parHuman(st) === pars[i], `s${i + 1} par ${parHuman(st)} != ${pars[i]}`) })
  return { pars }
})
await t('端の判定: 端の便器・となり合い・1つおきの数え方', () => {
  const mk = (n, pos, need = 1) => ({ n, need, people: pos.map((p, i) => ({ id: i, type: i ? 'normal' : 'player', pos: p })), ev: 0, events: [] })
  expect(solved(mk(5, [0, 2, 4])) && !solved(mk(5, [0, 1, 4])) && !solved(mk(5, [3, 4])) && solved(mk(5, [0, 4])) && solved(mk(1, [0])), '判定')
  expect(!solved(mk(5, [0, 2], 3)), '人数不足でもクリアしている')
})
await t('行き先の規則: 逃げる向き・遠さ・空きが無い時・動かない型', () => {
  const mk = (type, pos, me) => ({ n: 6, need: 1, people: [{ id: 0, type: 'player', pos: me }, { id: 1, type, pos }, ...[]], ev: 0, events: [] })
  expect(dest(mk('normal', 3, 2), 1, 'weak') === 4 && dest(mk('normal', 3, 2), 1, 'big') === 5, 'normal')
  expect(dest(mk('timid', 3, 2), 1, 'weak') === 5 && dest(mk('timid', 3, 4), 1, 'big') === 0, 'timid')
  expect(dest(mk('cocky', 3, 2), 1, 'weak') == null && dest(mk('hot', 3, 2), 1, 'big') === 5 && dest(mk('hot', 3, 4), 1, 'big') === 0, 'cocky/hot')
  expect(dest(mk('phone', 3, 2), 1, 'big') == null, 'phone')
  expect(dest({ n: 3, need: 1, people: [{ id: 0, type: 'player', pos: 0 }, { id: 1, type: 'normal', pos: 1 }, { id: 2, type: 'normal', pos: 2 }], ev: 0, events: [] }, 1, 'weak') == null, '行き場なし')
  expect(dest(mk('normal', 3, 1), 1, 'weak') == null, 'となりでないと null')
})

const cb = await chromium.launch(MUTE_LAUNCH)
// ---------- 画面 ----------
for (const [w, h] of [[360, 640], [390, 844], [430, 932], [375, 667]]) {
  await t(`一画面に収まる ${w}x${h}（タイトル・遊び方・ステージ・遊ぶ・一時停止・結果）`, async () => {
    const p = await open(cb, { viewport: { width: w, height: h }, hasTouch: true, isMobile: true })
    const bad = []
    bad.push(...(await fit(p)).map(x => 'title ' + x))
    await p.click('#bHow'); bad.push(...(await fit(p)).map(x => 'how ' + x)); await p.click('#bHowClose')
    await p.click('#bStages'); bad.push(...(await fit(p)).map(x => 'stages ' + x)); await p.click('#bStClose')
    await p.screenshot({ path: `${ROOT}/shots/fit-${w}-title.png` })
    for (const s of [0, 4, 9]) {
      await p.evaluate(s => urinal.startStage(s), s); await p.waitForTimeout(250); bad.push(...(await fit(p)).map(x => `play${s} ` + x))
      const off = await p.evaluate(() => { const L = urinal.L, o = []; for (const id in urinal.V) { const v = urinal.V[id]; const ex = 0.17 * 3.9 * L.u * v.look.hs * Math.min(1.15, v.look.w) + 2; if (v.x - ex < 0 || v.x + ex > L.W) o.push(v.type + ':' + Math.round(v.x) + '/' + Math.round(ex)) }; return o }); if (off.length) bad.push('はみ出す人 ' + off)
      await p.screenshot({ path: `${ROOT}/shots/fit-${w}-play${s}.png` })
    }
    await p.click('#bPause'); bad.push(...(await fit(p)).map(x => 'pause ' + x)); await p.click('#bResume')
    await p.evaluate(() => urinal.startStage(0)); await p.waitForTimeout(200)
    await p.evaluate(() => { const me = urinal.S.byId(urinal.G.sim, 0), o = urinal.G.sim.people.find(x => x.id); urinal.tapSlot(o.pos) }); await p.click('#bBig'); await settle(p); await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 15000 }); await p.waitForTimeout(800)
    bad.push(...(await fit(p)).map(x => 'res ' + x)); await p.screenshot({ path: `${ROOT}/shots/fit-${w}-res.png` })
    expect(!bad.length, bad.join(' | ')); expect(!p.errs.length, p.errs.join('|')); await p.close()
  })
}
await t('X のアプリの中（?inapp=x）: 下の操作盤が下52pxに入らない', async () => {
  const p = await open(cb, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, '?inapp=x')
  await p.evaluate(() => urinal.startStage(0)); await p.waitForTimeout(250)
  const r = await p.evaluate(() => ({ ctl: document.getElementById('ctl').getBoundingClientRect().bottom, H: innerHeight }))
  expect(r.ctl <= r.H - 52 + 1, JSON.stringify(r)); await p.screenshot({ path: `${ROOT}/shots/inapp.png` }); await p.close(); return r
})

// ---------- 遊びの通し ----------
const p = await open(cb, { hasTouch: true, isMobile: true })
await t('起動時にエラーが出ない・拡大止め・OGP', async () => {
  expect(p.errs.length === 0, p.errs.join('|'))
  const r = await p.evaluate(() => { const g = new Event('gesturestart', { cancelable: true }); document.dispatchEvent(g); const w = new WheelEvent('wheel', { ctrlKey: true, deltaY: -10, bubbles: true, cancelable: true }); window.dispatchEvent(w); return { g: g.defaultPrevented, w: w.defaultPrevented, ta: getComputedStyle(document.documentElement).touchAction, us: getComputedStyle(document.body).userSelect, og: ['og:title', 'og:description', 'og:image', 'og:url'].every(k => !!document.querySelector(`meta[property="${k}"]`)) } })
  expect(r.g && r.w && r.ta === 'manipulation' && r.us === 'none' && r.og, JSON.stringify(r))
})
await t('本物の指でステージ1: となりをタップ→選択→爆笑→動く→結果（3つ判子）', async () => {
  await p.evaluate(() => urinal.startStage(0)); await p.waitForTimeout(200)
  const adj = await p.evaluate(() => { const me = urinal.S.byId(urinal.G.sim, 0); return urinal.G.sim.people.find(x => x.id).pos })
  await tapSlot(p, adj); await p.waitForTimeout(150)
  const sel = await p.evaluate(() => urinal.G.sel); expect(sel === 1, 'sel ' + sel)
  expect(await p.evaluate(() => !document.getElementById('bBig').disabled), 'ボタンが押せない')
  await p.click('#bWeak'); await settle(p)
  await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 15000 })
  const r = await p.evaluate(() => ({ stars: urinal.G.stars, hk: document.querySelectorAll('.hk.on').length, ledger: document.getElementById('ledger').textContent }))
  expect(r.stars === 3 && r.hk === 3, JSON.stringify(r)); return r
})
await t('ステージ1以外の通し: 計画どおりに操作して全ステージをクリア（本物のタップ・出来事は早送り）', async () => {
  const { plan } = await import('./sim.js')
  const out = []
  for (let st = 0; st < STAGES.length; st++) {
    await p.evaluate(s => urinal.startStage(s), st); await p.waitForTimeout(150)
    let guard = 0
    while (guard++ < 60) {
      const state = await p.evaluate(() => urinal.G.state); if (state === 'res') break
      const sim = await p.evaluate(() => JSON.parse(JSON.stringify(urinal.G.sim)))
      const pl = plan(sim); expect(pl, `s${st + 1} 計画なし`)
      const a = pl[0]
      if (a.t === 'fire') { // 出来事を待つ（時間を進める）
        for (let k = 0; k < 40; k++) { await p.evaluate(() => urinal.dbg.step(120)); await settle(p); const ev = await p.evaluate(() => urinal.G.sim.ev); if (ev !== sim.ev) break }
        continue
      }
      if (a.t === 'walk') { await tapSlot(p, a.to) } else { const pos = sim.people.find(x => x.id === a.id).pos; await tapSlot(p, pos); await p.click(a.lv === 'big' ? '#bBig' : '#bWeak') }
      await settle(p)
      await p.waitForTimeout(30)
    }
    const r = await p.evaluate(() => ({ s: urinal.G.state, stars: urinal.G.stars, pk: urinal.G.sim.peeks, mv: urinal.G.sim.moves })); expect(r.s === 'res' || (await p.evaluate(() => urinal.G.state === 'clear')), `s${st + 1} クリアできない ${JSON.stringify(r)}`); out.push(`${st + 1}:${r.stars}`)
    await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 15000 })
  }
  expect(!p.errs.length, p.errs.join('|')); return out.join(' ')
})
await t('何もしない通し: 時間だけ進めても勝手にクリアしない・人が重ならない・見た目と盤面が一致', async () => {
  for (const st of [0, 4, 5, 6, 7, 8, 9]) {
    await p.evaluate(s => urinal.startStage(s), st)
    for (let k = 0; k < 60; k++) { await p.evaluate(() => urinal.dbg.step(120)); await settle(p) }
    const r = await p.evaluate(() => { const G = urinal.G, o = G.sim.people.map(x => x.pos); return { st: G.state, uniq: new Set(o).size === o.length, vs: Object.keys(urinal.V).map(Number).sort().join() === G.sim.people.map(x => x.id).sort().join(), ev: G.sim.ev, n: G.sim.people.length } })
    expect(r.uniq && r.vs, `s${st + 1} ${JSON.stringify(r)}`)
    expect(r.st === 'play' || r.st === 'res', `s${st + 1} state ${r.st}`)
    if (r.st === 'res') await p.evaluate(() => urinal.toTitle())
  }
})
await t('でたらめに押し続ける: 重なり・停止・例外が出ない（各ステージ60手）', async () => {
  for (let st = 0; st < STAGES.length; st++) {
    await p.evaluate(s => urinal.startStage(s), st)
    for (let k = 0; k < 60; k++) {
      const st2 = await p.evaluate(() => urinal.G.state); if (st2 === 'res') break
      const a = await p.evaluate(() => { const G = urinal.G, S = urinal.S, me = S.byId(G.sim, 0), o = S.occ(G.sim), acts = []; for (let i = 0; i < G.sim.n; i++) if (o[i] == null) acts.push(['w', i]); for (const q of G.sim.people) if (q.id && Math.abs(q.pos - me.pos) === 1) { acts.push(['p', q.id, 'weak']); acts.push(['p', q.id, 'big']) }; const a = acts[Math.floor(Math.random() * acts.length)]; if (a[0] === 'w') urinal.doWalk(a[1]); else urinal.doPeek(a[1], a[2]); if (Math.random() < 0.2) urinal.dbg.step(300); return a })
      await settle(p)
    }
    const r = await p.evaluate(() => { const G = urinal.G, o = G.sim.people.map(x => x.pos); return { uniq: new Set(o).size === o.length, vs: Object.keys(urinal.V).map(Number).sort().join() === G.sim.people.map(x => x.id).sort().join() } })
    expect(r.uniq && r.vs, `s${st + 1} ${JSON.stringify(r)}`)
  }
  expect(!p.errs.length, p.errs.join('|'))
})
await t('戻す: 盤面・見た目が元に戻る。一時停止で時間が止まる', async () => {
  await p.evaluate(() => urinal.startStage(2)); await p.waitForTimeout(150)
  const before = await p.evaluate(() => JSON.stringify(urinal.G.sim.people.map(x => x.pos)))
  await p.evaluate(() => { const me = urinal.S.byId(urinal.G.sim, 0); const o = urinal.G.sim.people.find(x => x.id && Math.abs(x.pos - me.pos) === 1); if (o) urinal.doPeek(o.id, 'weak'); else urinal.doWalk(urinal.S.occ(urinal.G.sim).findIndex(x => x == null)) })
  await settle(p); await p.click('#bUndo'); await p.waitForTimeout(100)
  const after = await p.evaluate(() => JSON.stringify(urinal.G.sim.people.map(x => x.pos)) + '|' + Object.values(urinal.V).map(v => v.slot).join())
  expect(after.startsWith(before), before + ' ' + after)
  await p.click('#bPause'); const g0 = await p.evaluate(() => urinal.G.gt); await p.waitForTimeout(500); const g1 = await p.evaluate(() => urinal.G.gt); expect(g0 === g1, 'gt が進んだ'); await p.click('#bResume')
})
await t('入退場: 予告→退場→入場。入場は誰かの隣を避ける（ふつうの客）／ドアに近い空き（図々しい客）', async () => {
  await p.evaluate(() => urinal.startStage(5)); await p.waitForTimeout(150)
  await p.evaluate(() => urinal.dbg.step(60 * 30)); const w = await p.evaluate(() => ({ door: document.getElementById('door').classList.contains('on'), ev: urinal.G.sim.ev }))
  for (let k = 0; k < 40; k++) { await p.evaluate(() => urinal.dbg.step(120)); await settle(p); if ((await p.evaluate(() => urinal.G.sim.ev)) >= 2) break }
  const r = await p.evaluate(() => { const s = urinal.G.sim, e = s.events[1], x = s.people.find(q => q.id === e.id); return { ev: s.ev, entered: !!x, adjOk: x ? !urinal.S.adjPairs(s).some(pp => pp.includes(x.pos) && urinal.S.occ(s)[pp[0]] === x.id || false) : false, v: !!urinal.V[e.id] } })
  expect(r.ev >= 2 && r.entered && r.v, JSON.stringify(r)); return { w, r }
})
await t('日本語・英語の切替で画面の文言が変わる・保存される', async () => {
  await p.evaluate(() => urinal.toTitle()); await p.waitForTimeout(150)
  const ja = await p.evaluate(() => document.getElementById('bStart').textContent)
  await p.click('#bLang'); const en = await p.evaluate(() => document.getElementById('bStart').textContent)
  expect(ja === 'はじめる' && en === 'Start', ja + en)
  await p.evaluate(() => urinal.startStage(0)); const w = await p.evaluate(() => document.getElementById('bWeak').textContent); expect(/Smirk/.test(w), w)
  await p.screenshot({ path: `${ROOT}/shots/en-play.png` })
  await p.evaluate(() => urinal.toTitle()); await p.click('#bLang')
})
await t('音: 笑うと音が呼ばれる・実際は無音（muteOk）・ループが鳴る', async () => {
  await p.evaluate(() => urinal.startStage(0)); await p.waitForTimeout(150)
  const adj = await p.evaluate(() => urinal.G.sim.people.find(x => x.id).pos); await tapSlot(p, adj)
  const r0 = await p.evaluate(() => ({ fufu: Snd.played.fufu || 0, haha: Snd.played.haha || 0 }))
  await p.click('#bWeak'); await settle(p)
  const r = await p.evaluate(r0 => ({ fufu: (Snd.played.fufu || 0) - r0.fufu, haha: (Snd.played.haha || 0) - r0.haha, mute: window.__muteOk(), loops: Snd.playing().length }), r0)
  expect(r.fufu >= 1 && r.haha === 0 && r.mute, 'ニヤッは含み笑いだけ ' + JSON.stringify(r))
  const btn = await p.evaluate(() => [...document.querySelectorAll('#bWeak,#bBig')].map(b => ({ svg: b.querySelectorAll('svg.face').length, small: b.querySelectorAll('small').length, t: b.textContent.trim() })))
  expect(btn.every(b => b.svg === 1 && b.small === 0) && btn[0].t === 'ニヤッ' && btn[1].t === '爆笑', 'ボタンは顔の絵と名前だけ ' + JSON.stringify(btn)); return r
})
await t('結果の画像が作られる（共有）', async () => { const n = await p.evaluate(() => window.__shot || 0); expect(n > 20000, 'shot ' + n); return n })
await t('エラーが出ない（通し全体）', async () => { expect(p.errs.length === 0, p.errs.join('|')) })
await p.close(); await cb.close()
// ---------- WebKit ----------
const wb = await webkit.launch(), wp = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
await t('WebKit: 2本指の touchmove を止める', async () => { const r = await wp.evaluate(() => { const e = new Event('touchmove', { cancelable: true, bubbles: true }); Object.defineProperty(e, 'touches', { value: [{}, {}] }); document.body.dispatchEvent(e); return e.defaultPrevented }); expect(r, r) })
await t('WebKit: タイトルから結果まで通す・無音・エラーなし', async () => {
  await wp.click('#bStart'); await wp.waitForTimeout(300)
  const adj = await wp.evaluate(() => urinal.G.sim.people.find(x => x.id).pos); await tapSlot(wp, adj); await wp.click('#bBig'); await settle(wp)
  await wp.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 20000 })
  const m = await wp.evaluate(() => window.__muteOk()); expect(m, 'muteOk')
  expect((await fit(wp)).length === 0, (await fit(wp)).join()); expect(wp.errs.length === 0, wp.errs.join('|'))
  await wp.screenshot({ path: `${ROOT}/shots/webkit-res.png` })
})
await wb.close(); server.kill()
console.log(results.join('\n')); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
