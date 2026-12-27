import type { PerspectiveCamera } from 'three'
import { v, type V, lerp, clamp, PI, TAU, sin, cos } from './math.ts'
import type { NoteId } from './observations.ts'
import { millRoom, starRoom, type SummitRoom } from './trails.ts'
import { rayAt, turtleAt, shoalAt } from './marine.ts'

// Set the sight line a little below the subject, leaving space for the
// notebook at the bottom of the screen. The animals keep moving while
// the notebook is open, so track their actual position every frame.
export function frameNote(cam: PerspectiveCamera, id: NoteId, t: number) {
  const portrait = clamp((1.19 - cam.aspect) / 0.66)
  const shot = (eye: V, target: V, fov: number, lift = 0.167) => {
    cam.position.copy(eye)
    cam.fov = lerp(fov, Math.min(94, fov * 1.56), portrait)
    const distance = target.distanceTo(eye)
    target.y -= 2 * distance * Math.tan((cam.fov * PI) / 360) * lift
    cam.lookAt(target)
    cam.updateProjectionMatrix()
  }
  const room = (p: SummitRoom, d: number, h: number, u = 0) =>
    v(p.x + sin(p.yaw) * d + cos(p.yaw) * u, 60 + h, -p.s + cos(p.yaw) * d - sin(p.yaw) * u)
  switch (id) {
    case 'millstone':
      shot(room(millRoom, 2.81, 1.7, -0.38), room(millRoom, -0.39, 1.27, -0.11), 84, 0.134)
      break
    case 'orrery':
      shot(room(starRoom, 3.34, 2.64, -0.11), room(starRoom, -0.52, 1.81), 54, 0.141)
      break
    case 'shoal':
      shot(v(-12.4, -7.58, -29.86), shoalAt(t), 64, 0.158)
      break
    case 'ray':
      shot(v(11.8, -7.23, -25.83), rayAt(t), 47)
      break
    case 'jellies':
      shot(v(0, -7.48, -1.71), v(0, -6.73, 1.78), 69)
      break
    case 'turtle':
      shot(v(0, -7.55, -57.43), turtleAt(t), 54)
      break
    case 'coral':
      shot(v(-2.08, -7.28, -38.61), v(-5.21, -7.69, -39.42), 68, 0.139)
      break
    case 'mill':
      shot(v(-27.38, 62.18, -40.85), v(-42.68, 67.51, -46.46), 80, 0.093)
      break
    case 'flock':
      shot(v(0.11, 56.52, -40.45), v(0.65, 56.31, -29.41), 63, 0.117)
      break
    case 'scope':
      shot(v(31.15, 62.94, -32.56), v(20, 175, -18), 29, 0)
      break
  }
}

export const constellations = [
  {
    name: 'The Sea Turtle Stars',
    zh: '海龟星群',
    text: 'Soft stars gather into a rounded shell, carrying the night mist across the canyon.',
    chinese: '几粒星子拢成圆润龟背，正驮着夜雾慢慢游过峡谷。',
    lines: [
      [
        [-32, 18],
        [-24, -5],
        [-15, -23],
        [5, -33],
        [25, -25],
        [33, -4],
        [21, 18],
        [2, 32],
        [-22, 29],
        [-32, 18],
      ],
      [
        [5, -33],
        [19, -54],
        [38, -65],
        [52, -54],
        [48, -36],
        [25, -25],
      ],
      [
        [-15, -23],
        [-46, -40],
        [-69, -33],
        [-38, -19],
        [-24, -5],
      ],
      [
        [33, -4],
        [54, 4],
        [61, 25],
        [48, 19],
        [21, 18],
      ],
      [
        [-32, 18],
        [-52, 35],
        [-22, 29],
        [-14, 52],
        [2, 32],
      ],
      [
        [-24, -5],
        [6, -11],
        [21, 18],
      ],
      [
        [6, -11],
        [5, -33],
      ],
    ],
  },
  {
    name: 'The Wind Sail Stars',
    zh: '风帆星群',
    text: 'Pale stars billow into a silver sail, catching the evening breeze above the ridge.',
    chinese: '星光鼓起一方银白风帆，轻轻兜住掠过山脊的晚风。',
    lines: [
      [
        [-62, 19],
        [-11, 24],
        [60, 14],
        [32, 43],
        [-34, 48],
        [-62, 19],
      ],
      [
        [-11, 24],
        [-5, -57],
        [19, -39],
        [34, -17],
        [46, 2],
        [-11, 9],
      ],
      [
        [-8, -39],
        [-46, -4],
        [-55, 12],
        [-11, 9],
      ],
      [
        [-5, -57],
        [-31, -62],
        [-11, -49],
      ],
    ],
  },
  {
    name: 'The Flying Swallow Stars',
    zh: '飞燕星群',
    text: "Tiny stars trace a swallow's wings, dipping past the edges of drifting clouds.",
    chinese: '碎星裁出一对灵巧燕翼，像刚从云梢轻盈掠过天际。',
    lines: [
      [
        [-68, -41],
        [-32, -34],
        [-4, -12],
        [6, -22],
        [19, -23],
        [11, -15],
        [32, -22],
        [68, -17],
        [36, -6],
        [8, 17],
        [14, 56],
        [-7, 34],
        [-40, 46],
        [-19, 12],
        [-41, -19],
        [-68, -41],
      ],
      [
        [-4, -12],
        [-19, 12],
        [-7, 34],
        [8, 17],
        [11, -15],
      ],
    ],
  },
]

// The etched finder and star positions share one viewBox, independent of
// screen orientation. These are imaginary star groups from the canyon.
export function finder(index: number) {
  const { lines } = constellations[index]
  const stars = new Set<string>()
  let ink = ''
  for (let j = 0; j < 96; j++) {
    const a = (j * TAU) / 96,
      x = sin(a),
      y = cos(a),
      r = j % 12 === 0 ? 82 : j % 4 === 0 ? 86 : 89
    ink += `<path d="M${x * r} ${y * r}L${92 * x} ${92 * y}"/>`
  }
  let shape = ''
  for (const path of lines) {
    const p = path.map(([x, y]) => x + ',' + y)
    for (const star of p) stars.add(star)
    shape += `<polyline points="${p.join(' ')}"/>`
  }
  let lights = ''
  for (const [j, star] of [...stars].entries()) {
    const size = j % 4 === 1 ? 1.38 : j % 3 === 0 ? 0.97 : 0.69
    lights += `<g transform="translate(${star}) scale(${size})"><circle r="1.43"/><path d="M0-6Q0 0 5 0Q0 0 0 6Q0 0-5 0Q0 0 0-6Z"/><circle r="4.8" fill-opacity=".1"/></g>`
  }
  return `<svg viewBox="-100 -100 200 200" aria-hidden="true">
    <g stroke="#fad488" stroke-width=".52" fill="none">
      <circle r="99" stroke-width="1.5"/><circle r="95"/><circle r="92"/>${ink}
    </g>
    <g class="asterism" stroke="#a4dcff" stroke-width=".56" fill="none">${shape}</g>
    <g class="starlight" fill="#fff9e4">${lights}</g>
  </svg>`
}
