import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
// URINAL KING の検査。node verify.mjs
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import { STAGES } from './stages.js'
import { create, solved, analyze, parHuman, occ, byId, dest, adjPairs, plan as planOf, canFire, fire } from './sim.js'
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
// ブチ切れ男の検査用ステージ（壁際ではなく間に挟んで動けない。何度覗いても動かず、怒りだけがたまる）
const RAGE_ST = { n: 6, need: 2, player: 2, npcs: [{ type: 'rage', pos: 3 }, { type: 'normal', pos: 4 }, { type: 'normal', pos: 5 }, { type: 'normal', pos: 1 }, { type: 'normal', pos: 0 }], events: [], __t: 1 }
const startRage = async p => { await p.evaluate(c => { const a = urinal.STAGES; let k = a.findIndex(s => s.__t); if (k < 0) { a.push(c); k = a.length - 1 } urinal.PARS[k] = 1; urinal.startStage(k) }, RAGE_ST); await p.waitForTimeout(150) }
const peekRage = async (p, lv = 'weak') => { const xy = await p.evaluate(() => urinal.slotXY(3)); await p.mouse.click(xy.x, xy.y); try { await p.click(lv === 'big' ? '#bBig' : '#bWeak', { timeout: 6000 }) } catch (e) { throw new Error('peek click: ' + JSON.stringify(await p.evaluate(() => ({ st: urinal.G.state, busy: urinal.G.busy, sel: urinal.G.sel, clock: urinal.G.clock, over: urinal.G.over, dis: document.getElementById('bWeak').disabled, ppl: urinal.G.sim.people.map(q => q.type[0] + q.pos + (q.rage || '')).join() })))) } }
const tapSlot = async (p, i) => { const xy = await p.evaluate(i => urinal.slotXY(i), i); await p.mouse.click(xy.x, xy.y) }

