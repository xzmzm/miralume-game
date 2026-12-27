import * as T from 'three'
import { clamp, cos, sin, PI, TAU, random, lerp, tint } from './math.ts'
import { shops } from './layout.ts'
import { language, t } from './locale.ts'
type Ctx = CanvasRenderingContext2D
const css = (x: number) => '#' + Math.round(x).toString(16).padStart(6, '0')
export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
export function canvasTexture(ctx: Ctx, aniso = 4) {
  const tex = new T.CanvasTexture(ctx.canvas)
  tex.anisotropy = aniso
  return tex
}
export function tileUV(i: number, cols = 4, rows = 4, margin = 0.004) {
  const u = (i % cols) / cols,
    w = 1 - Math.floor(i / cols) / rows
  return [u + margin, w - 1 / rows + margin, u + 1 / cols - margin, w - margin]
}
// Draw the cutouts used by branch cards, creepers, ferns, and palm fronds.
// The close leaves also get spines and alternating, raised veins.
export function foliageTexture() {
  const ctx = canvas(2048, 2048)
  const r = random(442)
  function line(x: number, y: number, x2: number, y2: number, width: number, c: number) {
    ctx.strokeStyle = css(c)
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  function leaf(x: number, y: number, a: number, len: number, w: number, c: number, bend = 0, vein = false) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(-w * 0.73, -len * 0.25, -w * 0.48 + bend * 0.35, -len * 0.72, bend, -len)
    ctx.bezierCurveTo(w * 0.52 + bend * 0.5, -len * 0.74, w * 0.69, -len * 0.25, 0, 0)
    const g = ctx.createLinearGradient(-w * 0.36, 0, w * 0.36, -len)
    g.addColorStop(0, css(tint(c, 0.47)))
    g.addColorStop(0.64, css(c))
    g.addColorStop(1, css(tint(c, 1.19)))
    ctx.fillStyle = g
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(0, -len * 0.47, bend, -len)
    ctx.bezierCurveTo(w * 0.52 + bend * 0.5, -len * 0.74, w * 0.69, -len * 0.25, 0, 0)
    ctx.fillStyle = 'rgba(201,235,120,.14)'
    ctx.fill()
    if (vein) {
      ctx.lineWidth = w * 0.023
      ctx.strokeStyle = 'rgba(207,232,138,.46)'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(0, -len * 0.47, bend, -len)
      ctx.stroke()
      for (let i = 1; i < 22; i++) {
        const t = i / 23
        for (const side of [-1, 1]) {
          const px = bend * t * t,
            py = -len * t
          ctx.lineWidth = r(0.002, 0.009) * w
          ctx.strokeStyle = i % 2 ? 'rgba(230,240,177,.21)' : 'rgba(12,33,6,.18)'
          ctx.beginPath()
          ctx.moveTo(px, py)
          ctx.quadraticCurveTo(
            px + side * w * 0.11,
            py - len * 0.028,
            px + side * w * 0.42 * Math.pow(sin(PI * t), 0.75),
            py - len * 0.083,
          )
          ctx.stroke()
        }
      }
    }
    ctx.restore()
  }
  function bloom(x: number, y: number, size: number, variant: number) {
    const c = r.pick(
      variant === 5
        ? [0x8751bf, 0xbc80e7, 0xe6adff, 0xae65da]
        : variant === 13
          ? [0xf74760, 0xd21141, 0xff9388, 0xe22d5f]
          : [0xfff0c2, 0xfffcee, 0xffd870],
    )
    for (let j = 0; j < 5; j++)
      leaf(x, y, (j * TAU) / 5 + r(-0.1, 0.1), size * r(0.65, 1.25), size * 0.76, tint(c, r(0.73, 1.12)))
    ctx.fillStyle = '#ffd16a'
    ctx.beginPath()
    ctx.arc(x, y, size * 0.22, 0, TAU)
    ctx.fill()
  }
  function branch(x: number, y: number, a: number, len: number, d: number, t: number) {
    let ex = x + len * sin(a),
      ey = y - len * cos(a)
    ex = clamp(ex, 48, 464)
    ey = clamp(ey, 56, 470)
    line(x, y, ex, ey, 1.3 + d * 1.62, 0x625134)
    if (d > 0) {
      for (const side of [-1, 1]) {
        const f = r(0.38, 0.83)
        branch(lerp(x, ex, f), lerp(y, ey, f), a + side * r(0.39, 1.15), len * r(0.57, 0.79), d - 1, t)
      }
      branch(ex, ey, a + r(-0.5, 0.5), len * r(0.45, 0.69), d - 1, t)
    } else {
      for (let j = 0; j < 12; j++) {
        const f = r(0, 1.15),
          xx = lerp(x, ex, f),
          yy = lerp(y, ey, f)
        const l = r(21, t === 3 ? 63 : 43),
          c = r.pick([0x84a144, 0x70a644, 0x4d752c, 0x395f2e, 0x789c42, 0xb3c753, 0x648d36])
        leaf(
          xx,
          yy,
          a + r(-1.75, 1.75),
          l,
          l * r(0.31, 0.69),
          tint(c, r(0.8, 1.11) * lerp(0.5, 1.1, 1 - yy / 512)),
          r(-10, 10),
        )
        if (t >= 13 && j % 3 === 0) bloom(xx + r(-13, 13), yy - 10, r(7, 15), t)
      }
    }
  }
  for (let i = 0; i < 16; i++) {
    ctx.save()
    ctx.translate((i % 4) * 512, Math.floor(i / 4) * 512)
    ctx.beginPath()
    ctx.rect(6, 6, 500, 500)
    ctx.clip()
    if (i < 4 || i === 13 || i === 14) {
      for (let j = 0; j < (i === 1 ? 2 : 4); j++)
        branch(256 + r(-45, 45), 492, r(-0.95, 0.95), r(155, 221), 3, i)
    } else if (i === 4 || i === 5 || i === 6 || i === 11 || i === 12) {
      const num = i === 12 ? 4 : i === 6 ? 27 : 15
      for (let j = 0; j < num; j++) {
        const fx = 55 + (j / (num - 1)) * 401,
          offset = r(0, 4)
        let px = fx,
          py = 15,
          l = r(i === 12 ? 250 : 125, 465) * (1 - (0.35 * Math.abs(fx - 256)) / 220)
        if (j === Math.floor(num / 2)) l = 455
        for (let k = 1; k <= 25; k++) {
          const f = k / 25,
            x = fx + sin(offset + f * 5) * 14 + r(-2, 2),
            y = 14 + f * l
          line(px, py, x, y, r(1.5, 3), 0x435426)
          const len = r(24, 48) * (1 - f * 0.46)
          const c = tint(r.pick([0x91a643, 0x76a244, 0x47832d, 0x628b33, 0x447538]), r(0.74, 1.16))
          leaf(x, y, PI + (k % 2 ? -1 : 1) * r(0.37, 1.6), len, len * r(0.59, 1), c, r(-6, 6))
          if (i === 5 && r() < 0.32) bloom(x, y, r(13, 22), 5)
          if (i === 11 && r() < 0.24) bloom(x, y, r(8, 12), 13)
          px = x
          py = y
        }
      }
    } else if (i === 7 || i === 9) {
      const palm = i === 9
      for (let j = 0; j < 35; j++) {
        const f = j / 35,
          y = 457 - 387 * f,
          x = 256 + sin(f * PI) * 12
        line(x, y + 16, x, y - 5, 6 * (1 - f) + 1, 0x91b254)
        for (const side of [-1, 1]) {
          const len = (palm ? 205 : 160) * Math.pow(sin(f * PI), 0.72) + 22
          leaf(
            x,
            y,
            side * r(palm ? 0.79 : 1.11, palm ? 1.34 : 1.42),
            len * r(0.82, 1.08),
            palm ? 14 : 24,
            tint(palm ? 0x63983f : 0x72ab3d, r(0.62, 1.22)),
            side * r(5, 42),
          )
        }
      }
      leaf(256, 97, 0, 82, 23, 0x8abc4b)
      line(256, 498, 256, 463, 8, 0x779144)
    } else if (i === 8 || i === 15) {
      leaf(250, 499, 0.01, 484, i === 8 ? 429 : 219, i === 8 ? 0x4e9a3d : 0x84ad45, 19, true)
    } else if (i === 10) {
      for (let j = 0; j < 98; j++) {
        const x = r(90, 422)
        leaf(
          x,
          489,
          r(-0.37, 0.37),
          r(145, 415),
          r(7, 33),
          tint(0x7da438, r(0.44, 1.37)),
          (x - 256) * r(0.05, 0.64),
        )
      }
    }
    ctx.restore()
  }
  return canvasTexture(ctx)
}
// A single atlas keeps lettering and ornaments readable without one material per sign.
export const signHeight = 3072
export function signTexture() {
  const ctx = canvas(2048, signHeight)
  const chinese = language === 'zh'
  const cream = '#ffe4a5'
  const signs = [
    ...shops.map((shop) => [shop.name, shop.kind, css(shop.color)]),
    ['Sunspire', 'UPPER BRIDGE', '#24544c'],
    ['Willow', 'LOWER BRIDGE', '#795030'],
    ['Miralume', 'RIVER LINE', '#20494a'],
    ['Lirio', 'ESPRESSO  •  LATTE', '#203931'],
    ['Casa Sol', 'BREAD  •  PASTRY', '#393028'],
    ['Nube', 'JASMINE   •   OOLONG', '#263321'],
    ['Azul', 'HAND THROWN', '#21545c'],
    ['Cascade Bridge', 'RIVER PASSAGE', '#165959'],
    ['Nube Upstairs', 'TEA LOUNGE', '#375537'],
    ['Nube Downstairs', 'TEA COUNTER', '#613c26'],
    ['Sunspire Bridge', 'WEST PASSAGE', '#205661'],
    ['Riverglass Arcade', 'UNDERWATER WALK', '#006b72'],
    ['Jellyfish Grotto', 'SOUTH GALLERY', '#47407c'],
    ['Seabed Dome', 'NORTH GALLERY', '#00716f'],
    ['Lirio Terrace', 'WEST EXIT', '#435745'],
    ['Sunwater Market', 'EAST EXIT', '#763d25'],
    ['Windmill Meadow', 'WEST SUMMIT', '#7b4025'],
    ['Brass Star Deck', 'EAST SUMMIT', '#343d75'],
    ['Ribbon Skybridge', 'RIDGE CROSSING', '#994324'],
    ['Cloudrest Point', 'WEST DESCENT', '#2b5237'],
    ['Nube', 'EAST DESCENT', '#315349'],
  ]
  for (let i = 0; i < signs.length; i++) {
    ctx.save()
    ctx.translate((i % 2) * 1024, Math.floor(i / 2) * 192)
    ctx.scale(1, 192 / 256)
    const [name, tag, bg] = signs[i]
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, bg)
    g.addColorStop(1, '#1d221f')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 1024, 256)
    ctx.strokeStyle = '#dfa955'
    ctx.lineWidth = 3
    ctx.strokeRect(15, 15, 994, 226)
    ctx.lineWidth = 1
    ctx.strokeRect(22, 22, 980, 212)
    ctx.fillStyle = cream
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = chinese ? '700 112px CanyonSC, serif' : 'italic 137px Georgia, serif'
    if (chinese) ctx.letterSpacing = '12px'
    ctx.fillText(t(name), 512, chinese ? 100 : 106, 851)
    ctx.font = chinese ? '600 39px CanyonSC, sans-serif' : 'bold 32px Avenir Next, sans-serif'
    ctx.letterSpacing = '10px'
    ctx.fillText(t(tag).toUpperCase(), 512, 201, 780)
    for (const x of [59, 965]) {
      ctx.beginPath()
      ctx.moveTo(x, 95)
      ctx.lineTo(x + 13, 128)
      ctx.lineTo(x, 161)
      ctx.lineTo(x - 13, 128)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }
  // Six framed prints use the last row of the same texture as the signs.
  shops.forEach((shop, i) => housePrint(ctx, shop.color, shop.name, i))
  housePrint(ctx, 0x275357, 'Miralume', 5)
  return canvasTexture(ctx, 8)
}

