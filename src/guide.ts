import { type Point } from './routes.ts'
import {
  banks,
  bridges,
  back,
  shore,
  shops,
  flights,
  SOUTH,
  NORTH,
  HIGH,
  LOW,
  quay,
  entrance,
} from './layout.ts'
import { westGate, westBend, eastBend, tea, stair, cascade } from './circuit.ts'
import type { Explorer } from './explorer.ts'
import { PI, sin, cos, random, lerp } from './math.ts'
import { art } from './icons.ts'
import { t, language, walkToLabel } from './locale.ts'

export interface Place extends Point {
  title: string
  symbol: string
  id: string
  hint: string
  yaw: number
}
export const locations: Place[] = [
  ...shops.map((sh, i) => ({
    title: sh.name,
    symbol: ['book', 'cup', 'pastry', 'pottery', 'leaf'][i],
    id: sh.id,
    x: sh.side * (entrance(sh) + sh.depth - 3.42),
    s: sh.s,
    yaw: sh.side * PI * 0.5,
    hint: sh.kind,
  })),
  {
    title: 'Sunspire Passage',
    symbol: 'tunnel',
    id: 'passage',
    x: westGate + 1.37,
    s: HIGH,
    yaw: -PI / 2,
    hint: 'West entrance',
  },
  {
    title: 'Cascade Bridge',
    symbol: 'bridge',
    id: 'cascade',
    x: 0,
    s: cascade.s,
    yaw: PI / 2,
    hint: 'Waterfall crossing',
  },
  {
    title: 'Nube Upstairs',
    symbol: 'cup',
    id: 'nube-upper',
    x: 18.24,
    s: tea.s,
    layer: 1,
    yaw: -PI / 2,
    hint: 'Upper tea lounge',
  },
  { title: 'Sunspire Bridge', symbol: 'bridge', id: 'high', x: 0, s: HIGH, yaw: PI, hint: 'Upper crossing' },
  { title: 'Willow Bridge', symbol: 'bridge', id: 'low', x: 0, s: LOW, yaw: 0, hint: 'Lower crossing' },
  {
    title: 'Boat Landing',
    symbol: 'boat',
    id: 'boat',
    x: -5.44,
    s: quay.s,
    yaw: PI * 0.5,
    hint: 'River cruise',
  },
  { title: 'Cloudrest Point', symbol: 'sun', id: 'view', x: -12.9, s: 71.34, yaw: 0.68, hint: 'Overlook' },
  {
    title: 'Lirio Terrace',
    symbol: 'pin',
    id: 'start',
    x: -11.4,
    s: 0.21,
    yaw: 0.354,
    hint: 'Starting point',
  },
]
const sx = (x: number) => +(324 + x * 6.43).toFixed(1)
const sy = (s: number) => +(484 - s * 4.8).toFixed(1)
const points = (list: Point[]) => list.map((p) => sx(p.x) + ',' + sy(p.s)).join(' ')
export function mapArt() {
  const r = random(1364)
  let svg = `<svg id="chart" aria-label="${t('Walking routes and destinations')}" viewBox="0 0 648 660" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="paper" x2=".5" y2="1"><stop stop-color="#f4eedb"/><stop offset="1" stop-color="#e7ddc0"/></linearGradient>
      <linearGradient id="stream" x1="0" x2=".9" y2=".3"><stop stop-color="#448c8b"/><stop offset=".5" stop-color="#88c6bb"/><stop offset="1" stop-color="#368688"/></linearGradient>
      <g id="mapTree" stroke="#577958" fill="#88a474" stroke-width=".8"><path d="M0-10 -5-2h2l-4 6 7-1 7 1-4-6h2z"/><path d="M0-4V7" fill="none"/></g>
    </defs>
    <rect width="648" height="660" fill="url(#stream)" rx="5"/>`
  for (let i = 0; i < 91; i++) {
    const x = r(194, 425),
      y = r(0, 660),
      w = r(8, 26)
    svg +=
      '<path d="M' +
      x +
      ' ' +
      y +
      'q' +
      w * 0.5 +
      ' -2 ' +
      w +
      ' 0t' +
      w +
      ' 0" opacity=".46" stroke="#eaf6d3" fill="none" stroke-width="1"/>'
  }
  for (const side of banks) {
    const edge = side === 1 ? 648 : 0
    const sample = Array.from({ length: 148 }, (_, j) => 102 - j)
    const coast = sample.map((s) => ({
      s,
      x: side * (shore(side, s) + 2 + sin(s * 0.58) * 0.67 + cos(s * 0.19) * 1.74),
    }))
    svg +=
      '<polygon points="' +
      edge +
      ',0 ' +
      points(coast) +
      ' ' +
      edge +
      ',660" fill="url(#paper)" stroke="#428484" stroke-width="2"/>'
    for (let k = 1; k < 29; k++) {
      const arr = coast.map((p) => ({
        s: p.s,
        x:
          p.x +
          side * (1 + k * 1.47 + 0.58 * sin(p.s * 0.263 + k * 0.54) + 1.3 * cos(p.s * 0.133 + k * 0.42)),
      }))
      svg +=
        '<polyline fill="none" stroke="#76906d" stroke-width="' +
        (k % 4 ? 0.72 : 1.26) +
        '" opacity=".33" points="' +
        points(arr) +
        '"/>'
    }
    for (let i = 0; i < 88; i++) {
      const p = { x: r(26, 51) * side, s: r(-38, 86) },
        x = sx(p.x),
        y = sy(p.s)
      if (locations.some((q) => Math.abs(sy(q.s) - y) < 23 && side * q.x >= 0)) continue
      if (x > 535 && y < 110) continue
      svg +=
        '<use href="#mapTree" transform="translate(' +
        x +
        ' ' +
        y +
        ') scale(' +
        r(0.58, 1.29) +
        ')" opacity=".65"/>'
    }
    const list = Array.from({ length: NORTH - SOUTH + 1 }, (_, i) => NORTH - i)
    const a = points(list.map((s) => ({ s, x: side * shore(side, s) }))),
      b = points(list.reverse().map((s) => ({ s, x: side * back(side, s) })))
    svg += '<polygon points="' + a + ' ' + b + '" fill="#fff7db" stroke="#96795a" stroke-width="1.6"/>'
    for (const f of flights(side)) {
      const num = f.steps * 0.54
      for (let k = 0; k < num; k++) {
        const s = lerp(f.start, f.end, k / num)
        svg +=
          '<path d="M' +
          sx(side * (shore(side, s) + 0.33)) +
          ' ' +
          sy(s) +
          ' H' +
          sx(side * (back(side, s) - 0.33)) +
          '" stroke="#bda283" stroke-width="1.35"/>'
      }
    }
  }
  for (const b of bridges) {
    const l = sx(-shore(-1, b.s)),
      r = sx(shore(1, b.s)),
      h = b.half * 9.6
    svg +=
      '<rect x="' +
      (l - 1) +
      '" y="' +
      (sy(b.s) - h / 2) +
      '" width="' +
      (r - l + 2) +
      '" height="' +
      h +
      '" fill="#fff6dc" stroke="#8b7150" stroke-width="2"/>'
  }
  // Dotted paths run inside the cliff. Only the bridge crosses open water.
  const crossing = `M${sx(cascade.left)} ${sy(cascade.s)}H${sx(cascade.right)}`
  const passages = `M${sx(westGate + 1)} ${sy(HIGH)}H${sx(westBend)}V${sy(cascade.s)}H${sx(cascade.left)}
    M${sx(cascade.right)} ${sy(cascade.s)}H${sx(eastBend)}V${sy(tea.s)}H${sx(tea.x)}`
  const stairs = `M${sx(stair.low)} ${sy(tea.s)}V${sy(stair.turn + 1)}H${sx(stair.high)}V${sy(tea.s)}`
  const pier = `M${sx(-shore(-1, quay.s))} ${sy(quay.s)}H${sx(quay.edge - 0.8)}V${sy(-30.62)}
    M${sx(quay.edge - 0.8)} ${sy(quay.s)}V${sy(-22.6)}`
  svg += `<g fill="none" stroke-linejoin="round">
    <path d="${passages}" stroke="#82694c" stroke-width="14"/>
    <path d="${passages}" stroke="#fff2c9" stroke-width="10"/>
    <path d="${passages}" stroke="#7f5d3d" stroke-width="2.2" stroke-dasharray="5 4"/>
    <path d="${crossing}" stroke="#8b7150" stroke-width="20"/>
    <path d="${crossing}" stroke="#fff6dc" stroke-width="16"/>
    <path d="${stairs}" stroke="#8b7150" stroke-width="10"/>
    <path d="${stairs}" stroke="#fff6dc" stroke-width="7"/>
    <path d="${stairs}" stroke="#b59161" stroke-width="7" stroke-dasharray="1 3"/>
    <path d="${pier}" stroke="#846a47" stroke-width="14"/><path d="${pier}" stroke="#ebc98d" stroke-width="11"/>
  </g>`
  svg += `<g transform="translate(590 59)" text-anchor="middle" fill="#355754"><circle r="23" fill="none" stroke="currentColor"/><path d="M0-27 7 10 0 5 -7 10Z"/><path d="M0 23 5 9 0 7 -5 9Z" fill="#b8834c"/><text y="-30" font-size="13">${language === 'zh' ? '北' : 'N'}</text></g>
    ${
      language === 'zh'
        ? '<text x="324" y="330" style="writing-mode:vertical-rl" text-anchor="middle" font-size="16" letter-spacing="6" fill="#205858">映光河</text>'
        : '<text x="-332" y="326" font-size="14" letter-spacing="5" font-style="italic" text-anchor="middle" fill="#205858" transform="rotate(-90)">RÍO MIRALUME</text>'
    }
    <polyline id="routeLine" fill="none" stroke-dasharray="5 4" stroke="#b34520" stroke-width="2.7" stroke-linecap="round"/>`
  for (const loc of locations) {
    const x = sx(loc.x),
      y = sy(loc.s) - (loc.layer ? 12 : 0),
      sg = Math.sign(loc.x)
    const bridge = loc.symbol === 'bridge'
    const tx = bridge ? 0 : loc.layer ? 43 : loc.id === 'boat' ? -99 : sg * 22
    const ty = bridge ? -23 : loc.layer ? -45 : loc.id === 'boat' ? 25 : loc.id === 'start' ? -4 : 5
    const alignment = bridge ? 'middle' : sg > 0 ? 'start' : 'end'
    svg += `<g tabindex="0" role="button" data-dest="${loc.id}" aria-label="${walkToLabel(loc.title)}" class="dest" transform="translate(${x} ${y})">
      <title>${walkToLabel(loc.title)} · ${t(loc.hint)}</title>
      <path d="M0 0L${tx} ${ty - 5}" stroke="#736445" stroke-width="1.1" fill="none"/>
      <circle r="26" fill="transparent" stroke="none"/>
      <circle r="17.2" fill="#fbf5db" stroke="#b28a51" stroke-width="1.45"/>
      <circle r="14.5" class="pin" fill="#1b514c"/>
      <g stroke="#fff9dd" transform="translate(-9 -9) scale(.75)" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="none">${art(loc.symbol)}</g>
      <text x="${tx}" y="${ty}" text-anchor="${alignment}" font-size="19" font-weight="600" fill="#233e39" stroke="#f4edda" stroke-width="5.9" stroke-linejoin="round" paint-order="stroke">${t(loc.title)}</text>
    </g>`
  }
  svg += `<g id="you" pointer-events="none"><circle r="12" fill="#fff6d7" stroke="#6f4f31" stroke-width="1"/><path d="M0-11 8 9 0 5 -8 9Z" fill="#dc5a2f" stroke="#98381f" stroke-width="1"/></g></svg>`
  return svg
}
export function refreshChart(player: Explorer, seen: Set<string>) {
  const q = (id: string) => document.getElementById(id)!
  q('you').setAttribute(
    'transform',
    'translate(' + sx(player.x) + ' ' + sy(player.s) + ') rotate(' + (player.yaw * 180) / PI + ')',
  )
  q('routeLine').setAttribute('points', points([player, ...player.route]))
  for (const dest of document.querySelectorAll<SVGGElement>('.dest'))
    dest.classList.toggle('stamped', seen.has(dest.dataset.dest!))
}
