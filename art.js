// 絵（Canvas 2D）。後ろ姿の人・小便器・タイル壁。座標は足元の中心が原点、単位は身長 H
const TAU = Math.PI * 2
export const SKINS = ['#f0c8a2', '#e2b088', '#c98f66', '#a9714d']
const SUITS = ['#3b4252', '#4a4f58', '#2c3f5e', '#4b3f3a']
const HAIRS = ['#1b1a1f', '#2c2118', '#3a3a3f', '#5a3a22']

// 種類ごとの見た目の元。個体差は id から決める
export const LOOK = {
  player: { hs: 1.0, w: 1.0, top: '#3f82d4', top2: '#2c5fa0', pants: '#2f3b58', shoe: '#f4f4f2', hair: '#1b1a1f', hairStyle: 'messy', torso: 'hoodie', arm: 'sleeve' },
  timid: { hs: 0.9, w: 0.88, top: '#c9b79a', top2: '#a8967a', pants: '#6a6f5e', shoe: '#4a3a30', hairStyle: 'comb', torso: 'cardigan', arm: 'sleeve', glasses: true, slump: 0.03 },
  normal: { hs: 1.0, w: 0.98, top: '#3b4252', top2: '#2a303d', pants: '#2a2e38', shoe: '#17181c', hairStyle: 'short', torso: 'suit', arm: 'sleeve', case: true },
  cocky: { hs: 1.05, w: 1.0, top: '#e0702f', top2: '#b9531c', pants: '#e9e4d6', shoe: '#f2f2f2', hairStyle: 'slick', torso: 'polo', arm: 'sleeve', chain: true, shades: true },
  hot: { hs: 0.98, w: 1.04, top: '#e8c93a', top2: '#c4a41f', pants: '#2b2d33', shoe: '#c33a2a', hair: '#2a1a14', hairStyle: 'spiky', torso: 'jacket', arm: 'sleeve' },
  phone: { hs: 0.95, w: 0.96, top: '#7b8590', top2: '#5d6670', pants: '#2d3138', shoe: '#e8e8e8', hairStyle: 'phones', torso: 'hoodie', arm: 'sleeve', slump: 0.05 },
  muscle: { hs: 1.08, w: 1.06, top: '#f2f2ee', top2: '#c9c9c2', pants: '#20242b', shoe: '#e24a2a', hair: '#8a6a4a', hairStyle: 'buzz', torso: 'tank', arm: 'bare', towel: true },
  rage: { hs: 1.0, w: 1.07, top: '#5f7f3d', top2: '#46612b', pants: '#2c2a26', shoe: '#6b4a2a', hair: '#1b1a1f', hairStyle: 'short', torso: 'jacket', arm: 'sleeve', band: true },
  king: { hs: 0.97, w: 1.04, top: '#b31b2a', top2: '#7e1019', pants: '#f2ead0', shoe: '#c9962f', hair: '#e8e2d2', hairStyle: 'crown', torso: 'cape', arm: 'sleeve' },
}
export function lookFor(type, id) {
  const b = { ...LOOK[type] }; const r = (n, k) => ((id * 2654435761 + k * 40503) >>> 0) % n
  b.skin = SKINS[r(4, 1)]
  if (!b.hair) b.hair = HAIRS[r(4, 2)]
  if (type === 'normal') { const c = SUITS[r(4, 3)]; b.top = c; b.top2 = shade(c, -0.25); b.pants = shade(c, -0.1); b.hairStyle = ['short', 'comb', 'bald'][r(3, 4)] }
  if (type === 'timid') b.hairStyle = ['comb', 'messy'][r(2, 5)]
  if (type === 'player') b.skin = '#f0c8a2'
  return b
}
export function mix(h1, h2, a) {
  const p = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] }
  const A = p(h1), B = p(h2), r = A.map((c, i) => Math.round(c + (B[i] - c) * a))
  return '#' + r.map(v => v.toString(16).padStart(2, '0')).join('')
}
export function shade(hex, a) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255
  const f = c => Math.max(0, Math.min(255, Math.round(a < 0 ? c * (1 + a) : c + (255 - c) * a)))
  return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('')
}
function lg(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g }
function limb(ctx, x1, y1, x2, y2, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke() }
function ell(ctx, x, y, rx, ry, col, rot = 0) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); ctx.fill() }