function housePrint(ctx: Ctx, color: number, title: string, tile: number) {
  const w = 340,
    h = 512
  const r = random(435 + tile)
  const paper = '#ffeecc',
    cream = '#ffe4a7',
    ink = '#213c3a',
    gold = '#e3a664'
  ctx.save()
  ctx.translate(tile * w, signHeight - h)
  ctx.fillStyle = css(color)
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = tile === 0 || tile === 5 ? paper : '#162e2a'
  ctx.fillRect(9, 9, w - 18, h - 18)
  ctx.lineWidth = 2
  ctx.strokeStyle = gold
  ctx.strokeRect(18, 18, w - 36, h - 36)
  ctx.save()
  ctx.beginPath()
  ctx.arc(170, 199, 128, PI, TAU)
  ctx.lineTo(298, 292)
  ctx.lineTo(42, 292)
  ctx.closePath()
  ctx.clip()
  const g = ctx.createLinearGradient(0, 75, 0, 274)
  g.addColorStop(0, tile === 0 || tile === 5 ? '#8bc4c1' : css(color))
  g.addColorStop(1, '#f7c77d')
  ctx.fillStyle = g
  ctx.fillRect(28, 58, 281, 264)
  const oval = (x: number, y: number, a: number, b: number, c: string, angle = 0) => {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.ellipse(x, y, a, b, angle, 0, TAU)
    ctx.fill()
  }
  oval(185, 139, 37, 37, cream)
  for (let j = 0; j < 3; j++) {
    ctx.fillStyle = ['#619390', '#376a61', '#1b4b46'][j]
    ctx.beginPath()
    ctx.moveTo(0, 315)
    for (let x = 0; x <= 341; x += 4)
      ctx.lineTo(x, 132 + 31 * j + 42 * sin(x * 0.028 + 2 * j) + r(-9, 9) + 52 * sin((PI * x) / 340))
    ctx.lineTo(340, 315)
    ctx.closePath()
    ctx.fill()
  }
  if (tile === 0 || tile === 5) {
    ctx.fillStyle = '#409d9b'
    ctx.fillRect(0, 240, w, 58)
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = i % 2 ? '#82c5b5' : '#dcdeb4'
      ctx.fillRect(r(45, 278), r(242, 292), r(8, 54), r(1, 4))
    }
    ctx.strokeStyle = ink
    ctx.lineWidth = 13
    ctx.beginPath()
    ctx.ellipse(181, 266, 143, 91, 0, PI, TAU)
    ctx.stroke()
    ctx.strokeStyle = paper
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.ellipse(181, 261, 143, 91, 0, PI, TAU)
    ctx.stroke()
    for (const x of [84, 237]) {
      ctx.fillStyle = ink
      ctx.fillRect(x, 156, 4, 48)
      oval(x + 2, 154, 6, 10, gold)
    }
  } else if (tile === 1 || tile === 4) {
    oval(226, 227, 36, 31, paper)
    oval(226, 227, 26, 20, ink)
    oval(161, 265, 103, 16, paper)
    ctx.fillStyle = paper
    ctx.beginPath()
    ctx.ellipse(161, 191, 81, 74, 0, 0, PI)
    ctx.fill()
    oval(161, 191, 81, 22, paper)
    oval(161, 191, 73, 16, tile === 1 ? '#763e26' : '#909750')
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = paper
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(128 + i * 32, 173)
      ctx.bezierCurveTo(160 + i * 32, 142, 96 + i * 32, 143, 137 + i * 32, 105)
      ctx.stroke()
    }
  } else if (tile === 2) {
    oval(170, 244, 114, 30, cream)
    for (let i = -2; i <= 2; i++) {
      oval(170 + 36 * i, 199 + 6 * i * i, 31, 45 - 3 * i * i, '#79301d', i * 0.35)
      oval(170 + 36 * i, 193 + 6 * i * i, 28, 39 - 3 * i * i, gold, i * 0.35)
      oval(165 + 36 * i, 180 + 6 * i * i, 13, 6, paper, i * 0.35)
    }
  } else {
    oval(170, 219, 67, 61, '#168a8b')
    ctx.fillStyle = '#168a8b'
    ctx.fillRect(140, 123, 60, 69)
    oval(170, 125, 35, 7, paper)
    for (let i = -3; i <= 3; i++) oval(170 + i * 18, 215, 6, 16, cream, 0.34 * i)
    for (const y of [181, 239, 244]) {
      ctx.fillStyle = cream
      ctx.fillRect(107, y, 126, 3)
    }
  }
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.fillStyle = tile === 0 || tile === 5 ? ink : paper
  const chinese = language === 'zh'
  ctx.font = chinese ? '650 38px CanyonSC, serif' : 'italic 43px Georgia, serif'
  ctx.fillText(t(title), 170, chinese ? 344 : 351, 260)
  const notes = [
    ['BOOKS   &   MAPS', 'River charts and tales'],
    ['HOUSE COFFEE', 'Orange peel   •   Cane sugar'],
    ['FRESHLY BAKED', 'Honey rolls   •   Sourdough'],
    ['RIVER CLAY', 'Small-batch ceramics'],
    ['CLOUD TEA', 'Jasmine   •   Oolong'],
    ['SUNSPIRE BRIDGE', 'Miralume Canyon'],
  ]
  ctx.font = chinese ? '650 20px CanyonSC, serif' : 'bold 16px Avenir Next, sans-serif'
  ctx.letterSpacing = '2px'
  ctx.fillText(t(notes[tile][0]), 170, 403, 277)
  ctx.letterSpacing = '0px'
  ctx.font = chinese ? '500 19px CanyonSC, serif' : 'italic 20px Georgia, serif'
  ctx.fillText(t(notes[tile][1]), 170, 442, 276)
  ctx.fillStyle = gold
  ctx.fillRect(143, 374, 54, 2)
  ctx.restore()
}
// Periodic, independent noise channels for flow, wind, clouds and mist.
export function noiseTexture() {
  const size = 256,
    r = random(179)
  const bytes = new Uint8Array(size * size * 4)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(r(0, 256))
  const t = new T.DataTexture(bytes, size, size)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
