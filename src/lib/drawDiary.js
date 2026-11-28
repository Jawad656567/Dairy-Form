// Pixel layout measured from the template image (865 x 604).
export const LAYOUT = {
  rows: [212, 250, 283, 323, 356, 391, 424, 457, 490, 525, 558, 591], // 11 rows
  cols: [24, 112, 491, 843], // table edges: subject | class work | home work
  classBox: [492, 24, 839, 83],
  dayBox: [492, 87, 649, 130],
  dateBox: [653, 87, 839, 130],
}
export const SCALE = 2
export const URDU_FONTS = {
  nastaliq: { css: '"Noto Nastaliq Urdu"', lh: 1.95 },
  naskh: { css: '"Noto Naskh Arabic"', lh: 1.5 },
}
const SERIF = '"Times New Roman", Times, serif'
const RTL = /[\u0590-\u08FF\uFB50-\uFEFF]/

const loadImg = (src) =>
  new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src })
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

function wrap(ctx, text, maxW) {
  const lines = []; let cur = ''
  for (const w of text.split(/\s+/)) {
    const t = cur ? cur + ' ' + w : w
    if (ctx.measureText(t).width <= maxW || !cur) cur = t
    else { lines.push(cur); cur = w }
  }
  if (cur) lines.push(cur)
  return lines
}

// Same font size for every row; the row grows taller when it needs more lines.
function layoutText(ctx, text, fs, uf, maxW) {
  const rtl = RTL.test(text)
  ctx.font = `${fs}px ${rtl ? uf.css : SERIF}`
  const lines = wrap(ctx, text, maxW)
  const lh = fs * (rtl ? uf.lh : 1.25)
  return { rtl, lines, lh, height: lines.length * lh + 10 }
}

// Template copy with grid lines + old subject labels removed (watermark kept), so the body can be
// stretched without distorting the lines. Lines are redrawn afterwards at their new positions.
function cleanBody(img) {
  const { rows, cols } = LAYOUT
  const W = img.width, H = img.height, top = rows[0] + 1
  const c = mkCanvas(W, H), x = c.getContext('2d')
  x.drawImage(img, 0, 0)
  const lineData = x.getImageData(300, rows[1], 1, 1).data
  const lineColor = lineData[0] + lineData[1] + lineData[2] > 300 ? '#000' : `rgb(${lineData[0]},${lineData[1]},${lineData[2]})`
  const snap = (src) => { const s = mkCanvas(W, H); s.getContext('2d').drawImage(src, 0, 0); return s }
  let s = snap(c)
  for (const xx of cols) x.drawImage(s, xx - 3, top, 1, H - top, xx - 1, top, 3, H - top)
  s = snap(c)
  for (const y of rows.slice(1)) x.drawImage(s, 0, y - 3, W, 1, 0, y - 1, W, 3)
  x.fillStyle = '#fff'
  x.fillRect(cols[0] + 1, top, cols[1] - cols[0] - 1, H - top)
  return { body: c, lineColor }
}