// ---- 人 ----
// o: {x,y(足元),u,look,pose}  pose: lean turn tilt shake bob sy arms blush sweat steam walk grin fist
// 腕の形: 肘 e と手 h（身長 H に対する割合。y は shY（肩）・hipY（腰）・headY（頭）のどれ基準か）
const ARMS = {
  front:  (s, k) => ({ e: [0.125, k.sh + 0.17] }),
  phone:  (s, k) => ({ e: [0.11, k.sh + 0.2] }),
  shield: (s, k) => ({ e: [0.11, k.sh + 0.12] }),
  akimbo: (s, k) => ({ e: [0.215, k.sh + 0.13], h: [0.085, k.hip - 0.02] }),
  fist:   (s, k) => ({ e: [0.13, k.sh + 0.2], h: [0.135, k.hip + 0.04], fist: true }),
  mouth:  (s, k) => ({ e: [0.17, k.sh - 0.01], h: [0.075, k.head + 0.03] }),
  point:  (s, k) => ({ e: [0.2, k.sh + 0.05], h: [0.36, k.sh + 0.02], point: true }),
  flex:   (s, k) => ({ e: [0.235, k.sh + 0.04], h: [0.2, k.sh - 0.12], fist: true }),
  up:     (s, k) => ({ e: [0.21, k.sh], h: [0.26, k.sh - 0.15], fist: true }),
}
export function drawPerson(ctx, o) {
  const { look: L, pose: P } = o, H = 3.9 * o.u * L.hs, W = L.w
  const hipY = -0.47 * H, shY = -0.80 * H + (L.slump || 0) * H + (P.hunch || 0) * H, headY = -0.915 * H + (L.slump || 0) * 1.6 * H + (P.hunch || 0) * 1.3 * H
  const sh = 0.1 * H * W * (P.sq ? 0.9 : 1), hp = 0.082 * H * W
  ctx.save(); ctx.translate(o.x, o.y)
  // 足元の影
  ell(ctx, 0, 0.012 * H, 0.17 * H * W, 0.032 * H, 'rgba(0,0,0,.28)')
  if (o.ring) { ctx.strokeStyle = o.ring; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 0.012 * H, 0.23 * H * W, 0.045 * H, 0, 0, TAU); ctx.stroke() }
  if (P.sy && P.sy !== 1) ctx.scale(1, P.sy)
  // 脚
  const legW = 0.088 * H * (L.torso === 'tank' ? 1.18 : 1), swing = P.walk ? Math.sin(P.walk) : 0, spread = 0.06 * H * Math.min(1.25, W)
  for (const s of [-1, 1]) {
    const lx = s * spread, a = swing * s * 0.5, lift = P.walk ? Math.max(0, Math.sin(P.walk * s)) * 0.018 * H : 0
    ctx.save(); ctx.translate(lx, hipY); ctx.rotate(a * 0.55)
    ctx.fillStyle = lg(ctx, -legW / 2, 0, legW / 2, 0, [[0, shade(L.pants, 0.08)], [1, shade(L.pants, -0.22)]])
    ctx.beginPath(); ctx.roundRect(-legW / 2, -0.02 * H, legW, -hipY + 0.02 * H - 0.02 * H - lift, legW * 0.35); ctx.fill()
    ctx.fillStyle = L.shoe; ctx.beginPath(); ctx.roundRect(-legW * 0.62, -hipY - 0.045 * H - lift, legW * 1.24, 0.05 * H, 0.016 * H); ctx.fill()
    ctx.restore()
  }
  if (L.case && !P.walk) { ctx.fillStyle = '#4a3326'; ctx.beginPath(); ctx.roundRect(0.15 * H * W, -0.07 * H, 0.1 * H, 0.07 * H, 3); ctx.fill(); limb(ctx, 0.18 * H * W, -0.07 * H, 0.22 * H * W, -0.07 * H, 2, '#2a1a10') }
  // 上半身（腰を軸に傾ける）
  ctx.translate(P.shake || 0, P.bob || 0)
  ctx.translate(0, hipY); ctx.rotate(P.lean || 0); ctx.translate(0, -hipY)
  // 王様のマント（体の後ろ全体）
  if (L.torso === 'cape') {
    const sway = Math.sin((o.t || 0) * 2.2) * 0.008 * H + (P.cape || 0) * 0.05 * H
    ctx.fillStyle = lg(ctx, -sh * 1.5, 0, sh * 1.5, 0, [[0, L.top2], [0.5, L.top], [1, L.top2]])
    ctx.beginPath(); ctx.moveTo(-sh * 1.05, shY); ctx.quadraticCurveTo(0, shY - 0.03 * H, sh * 1.05, shY)
    ctx.lineTo(sh * 1.5 + sway, -0.1 * H); ctx.quadraticCurveTo(0, -0.04 * H, -sh * 1.5 + sway, -0.1 * H); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = '#e6b94a'; ctx.lineWidth = 0.013 * H; ctx.stroke()
  }
  // 前に出ている腕（前腕は胴の向こうに隠れる）
  const armDefs = P.arms || ['front', 'front']
  const sleeve = L.arm === 'bare' ? L.skin : L.top2, aw = (L.arm === 'bare' ? 0.088 : 0.066) * H * Math.min(1.2, W)
  const sx = s => s * sh * 0.97
  function drawArm(s, name) {
    const A = (ARMS[name] || ARMS.front)(s, { sh: shY / H, hip: hipY / H, head: headY / H }), Sx = sx(s), Sy = shY + 0.03 * H
    const kw = Math.min(1.15, W), Ex = s * A.e[0] * H * kw, Ey = A.e[1] * H
    limb(ctx, Sx, Sy, Ex, Ey, aw, sleeve)
    if (A.h) { const Hx = s * A.h[0] * H * (name === 'point' ? 1 : kw), Hy = A.h[1] * H; limb(ctx, Ex, Ey, Hx, Hy, aw * 0.9, sleeve); ell(ctx, Hx, Hy, aw * 0.58, aw * 0.58, L.skin); if (A.point) limb(ctx, Hx, Hy, Hx + s * 0.05 * H, Hy - 0.02 * H, aw * 0.25, L.skin) }
  }
  // 腕2本を先に（胴の前に重ならない側）、胴、あとから上腕を描く
  const flexish = armDefs.some(a => a === 'flex' || a === 'akimbo' || a === 'mouth' || a === 'point' || a === 'up')
  if (!flexish) { /* 下に隠れる腕は胴の後で上腕のみ */ }
  // 胴
  const g = lg(ctx, -sh, 0, sh, 0, [[0, shade(L.top, -0.18)], [0.35, shade(L.top, 0.06)], [0.65, L.top], [1, shade(L.top, -0.22)]])
  ctx.fillStyle = g; ctx.beginPath()
  ctx.moveTo(-sh, shY + 0.02 * H); ctx.quadraticCurveTo(0, shY - 0.03 * H, sh, shY + 0.02 * H)
  ctx.quadraticCurveTo(sh * 1.02, (shY + hipY) / 2, hp * 1.08, hipY + 0.045 * H)
  ctx.quadraticCurveTo(0, hipY + 0.07 * H, -hp * 1.08, hipY + 0.045 * H); ctx.quadraticCurveTo(-sh * 1.02, (shY + hipY) / 2, -sh, shY + 0.02 * H); ctx.closePath(); ctx.fill()
  if (L.torso === 'tank') { // 広い背中のV字
    ctx.fillStyle = L.skin; ctx.beginPath(); ctx.moveTo(-sh * 0.98, shY + 0.02 * H); ctx.lineTo(-sh * 0.34, shY + 0.02 * H); ctx.lineTo(0, shY + 0.18 * H); ctx.lineTo(sh * 0.34, shY + 0.02 * H); ctx.lineTo(sh * 0.98, shY + 0.02 * H); ctx.lineTo(sh * 0.8, shY + 0.12 * H); ctx.lineTo(sh * 0.3, shY + 0.1 * H); ctx.lineTo(0, shY + 0.2 * H); ctx.lineTo(-sh * 0.3, shY + 0.1 * H); ctx.lineTo(-sh * 0.8, shY + 0.12 * H); ctx.closePath()
    ctx.globalAlpha = 0.0; ctx.fill(); ctx.globalAlpha = 1
    ctx.fillStyle = L.skin; ctx.beginPath(); ctx.moveTo(-sh * 0.98, shY + 0.02 * H); ctx.quadraticCurveTo(0, shY - 0.03 * H, sh * 0.98, shY + 0.02 * H); ctx.lineTo(sh * 0.9, shY + 0.14 * H); ctx.quadraticCurveTo(0, shY + 0.07 * H, -sh * 0.9, shY + 0.14 * H); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(120,70,40,.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, shY + 0.01 * H); ctx.lineTo(0, shY + 0.2 * H); ctx.stroke()
    ctx.fillStyle = shade(L.skin, -0.12); ctx.beginPath(); ctx.ellipse(-sh * 0.45, shY + 0.1 * H, sh * 0.42, 0.05 * H, 0.25, 0, TAU); ctx.ellipse(sh * 0.45, shY + 0.1 * H, sh * 0.42, 0.05 * H, -0.25, 0, TAU); ctx.fill()
  }
  if (L.torso === 'suit') { ctx.strokeStyle = shade(L.top, -0.35); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, shY + 0.03 * H); ctx.lineTo(0, hipY + 0.06 * H); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, hipY - 0.1 * H); ctx.lineTo(-0.01 * H, hipY + 0.06 * H); ctx.stroke()
    ctx.fillStyle = '#f2f2ef'; ctx.beginPath(); ctx.moveTo(-0.032 * H, shY - 0.012 * H); ctx.lineTo(0.032 * H, shY - 0.012 * H); ctx.lineTo(0, shY + 0.035 * H); ctx.closePath(); ctx.fill() }
  if (L.torso === 'hoodie') { ctx.fillStyle = shade(L.top, -0.12); ctx.beginPath(); ctx.ellipse(0, shY + 0.012 * H, 0.062 * H * W, 0.036 * H, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = shade(L.top, -0.3); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-0.03 * H, shY + 0.04 * H); ctx.lineTo(-0.034 * H, shY + 0.1 * H); ctx.moveTo(0.03 * H, shY + 0.04 * H); ctx.lineTo(0.034 * H, shY + 0.1 * H); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-sh * 0.75, hipY + 0.02 * H); ctx.lineTo(sh * 0.75, hipY + 0.02 * H); ctx.stroke() }
  if (L.torso === 'cardigan') { ctx.strokeStyle = shade(L.top, -0.3); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, shY + 0.02 * H); ctx.lineTo(0, hipY + 0.05 * H); ctx.stroke(); ctx.fillStyle = '#e8e2d0'; ctx.fillRect(-0.025 * H, shY - 0.01 * H, 0.05 * H, 0.03 * H) }
  if (L.torso === 'polo') { ctx.fillStyle = shade(L.top, -0.1); ctx.beginPath(); ctx.moveTo(-0.045 * H, shY - 0.005 * H); ctx.lineTo(0.045 * H, shY - 0.005 * H); ctx.lineTo(0.02 * H, shY + 0.03 * H); ctx.lineTo(-0.02 * H, shY + 0.03 * H); ctx.closePath(); ctx.fill() }
  if (L.torso === 'jacket') { ctx.fillStyle = '#23252b'; ctx.fillRect(-sh * 0.12, shY + 0.02 * H, sh * 0.24, hipY - shY + 0.05 * H); ctx.fillStyle = shade(L.top, 0.35); ctx.fillRect(-sh * 1.0, shY + 0.07 * H, sh * 2, 0.012 * H) }
  if (L.torso === 'cape') { ctx.fillStyle = '#f4f0e6'; ctx.beginPath(); ctx.ellipse(0, shY + 0.012 * H, sh * 1.0, 0.045 * H, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#25222a'; for (const dx of [-0.6, -0.2, 0.25, 0.65]) { ctx.beginPath(); ctx.arc(dx * sh, shY + 0.014 * H + (dx % 0.2) * 0.01 * H, 0.008 * H, 0, TAU); ctx.fill() } }
  if (L.towel) { ctx.fillStyle = '#4aa3d8'; ctx.beginPath(); ctx.roundRect(-sh * 1.0, shY - 0.02 * H, sh * 2, 0.045 * H, 5); ctx.fill(); ctx.fillStyle = '#2f7fb0'; ctx.fillRect(-sh * 0.2, shY - 0.02 * H, sh * 0.15, 0.2 * H) }
  if (P.blush > 0 && (L.torso === 'jacket' || L.torso === 'polo')) { ctx.fillStyle = `rgba(210,40,30,${P.blush * 0.35})`; ctx.fill() }
  // 腕（上腕）
  for (const s of [-1, 1]) drawArm(s, armDefs[s < 0 ? 0 : 1] || 'front')
  // 首
  ctx.fillStyle = mix(shade(L.skin, -0.1), '#d8281c', Math.min(1, (P.rageK || 0) * 0.95)); ctx.beginPath(); ctx.roundRect(-0.027 * H, headY + 0.03 * H, 0.054 * H, shY - headY - 0.01 * H, 4); ctx.fill()
  if (L.chain) { ctx.strokeStyle = '#f0c040'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, shY - 0.02 * H, 0.032 * H, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke() }
  // 頭
  ctx.save(); ctx.translate(0, shY - 0.03 * H); ctx.rotate((P.tilt || 0) + (P.turn || 0) * 0.08); ctx.translate(0, -(shY - 0.03 * H))
  const hx = (P.turn || 0) * 0.016 * H, rx = 0.066 * H, ry = 0.074 * H
  // 耳
  const hk = mix(shade(L.skin, -0.04), '#d8281c', (P.rageK || 0) * 0.6), ek = mix(shade(L.skin, -0.05), '#d8281c', (P.rageK || 0) * 0.85)
  ell(ctx, hx - rx * 0.98, headY + 0.008 * H, 0.014 * H, 0.022 * H, ek); ell(ctx, hx + rx * 0.98, headY + 0.008 * H, 0.014 * H, 0.022 * H, ek)
  ell(ctx, hx, headY, rx, ry, hk)
  hair(ctx, L, hx, headY, rx, ry, H, o)
  if (L.band) { // はちまき（白に赤）。後ろ姿でも結び目が見える
    ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = 0.026 * H; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.ellipse(hx, headY - 0.012 * H, rx * 1.01, ry * 0.5, 0, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke()
    ctx.strokeStyle = '#d8281c'; ctx.lineWidth = 0.007 * H; ctx.beginPath(); ctx.ellipse(hx, headY - 0.012 * H, rx * 1.01, ry * 0.5, 0, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke()
    ctx.fillStyle = '#f4f1e6'; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + sg * rx * 0.1, headY - 0.055 * H); ctx.lineTo(hx + sg * rx * 0.75, headY - 0.02 * H + Math.sin((o.t || 0) * 6 + sg) * 0.004 * H); ctx.lineTo(hx + sg * rx * 0.35, headY - 0.005 * H); ctx.closePath(); ctx.fill() }
  }
  if (P.blush > 0) { ell(ctx, hx - rx * 0.9, headY + 0.015 * H, 0.016 * H, 0.03 * H, `rgba(220,60,50,${0.55 * P.blush})`); ell(ctx, hx + rx * 0.9, headY + 0.015 * H, 0.016 * H, 0.03 * H, `rgba(220,60,50,${0.55 * P.blush})`) }
  // 横顔のほほ（後ろ姿のまま、少し振り向いた時だけ）
  const tn = P.turn || 0
  if (Math.abs(tn) > 0.25) {
    const s = Math.sign(tn), a = Math.min(1, (Math.abs(tn) - 0.25) / 0.5)
    ctx.save(); ctx.beginPath(); ctx.ellipse(hx, headY, rx, ry, 0, 0, TAU); ctx.clip()
    ctx.fillStyle = L.skin; ctx.beginPath(); ctx.ellipse(hx + s * rx * (1.18 - 0.5 * a), headY + 0.012 * H, rx * 0.62 * a + 0.002, ry * 0.8, 0, 0, TAU); ctx.fill()
    ctx.restore()
    const fx = hx + s * rx * 0.62, fy = headY + 0.004 * H
    if (a > 0.6) {
      ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'
      if ((P.grin || 0) > 0.3) { ctx.beginPath(); ctx.moveTo(fx - s * 0.002 * H, fy - 0.02 * H); ctx.lineTo(fx + s * 0.012 * H, fy - 0.008 * H); ctx.lineTo(fx - s * 0.002 * H, fy + 0.003 * H); ctx.stroke(); ctx.fillStyle = '#7a1c1c'; ctx.beginPath(); ctx.ellipse(fx + s * 0.008 * H, fy + 0.03 * H, 0.013 * H, 0.013 * H * (0.6 + P.grin * 0.6), 0, 0, Math.PI); ctx.fill() }
      else { ctx.beginPath(); ctx.arc(fx, fy - 0.012 * H, 0.008 * H, 0, TAU); ctx.fillStyle = '#2a1a14'; ctx.fill(); ctx.beginPath(); ctx.moveTo(fx, fy + 0.032 * H); ctx.lineTo(fx + s * 0.014 * H, fy + 0.032 * H); ctx.stroke() }
    }
  }
  if (L.glasses && Math.abs(tn) < 0.3) { ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx - rx, headY + 0.006 * H); ctx.lineTo(hx + rx, headY + 0.006 * H); ctx.stroke() }
  if (L.shades) { ctx.strokeStyle = '#111'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(hx - rx, headY - 0.01 * H); ctx.lineTo(hx + rx, headY - 0.01 * H); ctx.stroke() }
  ctx.restore()
  ctx.restore()
  // 頭の上の記号（汗・湯気）は座標が回らない所に
  ctx.restore()
}
function hair(ctx, L, hx, hy, rx, ry, H, o) {
  const c = L.hair, st = L.hairStyle
  if (st === 'bald') { ell(ctx, hx - rx * 0.3, hy - ry * 0.55, rx * 0.22, ry * 0.12, 'rgba(255,255,255,.55)', -0.5); return }
  const cover = (k) => { ctx.save(); ctx.beginPath(); ctx.ellipse(hx, hy, rx * 1.02, ry * 1.02, 0, 0, TAU); ctx.clip(); ctx.fillStyle = c; ctx.fillRect(hx - rx * 1.2, hy - ry * 1.2, rx * 2.4, ry * (k * 2.4)); ctx.restore() }
  if (st === 'afro') { ell(ctx, hx, hy - ry * 0.1, rx * 1.35, ry * 1.25, c); return }
  if (st === 'long') { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(hx - rx * 1.08, hy - ry * 0.9, rx * 2.16, ry * 2.7, rx * 0.8); ctx.fill(); return }
  cover(st === 'buzz' ? 0.82 : st === 'comb' ? 0.85 : 0.9)
  if (st === 'buzz') { ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(hx, hy, rx * 0.8, Math.PI, 0); ctx.stroke() }
  if (st === 'comb') { ctx.strokeStyle = shade(c, 0.3); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx - rx * 0.6, hy - ry * 0.5); ctx.quadraticCurveTo(hx, hy - ry * 1.05, hx + rx * 0.7, hy - ry * 0.4); ctx.stroke() }
  if (st === 'spiky') { ctx.fillStyle = c; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(hx + i * rx * 0.42 - rx * 0.22, hy - ry * 0.85); ctx.lineTo(hx + i * rx * 0.42, hy - ry * 1.55 + Math.abs(i) * ry * 0.18); ctx.lineTo(hx + i * rx * 0.42 + rx * 0.22, hy - ry * 0.85); ctx.fill() } }
  if (st === 'messy') { ctx.fillStyle = c; for (const [dx, dy] of [[-0.6, -0.9], [-0.1, -1.1], [0.5, -0.95], [0.8, -0.5]]) ell(ctx, hx + dx * rx, hy + dy * ry, rx * 0.3, ry * 0.2, c, dx) }
  if (st === 'slick') { ctx.strokeStyle = shade(c, 0.35); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(hx, hy - ry * 0.1, rx * 0.8, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke() }
  if (st === 'phones') { ctx.strokeStyle = '#1d1d22'; ctx.lineWidth = 0.028 * H; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(hx, hy + ry * 0.1, rx * 1.12, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke(); ctx.lineCap = 'butt'; for (const s of [-1, 1]) { ctx.fillStyle = '#1d1d22'; ctx.beginPath(); ctx.roundRect(hx + s * rx * 1.12 - 0.017 * H, hy - 0.012 * H, 0.034 * H, 0.056 * H, 4); ctx.fill() } }
  if (st === 'crown') { ctx.fillStyle = '#f2c640'; ctx.strokeStyle = '#b8892a'; ctx.lineWidth = 1; ctx.beginPath(); const y0 = hy - ry * 0.7, w = rx * 0.95; ctx.moveTo(hx - w, y0); ctx.lineTo(hx - w * 1.05, y0 - ry * 0.9); ctx.lineTo(hx - w * 0.5, y0 - ry * 0.45); ctx.lineTo(hx, y0 - ry * 1.05); ctx.lineTo(hx + w * 0.5, y0 - ry * 0.45); ctx.lineTo(hx + w * 1.05, y0 - ry * 0.9); ctx.lineTo(hx + w, y0); ctx.closePath(); ctx.fill(); ctx.stroke(); ell(ctx, hx, y0 - ry * 0.35, rx * 0.12, rx * 0.12, '#d6243a') }
}

// ---- 小便器（壁に掛かる白い陶器）----
export function drawUrinal(ctx, cx, fy, u, o = {}) {
  ctx.save(); ctx.translate(cx, fy)
  const w = 0.66 * u, top = -2.15 * u, bot = -0.82 * u
  // 配管
  limb(ctx, 0, top - 0.3 * u, 0, top - 1.0 * u, 0.07 * u, '#aeb8bd'); limb(ctx, -0.012 * u, top - 0.3 * u, -0.012 * u, top - 1.0 * u, 0.02 * u, '#e9eef0')
  ctx.fillStyle = lg(ctx, -0.14 * u, 0, 0.14 * u, 0, [[0, '#cdd5d9'], [0.5, '#f4f7f8'], [1, '#9fabb1']]); ctx.beginPath(); ctx.roundRect(-0.13 * u, top - 0.5 * u, 0.26 * u, 0.28 * u, 0.04 * u); ctx.fill()
  ell(ctx, 0, top - 0.36 * u, 0.055 * u, 0.055 * u, o.glow ? '#8fd0ff' : '#c9d2d6'); ell(ctx, 0, top - 0.36 * u, 0.03 * u, 0.03 * u, '#8a959b')
  // 本体
  ctx.fillStyle = lg(ctx, -w / 2, 0, w / 2, 0, [[0, '#d9e2e6'], [0.25, '#ffffff'], [0.7, '#eef3f5'], [1, '#b9c6cc']])
  ctx.beginPath(); ctx.moveTo(-w * 0.5, top + 0.12 * u); ctx.quadraticCurveTo(-w * 0.55, top - 0.02 * u, -w * 0.3, top - 0.03 * u); ctx.lineTo(w * 0.3, top - 0.03 * u); ctx.quadraticCurveTo(w * 0.55, top - 0.02 * u, w * 0.5, top + 0.12 * u)
  ctx.quadraticCurveTo(w * 0.58, (top + bot) / 2, w * 0.3, bot - 0.02 * u); ctx.quadraticCurveTo(0, bot + 0.16 * u, -w * 0.3, bot - 0.02 * u); ctx.quadraticCurveTo(-w * 0.58, (top + bot) / 2, -w * 0.5, top + 0.12 * u); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(70,95,110,.35)'; ctx.lineWidth = 1.2; ctx.stroke()
  // くぼみ
  ctx.fillStyle = lg(ctx, 0, top, 0, bot, [[0, '#cfdbe0'], [1, '#e9f0f2']]); ctx.beginPath(); ctx.ellipse(0, (top + bot) / 2 + 0.05 * u, w * 0.3, (bot - top) * 0.36, 0, 0, TAU); ctx.fill()
  ell(ctx, 0, bot - 0.14 * u, 0.1 * u, 0.045 * u, '#aab6bb'); ell(ctx, -0.02 * u, bot - 0.15 * u, 0.045 * u, 0.03 * u, '#3a86d8')
  // 排水
  limb(ctx, 0, bot + 0.02 * u, 0, 0.0, 0.1 * u, '#c3ccd0')
  if (o.glow) { const g = ctx.createRadialGradient(0, (top + bot) / 2, 2, 0, (top + bot) / 2, 1.3 * u); g.addColorStop(0, 'rgba(140,200,255,.45)'); g.addColorStop(1, 'rgba(140,200,255,0)'); ctx.fillStyle = g; ctx.fillRect(-1.4 * u, top - 0.6 * u, 2.8 * u, 2.4 * u) }
  ctx.restore()
}

// ---- 背景（壁のタイル・床・ライト）----
export function drawBackground(ctx, W, H, fy, u, top, opt = {}) {
  const wallBase = fy - 0.55 * u
  // 壁
  const wg = ctx.createLinearGradient(0, 0, 0, wallBase); wg.addColorStop(0, '#9fc4c2'); wg.addColorStop(0.35, '#c9e0dc'); wg.addColorStop(1, '#b6d2cf'); ctx.fillStyle = wg; ctx.fillRect(0, 0, W, wallBase)
  // タイル目地
  const ts = Math.max(18, u * 0.5); ctx.strokeStyle = 'rgba(70,110,110,.22)'; ctx.lineWidth = 1; ctx.beginPath()
  for (let x = (W / 2) % ts; x < W; x += ts) { ctx.moveTo(x, 0); ctx.lineTo(x, wallBase) }
  for (let y = wallBase; y > 0; y -= ts) { ctx.moveTo(0, y); ctx.lineTo(W, y) }
  ctx.stroke()
  // 腰壁（濃い色のタイル）
  const dado = wallBase - 1.1 * u
  ctx.fillStyle = 'rgba(40,90,100,.38)'; ctx.fillRect(0, dado, W, wallBase - dado); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, dado, W, 2)
  // 壁の飾り（頭の上に余白がある時だけ）: 男子トイレの表示・点検表・消臭剤
  if (!opt.noDeco && opt.head > 120) {
    const sy = Math.max(top + 30, wallBase - 5.2 * u - 40), sx = W * 0.14
    ctx.fillStyle = '#1b5fb0'; ctx.beginPath(); ctx.roundRect(sx - 20, sy, 40, 50, 5); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(sx - 17, sy + 3, 34, 44)
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, sy + 13, 4.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.roundRect(sx - 7, sy + 19, 14, 17, 3); ctx.fill(); ctx.fillRect(sx - 5, sy + 34, 4, 10); ctx.fillRect(sx + 1, sy + 34, 4, 10)
    const px = W * 0.86, py = sy + 4; ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(px - 21, py + 3, 44, 58); ctx.fillStyle = '#f7f3e8'; ctx.fillRect(px - 22, py, 44, 58)
    ctx.fillStyle = '#31404a'; ctx.fillRect(px - 15, py + 7, 30, 3); ctx.fillStyle = 'rgba(40,70,120,.35)'; for (let k = 0; k < 5; k++) ctx.fillRect(px - 16, py + 16 + k * 7, 32, 1.5)
    ctx.strokeStyle = '#c8312b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px + 9, py + 47, 6, 0, TAU); ctx.stroke()
    ctx.fillStyle = '#7e8a90'; ctx.fillRect(px - 5, py - 3, 10, 5)
  }
  // 蛍光灯の光
  const lg1 = ctx.createRadialGradient(W * 0.3, -10, 5, W * 0.3, -10, Math.max(W, H) * 0.9); lg1.addColorStop(0, 'rgba(255,255,235,.55)'); lg1.addColorStop(0.4, 'rgba(255,255,235,.12)'); lg1.addColorStop(1, 'rgba(255,255,235,0)'); ctx.fillStyle = lg1; ctx.fillRect(0, 0, W, wallBase)
  // 天井の蛍光灯
  if (!opt.noLamp) { const lx = W * 0.5 - 0.9 * u * 2, lw = Math.min(W * 0.7, u * 5), ly = Math.max(0, top - 4); ctx.fillStyle = '#f9fbf4'; ctx.beginPath(); ctx.roundRect(W / 2 - lw / 2, ly, lw, 7, 3); ctx.fill(); ctx.fillStyle = 'rgba(255,255,230,.55)'; ctx.fillRect(W / 2 - lw / 2, ly + 7, lw, 3) }
  // 床
  const fg = ctx.createLinearGradient(0, wallBase, 0, H); fg.addColorStop(0, '#9aa6a6'); fg.addColorStop(0.5, '#b6c0be'); fg.addColorStop(1, '#8e9a9a'); ctx.fillStyle = fg; ctx.fillRect(0, wallBase, W, H - wallBase)
  ctx.strokeStyle = 'rgba(60,80,80,.25)'; ctx.lineWidth = 1; ctx.beginPath()
  const fh = H - wallBase, rows = 5
  for (let i = 1; i <= rows; i++) { const y = wallBase + fh * Math.pow(i / rows, 1.6); ctx.moveTo(0, y); ctx.lineTo(W, y) }
  for (let i = -8; i <= 8; i++) { const xt = W / 2 + i * ts * 0.9, xb = W / 2 + i * ts * 2.2; ctx.moveTo(xt, wallBase); ctx.lineTo(xb, H) }
  ctx.stroke()
  // 床のつや（ライトの映り込み）
  const sg = ctx.createLinearGradient(0, wallBase, 0, wallBase + fh * 0.5); sg.addColorStop(0, 'rgba(255,255,255,.34)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = sg; ctx.fillRect(0, wallBase, W, fh * 0.5)
  // 壁と床の見切り（巾木）
  ctx.fillStyle = '#6f8584'; ctx.fillRect(0, wallBase - 5, W, 7); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(0, wallBase - 5, W, 1.5)
  // 周辺の暗がり
  const vg = ctx.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,25,30,.42)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
  return wallBase
}