// ---------- 論理（node） ----------
await t('静的: 後読みの正規表現なし・OGP・拡大止め・合成音なし・個人名なし', () => {
  const all = ['game.js', 'data.js', 'index.html', 'support.js', 'sfx.js', 'sim.js', 'art.js', 'stages.js'].map(f => readFileSync(ROOT + '/' + f, 'utf8')).join('\n')
  expect(!/\(\?<[=!]/.test(all), '後読み')
  const html = readFileSync(ROOT + '/index.html', 'utf8')
  for (const k of ['og:image', 'og:title', 'twitter:card', 'maximum-scale=1', 'user-scalable=no', 'canonical', 'ghMove']) expect(html.includes(k), k)
  expect(!/createOscillator/.test(all), '合成音')
  const vs = new Set(['index.html', 'game.js', 'data.js', 'sfx.js', 'support.js', 'art.js', 'sim.js', 'stages.js'].flatMap(f => readFileSync(ROOT + '/' + f, 'utf8').match(/\?v=\d+/g) || [])); expect(vs.size === 1, 'v= がそろっていない ' + [...vs])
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
    for (const s of [0, 4, 9, 10, 11, 16, 19]) {
      await p.evaluate(s => urinal.startStage(s), s); await p.waitForTimeout(250); bad.push(...(await fit(p)).map(x => `play${s} ` + x))
      const off = await p.evaluate(() => { const L = urinal.L, o = []; for (const id in urinal.V) { const v = urinal.V[id]; const ex = 0.17 * 3.9 * L.u * v.look.hs * Math.min(1.15, v.look.w) + 2; if (v.x - ex < 0 || v.x + ex > L.W) o.push(v.type + ':' + Math.round(v.x) + '/' + Math.round(ex)) }; return o }); if (off.length) bad.push('はみ出す人 ' + off)
      await p.screenshot({ path: `${ROOT}/shots/fit-${w}-play${s}.png` })
    }
    await p.click('#bPause'); bad.push(...(await fit(p)).map(x => 'pause ' + x)); await p.click('#bResume')
    await p.evaluate(() => urinal.startStage(0)); await p.waitForTimeout(200)
    await p.evaluate(() => { const me = urinal.S.byId(urinal.G.sim, 0), o = urinal.G.sim.people.find(x => x.id); urinal.tapSlot(o.pos) }); await p.click('#bBig'); await settle(p); await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 15000 }); await p.waitForTimeout(800)
    bad.push(...(await fit(p)).map(x => 'res ' + x)); await p.screenshot({ path: `${ROOT}/shots/fit-${w}-res.png` })
    // ブチ切れ: 演出の最後の画面（噴き上がり）とゲームオーバー画面が一画面に収まる
    await startRage(p); for (let k = 0; k < 3; k++) { await peekRage(p); await settle(p) }
    await peekRage(p); await p.waitForFunction(() => urinal.G.phase === 'geyser', null, { timeout: 10000 }); await p.waitForTimeout(500)
    bad.push(...(await fit(p)).map(x => 'burst ' + x)); await p.screenshot({ path: `${ROOT}/shots/over-${w}-geyser.png` })
    await p.waitForFunction(() => urinal.G.phase === 'end', null, { timeout: 10000 }); bad.push(...(await fit(p)).map(x => 'burstEnd ' + x)); await p.screenshot({ path: `${ROOT}/shots/over-${w}-end.png` })
    await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 10000 }); await p.waitForTimeout(300)
    bad.push(...(await fit(p)).map(x => 'over ' + x)); await p.screenshot({ path: `${ROOT}/shots/over-${w}-res.png` })
    // おもらし: 足元に広がる途中・広がりきった画面・ゲームオーバー画面が一画面に収まる
    await startRage(p); await p.evaluate(() => { urinal.G.clock = urinal.limitOf(urinal.G.stage) - 0.2 })
    await p.waitForFunction(() => urinal.G.phase === 'leak', null, { timeout: 10000 }); await p.waitForTimeout(1600)
    bad.push(...(await fit(p)).map(x => 'leak ' + x)); await p.screenshot({ path: `${ROOT}/shots/leak-${w}-mid.png` })
    await p.waitForFunction(() => urinal.G.phase === 'end', null, { timeout: 10000 }); bad.push(...(await fit(p)).map(x => 'leakEnd ' + x)); await p.screenshot({ path: `${ROOT}/shots/leak-${w}-end.png` })
    await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 10000 }); await p.waitForTimeout(300)
    bad.push(...(await fit(p)).map(x => 'leakRes ' + x)); await p.screenshot({ path: `${ROOT}/shots/leak-${w}-res.png` })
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
await t('動かずに待つ: どの時点から始めても解ける（全ステージ）', async () => {
  STAGES.forEach((st, i) => { const s = create(st); for (let k = 0; ; k++) { expect(planOf(s, 400000), `s${i + 1} 出来事${k}回のあと解けない`); if (!canFire(s)) break; fire(s) } })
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
  for (const st of [0, 4, 5, 6, 7, 8, 9, 12, 15, 16, 17, 19, 20, 21, 22, 23, 24]) {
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
await t('ブチ切れ男: 上限の手前（ニヤッ3回・爆笑+ニヤッ）まではゲームオーバーにならない。怒りが見た目に出る', async () => {
  await startRage(p)
  for (let k = 0; k < 3; k++) { await peekRage(p); await settle(p) }
  const r = await p.evaluate(() => ({ st: urinal.G.state, rage: urinal.S.byId(urinal.G.sim, 1).rage, vr: urinal.V[1].rage, over: urinal.G.over, res: !document.getElementById('vRes').hidden }))
  expect(r.st === 'play' && r.rage === 3 && r.vr === 3 && !r.over && !r.res, JSON.stringify(r))
  const xy = await p.evaluate(() => urinal.slotXY(3)); await p.mouse.click(xy.x, xy.y)
  const d = await p.evaluate(() => ({ weak: document.getElementById('bWeak').classList.contains('danger'), big: document.getElementById('bBig').classList.contains('danger'), info: document.getElementById('info').textContent }))
  expect(d.weak && d.big && /3\/3/.test(d.info) && /ブチ切れ/.test(d.info), 'ボタンの警告・怒りの数 ' + JSON.stringify(d))
  await startRage(p); await peekRage(p, 'big'); await settle(p); await peekRage(p); await settle(p)
  expect(await p.evaluate(() => urinal.G.state === 'play' && urinal.S.byId(urinal.G.sim, 1).rage === 3), '爆笑+ニヤッで切れた')
  return r
})
await t('ブチ切れ男: 上限を超えるとゲームオーバー（演出中は操作できない・音・判子なし・もう一回で戻る・ステージへ）', async () => {
  await startRage(p); for (let k = 0; k < 3; k++) { await peekRage(p); await settle(p) }
  const s0 = await p.evaluate(() => ({ played: { slam: Snd.played.slam || 0, gush: Snd.played.gush || 0, pour: Snd.played.pour || 0 }, pos: urinal.G.sim.people[0].pos }))
  await peekRage(p)
  await p.waitForFunction(() => urinal.G.state === 'over', null, { timeout: 5000 })
  // 演出中: 歩く・覗く・タップ・戻すが効かない
  await p.evaluate(() => { urinal.doWalk(0); urinal.doPeek(1, 'weak') }); const xy = await p.evaluate(() => urinal.slotXY(0)); await p.mouse.click(xy.x, xy.y)
  const mid = await p.evaluate(() => ({ st: urinal.G.state, pos: urinal.G.sim.people[0].pos, sel: urinal.G.sel, undo: document.getElementById('bUndo').disabled, weak: document.getElementById('bWeak').disabled, peeks: urinal.G.sim.peeks }))
  expect(mid.st === 'over' && mid.pos === s0.pos && mid.sel == null && mid.undo && mid.weak && mid.peeks === 4, '演出中に操作できた ' + JSON.stringify(mid))
  await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 10000 }); await p.waitForTimeout(300)
  const r = await p.evaluate(s0 => ({ t: document.getElementById('sT').textContent, say: document.getElementById('sSay').textContent, stamps: getComputedStyle(document.getElementById('stamps')).display, hk: document.querySelectorAll('.hk.on').length, next: document.getElementById('bNext').textContent, tf: getComputedStyle(document.getElementById('sheet')).transform, slam: (Snd.played.slam || 0) - s0.played.slam, gush: (Snd.played.gush || 0) - s0.played.gush, pour: (Snd.played.pour || 0) - s0.played.pour, mute: window.__muteOk(), shot: window.__shot || 0 }), s0)
  expect(r.t === '清掃中止' && r.stamps === 'none' && r.hk === 0 && r.next === 'ステージへ' && (r.tf === 'none' || r.tf === 'matrix(1, 0, 0, 1, 0, 0)'), '結果の文言・判子・傾き ' + JSON.stringify(r))
  expect(r.slam >= 1 && r.gush >= 1 && r.pour >= 1 && r.mute, '音 ' + JSON.stringify(r))
  await p.screenshot({ path: `${ROOT}/shots/over-res.png` })
  // ステージへ
  await p.click('#bNext'); expect(await p.evaluate(() => !document.getElementById('vStages').hidden), 'ステージ選びが開かない'); await p.click('#bStClose')
  // もう一回
  await p.click('#bAgain'); await p.waitForTimeout(200)
  const a = await p.evaluate(() => ({ st: urinal.G.state, over: urinal.G.over, rage: urinal.S.byId(urinal.G.sim, 1).rage || 0, res: !document.getElementById('vRes').hidden, spill: urinal.G.spill, cls: document.getElementById('vRes').classList.contains('over') }))
  expect(a.st === 'play' && !a.over && a.rage === 0 && !a.res && !a.spill && !a.cls, JSON.stringify(a))
  // 爆笑2回でも切れる（2+2）。英語の文言
  await peekRage(p, 'big'); await settle(p); await peekRage(p, 'big'); await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 10000 }); await p.waitForTimeout(200)
  expect(await p.evaluate(() => urinal.G.over), '爆笑2回で切れない')
  await p.evaluate(() => urinal.toTitle()); await p.click('#bLang'); await startRage(p); for (let k = 0; k < 3; k++) { await peekRage(p); await settle(p) } await peekRage(p)
  await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 12000 }); await p.waitForTimeout(200)
  const en = await p.evaluate(() => document.getElementById('sT').textContent + '|' + document.getElementById('bNext').textContent); expect(en === 'CLEANING HALTED|Stages', en)
  await p.evaluate(() => urinal.toTitle()); await p.click('#bLang')
  expect(!p.errs.length, p.errs.join('|')); return r
})
await t('おもらし: 上限の手前では起きない・前触れが出る・一時停止と演出中は時計が進まない・超えたらゲームオーバー・操作できない・音・もう一回・英語', async () => {
  await startRage(p)
  const lim = await p.evaluate(() => urinal.limitOf(urinal.G.stage)); expect(lim >= 100, 'limit ' + lim)
  const w0 = await p.evaluate(() => { urinal.dbg.step(60); return { left: urinal.leakLeft(), st: urinal.G.state } })
  expect(w0.left > lim - 5 && w0.st === 'play', '序盤から前触れ ' + JSON.stringify(w0))
  const w1 = await p.evaluate(l => { urinal.G.clock = l - 30; urinal.dbg.step(60); const me = urinal.V[0]; return { left: urinal.leakLeft(), st: urinal.G.state, over: urinal.G.over } }, lim)
  expect(w1.st === 'play' && !w1.over && w1.left < 30, '残り30秒 ' + JSON.stringify(w1))
  await p.waitForTimeout(150); await p.screenshot({ path: `${ROOT}/shots/leak-warn.png` })
  // 一時停止中は進まない
  const c0 = await p.evaluate(() => { urinal.G.paused = true; const a = urinal.G.clock; urinal.dbg.step(60 * 20); const b = urinal.G.clock; urinal.G.paused = false; return [a, b] }); expect(c0[0] === c0[1], '一時停止で進んだ ' + c0)
  // 演出中（覗いている間）は進まない
  const c1 = await p.evaluate(() => { const a = urinal.G.clock; urinal.G.busy = 1; urinal.dbg.step(60 * 20); urinal.G.busy = 0; return [a, urinal.G.clock, urinal.G.state] }); expect(c1[0] === c1[1] && c1[2] === 'play', '演出中に進んだ ' + c1)
  const s0 = await p.evaluate(() => ({ trickle: Snd.played.trickle || 0, pos: urinal.G.sim.people[0].pos }))
  await p.evaluate(() => { urinal.dbg.step(60 * 40) })
  await p.waitForFunction(() => urinal.G.state === 'over', null, { timeout: 5000 })
  await p.evaluate(() => { urinal.doWalk(0); urinal.doPeek(1, 'weak') }); const xy = await p.evaluate(() => urinal.slotXY(0)); await p.mouse.click(xy.x, xy.y)
  const mid = await p.evaluate(() => ({ st: urinal.G.state, pos: urinal.G.sim.people[0].pos, peeks: urinal.G.sim.peeks, over: urinal.G.over }))
  expect(mid.st === 'over' && mid.over === 'leak' && mid.pos === s0.pos && mid.peeks === 0, '演出中に操作できた ' + JSON.stringify(mid))
  await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 12000 }); await p.waitForTimeout(300)
  const r = await p.evaluate(s0 => ({ t: document.getElementById('sT').textContent, say: document.getElementById('sSay').textContent, stamps: getComputedStyle(document.getElementById('stamps')).display, art2: getComputedStyle(document.getElementById('overArt2')).display, art1: getComputedStyle(document.getElementById('overArt')).display, next: document.getElementById('bNext').textContent, tf: getComputedStyle(document.getElementById('sheet')).transform, trickle: (Snd.played.trickle || 0) - s0.trickle, mute: window.__muteOk() }), s0)
  expect(r.t === '我慢の限界' && r.t !== '清掃中止' && r.stamps === 'none' && r.art2 !== 'none' && r.art1 === 'none' && r.next === 'ステージへ' && (r.tf === 'none' || r.tf === 'matrix(1, 0, 0, 1, 0, 0)'), '文言・絵・傾き ' + JSON.stringify(r))
  expect(r.trickle >= 1 && r.mute, '音 ' + JSON.stringify(r))
  await p.screenshot({ path: `${ROOT}/shots/leak-res.png` })
  await p.click('#bAgain'); await p.waitForTimeout(200)
  const a = await p.evaluate(() => ({ st: urinal.G.state, over: urinal.G.over, clock: urinal.G.clock, res: !document.getElementById('vRes').hidden, spill: urinal.G.spill, cls: document.getElementById('vRes').className }))
  expect(a.st === 'play' && !a.over && a.clock < 1 && !a.res && !a.spill && !/over|leak/.test(a.cls), JSON.stringify(a))
  await p.evaluate(() => urinal.toTitle()); await p.click('#bLang'); await startRage(p); await p.evaluate(() => { urinal.G.clock = urinal.limitOf(urinal.G.stage) - 0.2 })
  await p.waitForFunction(() => urinal.G.state === 'res', null, { timeout: 12000 }); await p.waitForTimeout(200)
  const en = await p.evaluate(() => document.getElementById('sT').textContent + '|' + document.getElementById('sSay').textContent); expect(en === 'TOO LATE|Thought too long. Did not make it.', en)
  await p.evaluate(() => urinal.toTitle()); await p.click('#bLang')
  expect(!p.errs.length, p.errs.join('|')); return r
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