export async function drawDiary(canvas, { cls, dateStr, dayName, rows: items0 = [], urduFont, fontSize = 15 }) {
  const tok = (canvas._tok = (canvas._tok || 0) + 1)
  const uf = URDU_FONTS[urduFont] || URDU_FONTS.nastaliq
  const [img] = await Promise.all([
    loadImg('./template.png'),
    document.fonts.load(`16px ${uf.css}`, 'اردو'),
    document.fonts.load(`bold 16px ${SERIF}`),
  ])
  if (tok !== canvas._tok) return
  const { rows, cols } = LAYOUT
  const W = img.width, H = img.height, top = rows[0]

  // 1) row heights
  const mctx = mkCanvas(10, 10).getContext('2d')
  const maxW = cols[3] - cols[2] - 14
  const items = []
  let extra = 0
  const heights = []
  for (let i = 0; i < rows.length - 1; i++) {
    const base = rows[i + 1] - rows[i]
    const hw = items0[i] && items0[i].text && items0[i].text.trim()
    const t = hw ? layoutText(mctx, hw, fontSize, uf, maxW) : null
    const h = t ? Math.max(base, Math.ceil(t.height)) : base
    items.push(t); heights.push(h); extra += h - base
  }

  // 2) canvas = top part (unchanged) + stretched watermark body + redrawn grid
  canvas.width = W * SCALE; canvas.height = (H + extra) * SCALE
  const ctx = canvas.getContext('2d')
  ctx.scale(SCALE, SCALE)
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H + extra)
  ctx.drawImage(img, 0, 0, W, top + 1, 0, 0, W, top + 1)
  const { body, lineColor } = cleanBody(img)
  ctx.drawImage(body, 0, top + 1, W, H - top - 1, 0, top + 1, W, H - top - 1 + extra)

  const ys = [top]
  heights.forEach((h) => ys.push(ys[ys.length - 1] + h))
  ctx.fillStyle = lineColor
  ys.slice(1).forEach((y) => ctx.fillRect(cols[0], y, cols[3] - cols[0] + 1, 1))
  cols.forEach((x) => ctx.fillRect(x, top, 1, ys[ys.length - 1] - top + 1))

  // 3) header: class, day, date
  const d = ctx.getImageData(500 * SCALE, 40 * SCALE, 1, 1).data
  const hdrFill = `rgb(${d[0]},${d[1]},${d[2]})`
  const rect = (b) => { ctx.fillStyle = hdrFill; ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]) }
  const center = (txt, b, font) => {
    ctx.font = font; ctx.fillStyle = '#000'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'ltr'
    ctx.fillText(txt, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 + 1)
  }
  rect(LAYOUT.classBox); rect(LAYOUT.dayBox); rect(LAYOUT.dateBox)
  const ordinal = /^\d/.test(cls)
  const num = ordinal ? cls.replace(/\D+/g, '') : cls, suf = ordinal ? cls.replace(/\d+/g, '') : ''
  const f = `30px ${SERIF}`, fs = `18px ${SERIF}`
  ctx.font = f; const w1 = ctx.measureText(`Diary Class: ${num}`).width
  ctx.font = fs; const w2 = ctx.measureText(suf).width
  const sx = (LAYOUT.classBox[0] + LAYOUT.classBox[2]) / 2 - (w1 + w2) / 2
  ctx.fillStyle = '#000'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.direction = 'ltr'
  ctx.font = f; ctx.fillText(`Diary Class: ${num}`, sx, 56)
  ctx.font = fs; ctx.fillText(suf, sx + w1, 46)
  center(`Day:: ${dayName}`, LAYOUT.dayBox, `bold 15px ${SERIF}`)
  center(`Date ${dateStr}`, LAYOUT.dateBox, `bold 15px ${SERIF}`)

  // 4) subject labels + homework
  for (let i = 0; i < heights.length; i++) {
    const subj = items0[i]
    if (!subj) continue
    const y0 = ys[i], y1 = ys[i + 1]
    if (subj.name && subj.name.trim()) {
    const lrtl = RTL.test(subj.name)
    const lf = (z) => (lrtl ? `${z}px ${uf.css}` : `bold ${z}px ${SERIF}`)
    let ls = 14
    ctx.font = lf(ls)
    while (ls > 7 && ctx.measureText(subj.name).width > cols[1] - cols[0] - 10) { ls -= 0.5; ctx.font = lf(ls) }
    center(subj.name, [cols[0], y0, cols[1], y1], lf(ls))
    }

    const t = items[i]
    if (!t) continue
    ctx.fillStyle = '#000'; ctx.font = `${fontSize}px ${t.rtl ? uf.css : SERIF}`
    ctx.direction = t.rtl ? 'rtl' : 'ltr'; ctx.textAlign = t.rtl ? 'right' : 'left'; ctx.textBaseline = 'middle'
    let y = (y0 + y1) / 2 - ((t.lines.length - 1) * t.lh) / 2
    t.lines.forEach((l) => { ctx.fillText(l, t.rtl ? cols[3] - 7 : cols[2] + 7, y); y += t.lh })
  }
}
