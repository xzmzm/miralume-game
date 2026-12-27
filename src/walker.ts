import type { Layer } from './circuit.ts'
import * as T from 'three'
import { Batch } from './geo.ts'
import { type V, v, random, PI, TAU, clamp, ease, cos, sin, rot, lerp, fract, tint, damp } from './math.ts'
import type { Paths } from './layout.ts'
import type { Painter } from './render.ts'

const linen = 0xffe8bf,
  leather = 0x7c3d23,
  brass = 0xefb253,
  indigo = 0x184649,
  scarlet = 0xd54121
const skins = [0xce875a, 0x945136, 0xe2a276, 0xb56f49, 0x834c37, 0xe6ab82]
const hairDyes = [0x2f211c, 0x39271f, 0x532c1a, 0x251e21, 0x9e8b74, 0x242021]
const jackets = [
  0x9b5139, 0x476d59, 0x475563, 0xf1ddae, 0xd28b3a, 0x3c7c79, 0x682934, 0x4b6780, 0x473c42, 0x6d7131,
]
const darks = [0x2d4142, 0x342a2b, 0x33434e, 0x644a32, 0x6d6353]
function softBox(b: Batch, p: V, w: number, h: number, d: number, r: number, c: number, angle = 0) {
  const profile = [
    [0, r],
    [r * 0.2, r * 0.4],
    [r, 0],
    [h - r, 0],
    [h - r * 0.2, r * 0.4],
    [h, r],
  ]
  const g = b.geo('flat')
  const q = rot(0, angle)
  g.grid(
    24,
    5,
    (u, t, _i, j) => {
      const [y, off] = profile[j]
      const a = u * TAU
      const x = Math.sign(sin(a)) * Math.pow(Math.abs(sin(a)), 0.46) * (w * 0.5 - off)
      const z = Math.sign(cos(a)) * Math.pow(Math.abs(cos(a)), 0.46) * (d * 0.5 - off)
      return {
        p: v(x, y - h * 0.5, z)
          .applyQuaternion(q)
          .add(p),
        c: tint(c, 0.82 + 0.18 * t),
      }
    },
    c,
    true,
  )
  b.box(p, w - 2 * r, h, d - 2 * r, c, 'flat', angle)
}
function ribbon(b: Batch, p: V, len: number, width: number, c: number) {
  const at = (u: number, w: number) =>
    v(
      p.x + (u - 0.5) * width * (1 - w * 0.25) + 0.024 * sin(w * 6),
      p.y - len * w - (1 - Math.abs(u * 2 - 1)) * 0.047 * w,
      p.z - 0.058 * sin(w * 2.8) - 0.016 * sin(u * 6 + w * 4) - w * 0.058,
    )
  b.geo('cloth').grid(5, 13, (u, w) => ({ p: at(u, w), c: tint(c, 0.9 + 0.1 * sin(u * 8 + w * 3)) }))
  for (const u of [0.081, 0.92]) {
    const line = Array.from({ length: 11 }, (_, i) => at(u, i / 10).add(v(0, 0, -0.003)))
    b.tube(line, 0.0025, 0xf6bd61, 'flat', 4)
  }
}
interface Outfit {
  coat: number
  pants: number
  hair: number
  skin: number
  female: boolean
  hat: boolean
  hero: boolean
  seed: number
  vendor: boolean
}
function headMesh(b: Batch, look: Outfit) {
  const { hero, female, hair, skin, hat } = look
  const detail = hero ? 28 : 14
  // Origin just below the chin, facing local +Z.
  b.lathe(
    v(),
    [
      [0.025, 0.029, 0.053, 0, 0.045, 0.8],
      [0.038, 0.064, 0.083, 0, 0.031, 0.81],
      [0.067, 0.093, 0.103, 0, 0.013, 0.95],
      [0.11, 0.108, 0.112, 0, 0.008],
      [0.148, 0.112, 0.117, 0, 0.003],
      [0.205, 0.112, 0.113],
      [0.245, 0.094, 0.093],
      [0.269, 0.056, 0.059],
      [0.274, 0.001, 0.001],
    ],
    skin,
    'skin',
    detail,
  )
  for (const i of [-1, 1]) {
    b.oval(v(i * 0.108, 0.116, 0), 0.023, 0.038, 0.019, skin, 'skin', 0, 9)
    b.oval(v(i * 0.043, 0.129, 0.11), 0.02, 0.012, 0.01, 0xffeed7, 'skin', rot(0, i * 0.27), 10)
    b.oval(v(i * 0.044, 0.129, 0.117), 0.0114, 0.012, 0.0065, 0x33211a, 'flat', 0, 9)
    b.oval(v(i * 0.044, 0.142, 0.114), 0.023, 0.0035, 0.005, hair, 'flat', rot(0, i * 0.28, i * 0.053), 8)
    b.oval(v(i * 0.048, 0.161, 0.106), 0.024, 0.0043, 0.008, hair, 'flat', rot(0, i * 0.38, -i * 0.15), 8)
    b.oval(v(i * 0.044 - 0.003, 0.134, 0.124), 0.0032, 0.0032, 0.002, linen, 'ink', 0, 6)
    if (female) {
      b.ring(v(i * 0.118, 0.08, 0.008), 0.014, 0.0037, brass, 'gold', rot(PI * 0.49), 10)
      b.oval(v(i * 0.118, 0.061, 0.008), 0.006, 0.009, 0.006, 0x2fc3ae, 'gold', 0, 8)
    }
  }
  b.oval(v(0, 0.105, 0.117), 0.016, 0.018, 0.014, tint(skin, 1.04), 'skin', 0, 9)
  b.tube(
    Array.from({ length: 9 }, (_, i) => {
      const u = (i - 4) * 0.25
      return v(u * 0.027, 0.069 + 0.008 * u * u, 0.118 - 0.0037 * u * u)
    }),
    0.0038,
    0x8c3c33,
    'skin',
    6,
  )
  if (look.seed === 3 || look.seed === 9) {
    for (const d of [-1, 1])
      b.ring(v(d * 0.047, 0.132, 0.129), 0.033, 0.0028, brass, 'gold', rot(PI * 0.5), 20)
    b.rod(v(-0.015, 0.139, 0.13), v(0.015, 0.139, 0.13), 0.0035, 0.0035, brass, 'gold', 5)
  }
  b.oval(v(0, 0.185, -0.037), 0.129, 0.123, 0.124, hair, 'flat', 0, detail, 0.82)
  b.oval(v(0, 0.237, 0.012), 0.121, 0.083, 0.114, hair, 'flat', rot(0, 0, 0.12), detail, 0.79)
  for (const i of [-1, 1]) {
    b.oval(v(0.098 * i, 0.179, 0.044), 0.03, 0.075, 0.061, hair, 'flat', rot(-0.3, 0, -i * 0.138), 10)
    if (female) {
      b.oval(v(i * 0.078, 0.12, -0.065), 0.058, 0.129, 0.092, hair, 'flat', rot(0.13, 0, -i * 0.07), 11)
      b.oval(
        v(i * 0.109, 0.105, 0.057),
        0.015,
        0.087,
        0.021,
        tint(hair, 1.08),
        'flat',
        rot(-0.11, 0, -i * 0.092),
        10,
      )
    }
  }
  if (female && !hero) {
    const petals = look.seed === 2 ? 0xfd7951 : look.seed === 6 ? 0xfda526 : 0xffead6
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3
      b.oval(
        v(0.091 + 0.021 * sin(a), 0.208 + 0.021 * cos(a), 0.094 - 0.009 * sin(a)),
        0.012,
        0.019,
        0.007,
        petals,
        'cloth',
        rot(0, 0.33, -a),
        8,
      )
    }
    b.oval(v(0.091, 0.208, 0.101), 0.015, 0.016, 0.009, 0xffaa31, 'flat', 0, 8)
  }
  const hairCount = hero ? 13 : 6
  for (let j = 0; j < hairCount; j++) {
    const x = (j / (hairCount - 1)) * 0.19 - 0.095
    b.oval(
      v(x, 0.211 + 0.03 * cos((j * TAU) / hairCount), 0.107 - 0.31 * Math.abs(x)),
      0.021,
      0.052,
      0.023,
      tint(hair, 0.91 + sin(j * 3) * 0.16),
      'flat',
      rot(0.42, 0.3, -0.49),
      8,
    )
  }
  if (female) {
    b.oval(v(0.027, 0.103, -0.132), 0.086, 0.085, 0.076, hair, 'flat', 0, detail)
    if (hero) {
      for (let j = 0; j < 9; j++) {
        const a = (j * TAU) / 9
        b.oval(
          v(sin(a) * 0.092, 0.146, -0.086 + cos(a) * 0.051),
          0.038,
          0.106,
          0.055,
          tint(hair, 1 + 0.12 * cos(a * 4)),
          'flat',
          rot(0.23, 0.3, sin(a) * 0.284),
          11,
        )
      }
      b.oval(v(0.02, 0.056, -0.16), 0.053, 0.03, 0.048, 0xb24823, 'cloth', 0, 16)
    }
  } else if (look.seed % 3 === 0) {
    b.oval(v(0, 0.058, 0.058), 0.081, 0.047, 0.068, tint(hair, 1.13), 'flat', 0, 10)
  }
  if (hat) {
    const straw = hero ? 0xefbd73 : 0xd9ac71
    const radius = hero ? 0.306 : 0.239
    // A woven brim with a shallow wave and a darker bound edge.
    const brim = (a: number, t: number) =>
      v(
        radius * t * sin(a),
        0.227 + 0.023 * (1 - t) - t * t * 0.036 + 0.017 * sin(a * 3 + 0.6) * t * t,
        0.006 + radius * 0.975 * t * cos(a),
      )
    b.geo('cloth').grid(
      48,
      7,
      (u, t) => ({ p: brim(TAU * u, lerp(0.35, 1, t)), c: tint(straw, 0.86 + t * 0.13) }),
      straw,
      true,
    )
    const lines = hero ? 9 : 1
    for (let j = 0; j < lines; j++) {
      const t = 1 - j * 0.067
      const line = Array.from({ length: 49 }, (_, i) => brim((i * TAU) / 48, t))
      b.tube(line, j === 0 ? 0.006 : 0.0016, j === 0 ? 0x986035 : tint(straw, 0.87), 'flat', 4)
    }
    b.lathe(
      v(0, 0, 0.006),
      [
        [0.202, 0.145, 0.149],
        [0.239, 0.149, 0.153],
        [0.283, 0.148, 0.151],
        [0.337, 0.13, 0.133],
        [0.35, 0.111, 0.116],
        [0.355, 0.089, 0.095],
        [0.342, 0.058, 0.064],
        [0.339, 0.001, 0.001],
      ],
      straw,
      'cloth',
      detail,
    )
    b.lathe(
      v(0, 0, 0.006),
      [
        [0.222, 0.155, 0.157],
        [0.262, 0.153, 0.156],
        [0.276, 0.152, 0.155],
      ],
      hero ? indigo : 0x673823,
      'cloth',
      detail,
    )
    if (hero) {
      for (const h of [0.227, 0.272]) b.ring(v(0, h, 0.006), 0.155, 0.0027, brass, 'flat', 0, 32)
      b.oval(v(-0.075, 0.243, -0.132), 0.052, 0.022, 0.016, scarlet, 'cloth', rot(-0.1, 0.51, 0.13), 12)
      b.oval(v(-0.107, 0.249, -0.101), 0.021, 0.021, 0.014, brass, 'gold', rot(0, 0.74), 10)
      b.oval(v(-0.108, 0.249, -0.113), 0.011, 0.011, 0.009, 0x268f80, 'gold', rot(0, 0.74), 9)
    }
  }
}
function satchel(b: Batch) {
  // Russet saddle leather with a rolled map, enameled compass, studs and straps.
  for (const i of [-1, 1]) {
    const path = [
      v(i * 0.146, 0.162, -0.109),
      v(i * 0.164, 0.351, -0.091),
      v(i * 0.159, 0.458, -0.05),
      v(i * 0.152, 0.47, 0.012),
      v(i * 0.152, 0.437, 0.101),
      v(i * 0.14, 0.354, 0.146),
      v(i * 0.112, 0.204, 0.112),
      v(i * 0.107, 0.131, 0.077),
    ]
    b.tube(path, 0.021, leather, 'flat', 7)
  }
  softBox(b, v(0, 0.221, -0.16), 0.328, 0.349, 0.154, 0.032, 0x88411f)
  softBox(b, v(0, 0.339, -0.228), 0.32, 0.155, 0.078, 0.022, 0xbd622f)
  softBox(b, v(0, 0.163, -0.251), 0.24, 0.148, 0.064, 0.018, 0x995026)
  softBox(b, v(0, 0.201, -0.278), 0.244, 0.066, 0.037, 0.01, 0xb15d2b)
  b.box(v(0, 0.129, -0.286), 0.036, 0.076, 0.015, 0x5b2817)
  for (const s of [-1, 1]) {
    b.box(v(s * 0.096, 0.345, -0.269), 0.034, 0.132, 0.017, 0x602f1b)
    b.box(v(s * 0.096, 0.284, -0.278), 0.04, 0.029, 0.014, brass, 'gold')
    b.box(v(s * 0.096, 0.283, -0.285), 0.022, 0.014, 0.008, 0x5e2a18)
    for (let i = 0; i < 7; i++)
      b.box(v(s * (0.015 + 0.015 * i), 0.178, -0.299), 0.009, 0.003, 0.004, 0xefac52)
  }
  b.rod(v(0, 0.202, -0.292), v(0, 0.202, -0.312), 0.033, 0.033, brass, 'gold', 16)
  b.rod(v(0, 0.202, -0.313), v(0, 0.202, -0.317), 0.025, 0.025, 0x1a6b69, 'gold', 16)
  b.box(v(0, 0.202, -0.321), 0.017, 0.017, 0.004, 0xffd06c, 'gold', rot(0, 0, PI / 4))
  b.rod(v(-0.163, 0.143, -0.192), v(-0.202, 0.39, -0.21), 0.04, 0.043, linen, 'flat', 12)
  b.rod(v(-0.202, 0.39, -0.21), v(-0.203, 0.394, -0.21), 0.029, 0.029, 0x855131, 'flat', 12)
  for (const y of [0.176, 0.23, 0.311])
    b.col(-0.163 - (y - 0.143) * 0.156, y, -0.192 - (y - 0.143) * 0.08, 0.027, 0.048, leather, 'flat', 11)
  b.lathe(
    v(0.17, 0.08, -0.15),
    [
      [0, 0.041],
      [0.02, 0.056],
      [0.116, 0.054],
      [0.137, 0.031],
      [0.148, 0.032],
    ],
    0x397f7c,
    'gold',
    12,
  )
  b.col(0.17, 0.224, -0.15, 0.034, 0.027, brass, 'gold', 12)
  b.col(0.17, 0.138, -0.15, 0.036, 0.059, leather, 'flat')
  b.tube(
    [v(-0.047, 0.397, -0.157), v(-0.042, 0.438, -0.146), v(0.042, 0.438, -0.146), v(0.047, 0.397, -0.157)],
    0.011,
    0x602b17,
  )
}
function bodyMesh(b: Batch, look: Outfit) {
  const { hero, female, coat, pants, skin, vendor } = look
  const n = hero ? 26 : 12,
    waist = female ? 0.151 : 0.178,
    shoulders = female ? 0.198 : 0.22
  b.lathe(
    v(),
    [
      [-0.054, 0.19, 0.138],
      [0.045, 0.196, 0.144],
      [0.096, 0.177, 0.133],
      [0.151, waist, 0.113],
      [0.208, waist + 0.004, 0.117],
      [0.317, shoulders - 0.016, 0.139, 0, 0.008],
      [0.372, shoulders, 0.127, 0, 0.011],
      [0.429, shoulders, 0.099],
      [0.46, 0.14, 0.085],
      [0.479, 0.089, 0.079],
    ],
    coat,
    'cloth',
    n,
  )
  b.lathe(
    v(),
    [
      [0.04, 0.199, 0.152],
      [0.093, 0.193, 0.146],
      [0.115, 0.184, 0.137],
    ],
    0x552c1c,
    'flat',
    n,
  )
  b.box(v(0, 0.078, 0.149), 0.087, 0.058, 0.012, brass, 'flat')
  b.box(v(0, 0.078, 0.156), 0.063, 0.037, 0.009, leather, 'flat')
  b.lathe(
    v(),
    [
      [0.42, 0.075],
      [0.476, 0.065],
      [0.562, 0.061],
      [0.595, 0.079],
    ],
    skin,
    'skin',
    n,
  )
  b.oval(v(0, -0.012, 0), 0.192, 0.117, 0.142, pants, 'cloth', 0, n, 0.76)
  if (hero) {
    // Tailored waistcoat panels and light cotton undershirt.
    b.geo('cloth').grid(8, 6, (u, t) => {
      const x = (u - 0.5) * (0.087 + 0.12 * t)
      const z = 0.114 + 0.043 * sin(t * PI) - 0.037 * t * t - 1.41 * x * x
      return { p: v(x, 0.151 + t * 0.31, z), c: linen }
    })
    for (const i of [-1, 1]) {
      b.oval(
        v(i * 0.138, 0.312, 0.082),
        0.058,
        0.151,
        0.057,
        0xb64924,
        'cloth',
        rot(0, 0.09 * i, 0.083 * i),
        12,
      )
      b.tube(
        [
          v(i * 0.049, 0.144, 0.116),
          v(i * 0.058, 0.269, 0.147),
          v(i * 0.079, 0.376, 0.139),
          v(i * 0.096, 0.444, 0.084),
        ],
        0.006,
        0xffc171,
        'flat',
        5,
      )
      b.oval(v(i * 0.166, 0.049, 0.08), 0.055, 0.083, 0.05, 0x99512b, 'flat', 0, 10)
    }
    for (let i = 0; i < 4; i++) b.oval(v(0, 0.19 + i * 0.06, 0.147), 0.01, 0.01, 0.01, brass, 'gold', 0, 6)
    b.lathe(
      v(),
      [
        [0.394, 0.119, 0.12],
        [0.436, 0.177, 0.132],
        [0.467, 0.164, 0.118],
        [0.498, 0.127, 0.096],
        [0.501, 0.105, 0.089],
      ],
      scarlet,
      'cloth',
      n,
    )
    b.oval(v(-0.117, 0.438, -0.105), 0.073, 0.054, 0.067, 0xe64e25, 'cloth')
    satchel(b)
  } else if (vendor) {
    const apron = [0x345951, 0x833b27, 0xae5626, 0x135567, 0x4f6a39][look.seed - 9] ?? indigo
    b.box(v(0, 0.216, 0.139), 0.256, 0.391, 0.024, apron, 'cloth')
    for (const d of [-1, 1])
      b.rod(v(d * 0.105, 0.39, 0.143), v(d * 0.129, 0.463, 0.053), 0.02, 0.02, apron, 'flat', 5)
    b.box(v(0, 0.251, 0.153), 0.115, 0.082, 0.01, 0x7f9b89, 'flat')
  } else {
    for (let j = 0; j < 3; j++)
      b.oval(v(0, 0.221 + j * 0.075, 0.137), 0.009, 0.011, 0.01, ivory, 'flat', 0, 5)
    b.lathe(
      v(),
      [
        [0.411, 0.107, 0.109],
        [0.443, 0.131, 0.121],
        [0.475, 0.107, 0.092],
      ],
      tint(coat, 0.72),
      'cloth',
      10,
    )
  }
}
const ivory = 0xf1dca7
function upperSleeve(b: Batch, look: Outfit) {
  const { hero, coat, skin } = look
  const c = hero ? linen : tint(coat, 1.07),
    n = hero ? 18 : 9
  b.lathe(
    v(),
    [
      [-0.242, 0.062, 0.067, 0, 0, 0.82],
      [-0.204, 0.071, 0.074],
      [-0.198, 0.079, 0.079],
      [-0.165, 0.082, 0.086],
      [-0.099, 0.079, 0.083],
      [-0.041, 0.081, 0.089],
      [0.008, 0.081, 0.083],
      [0.046, 0.071, 0.073],
      [0.07, 0.041, 0.048],
      [0.078, 0.003],
    ],
    c,
    'cloth',
    n,
  )
  b.oval(v(0, -0.248, 0), 0.051, 0.083, 0.057, skin, 'skin', 0, n)
  if (hero) {
    b.lathe(
      v(),
      [
        [-0.231, 0.07],
        [-0.225, 0.078],
        [-0.196, 0.08],
        [-0.184, 0.076],
      ],
      0xefcca0,
      'cloth',
      18,
    )
    b.col(0, -0.21, 0, 0.007, 0.081, indigo, 'cloth', 18)
  }
}
function armMesh(b: Batch, side: number, look: Outfit) {
  const { hero, skin } = look
  b.lathe(
    v(),
    [
      [-0.258, 0.038, 0.037],
      [-0.192, 0.041, 0.04],
      [-0.119, 0.049, 0.052],
      [-0.075, 0.052, 0.055],
      [-0.018, 0.05, 0.052],
      [0.019, 0.045, 0.044],
    ],
    skin,
    'skin',
    hero ? 16 : 9,
  )
  if (hero) {
    b.lathe(
      v(),
      [
        [-0.257, 0.041],
        [-0.252, 0.048],
        [-0.183, 0.05],
        [-0.16, 0.054],
      ],
      leather,
      'flat',
      16,
    )
    for (const y of [-0.242, -0.185]) b.col(0, y, 0, 0.012, 0.051, y < -0.2 ? brass : 0xad592b, 'gold', 14)
  }
  b.oval(v(0, -0.298, 0.012), 0.036, 0.071, 0.045, skin, 'skin', rot(0.071), 10)
  b.oval(v(-side * 0.018, -0.297, 0.052), 0.016, 0.047, 0.017, skin, 'skin', rot(-0.12), 7)
  if (hero || side < 0)
    for (let j = 0; j < 4; j++)
      b.oval(
        v(-0.008 * side, -0.343 + Math.abs(j - 1.5) * 0.005, -0.027 + 0.019 * j),
        0.017,
        0.039,
        0.011,
        skin,
        'skin',
        rot(0.12, 0, -side * 0.31),
        7,
      )
}
function thighMesh(b: Batch, side: number, look: Outfit) {
  const { hero, pants } = look,
    n = hero ? 20 : 10
  b.lathe(
    v(),
    [
      [-0.46, 0.059, 0.057],
      [-0.407, 0.088, 0.09],
      [-0.365, 0.097, 0.107],
      [-0.304, 0.09, 0.102],
      [-0.263, 0.094, 0.106],
      [-0.119, 0.096, 0.129],
      [-0.04, 0.101, 0.128],
      [0.024, 0.095, 0.097],
      [0.056, 0.055, 0.068],
    ],
    pants,
    'cloth',
    n,
  )
  if (hero) {
    b.oval(v(side * 0.081, -0.142, 0.004), 0.027, 0.091, 0.076, tint(pants, 1.17), 'cloth', rot(0.085), 10)
    b.oval(v(side * 0.096, -0.102, 0.014), 0.022, 0.036, 0.076, tint(pants, 1.29), 'cloth', rot(0.085), 10)
    b.tube(
      [v(side * 0.089, -0.218, 0), v(side * 0.092, -0.287, 0), v(side * 0.089, -0.36, 0.014)],
      0.004,
      tint(pants, 1.42),
      'flat',
      5,
    )
  }
}
function shinMesh(b: Batch, look: Outfit) {
  const { hero, pants } = look,
    k = hero ? 18 : 9
  b.lathe(
    v(),
    [
      [-0.371, 0.055, 0.059],
      [-0.302, 0.065, 0.067],
      [-0.185, 0.079, 0.088],
      [-0.164, 0.077, 0.084],
      [-0.141, 0.089, 0.09],
      [-0.118, 0.085, 0.1],
      [-0.109, 0.092, 0.099],
      [-0.088, 0.089, 0.095],
      [-0.025, 0.077, 0.087],
      [0.026, 0.081, 0.085],
      [0.05, 0.064],
    ],
    pants,
    'cloth',
    k,
  )
  const boot = hero ? leather : 0x583723
  b.lathe(
    v(),
    [
      [-0.428, 0.066, 0.065],
      [-0.38, 0.067, 0.066],
      [-0.322, 0.061, 0.063],
      [-0.27, 0.071, 0.079],
      [-0.211, 0.082, 0.084],
      [-0.192, 0.085, 0.091],
      [-0.177, 0.082, 0.088],
    ],
    boot,
    'flat',
    k,
  )
  if (hero) {
    b.lathe(
      v(),
      [
        [-0.199, 0.087, 0.092],
        [-0.164, 0.09, 0.096],
        [-0.158, 0.094, 0.099],
        [-0.148, 0.093, 0.097],
      ],
      0xa8552a,
      'flat',
      16,
    )
    b.col(0, -0.35, 0, 0.026, 0.07, 0x512918, 'flat', 14)
    b.col(0, -0.174, 0, 0.009, 0.096, brass, 'gold', 16)
    for (let j = 0; j < 4; j++) {
      const y = -0.325 + j * 0.036
      b.rod(
        v(-0.027, y, 0.062 + j * 0.004),
        v(0.027, y + 0.015, 0.063 + j * 0.004),
        0.005,
        0.005,
        0xb67a3c,
        'flat',
        4,
      )
    }
  }
}
function shoeMesh(b: Batch, look: Outfit) {
  const boot = look.hero ? leather : 0x513426
  b.oval(v(0, -0.041, 0.068), 0.079, 0.054, 0.144, boot, 'flat', 0, 14, 0.75)
  b.oval(v(0, -0.013, 0.006), 0.069, 0.073, 0.088, boot, 'flat', rot(0.38), 12)
  b.oval(v(0, -0.081, 0.068), 0.081, 0.024, 0.151, 0x301d17, 'flat', 0, 14)
  b.box(v(0, -0.086, -0.023), 0.107, 0.042, 0.106, 0x291d18)
}

type Joint = T.Group
interface Limb {
  side: number
  thigh: Joint
  knee: Joint
  shoe: Joint
  shoulder: Joint
  elbow: Joint
}

const thighLength = 0.415,
  shinLength = 0.406
const socket = v(),
  angles = new T.Euler(),
  leg = new T.Quaternion(),
  boot = new T.Quaternion(),
  from = new T.Vector2(),
  to = new T.Vector2()

// Solve in the traveler's frame. Pelvis sway and twist move the hip sockets
// but should never sweep a planted boot sideways or turn its toes out.
function placeLeg(
  hips: Joint,
  { thigh, knee, shoe }: Limb,
  x: number,
  y: number,
  z: number,
  pitch: number,
  yaw: number,
) {
  socket.copy(thigh.position).applyQuaternion(hips.quaternion).add(hips.position)
  const dx = x - socket.x,
    dy = socket.y - y,
    dz = z - socket.z
  const down = Math.hypot(dx, dy)
  // Ease into full extension so uneven ground cannot snap the knee straight.
  const cosine = (down * down + dz * dz - thighLength ** 2 - shinLength ** 2) / (2 * thighLength * shinLength)
  const excess = Math.max(0, cosine - 0.97)
  const bend = Math.acos(clamp(cosine - (excess * excess) / (excess + 0.024), -0.76, 1))
  const swing =
    -Math.atan2(dz, down) - Math.atan2(shinLength * sin(bend), thighLength + shinLength * cos(bend))
  leg.setFromEuler(angles.set(swing, 0, Math.atan2(dx, dy), 'ZXY'))
  thigh.quaternion.copy(hips.quaternion).invert().multiply(leg)
  knee.rotation.set(bend, 0, 0)
  leg.multiply(knee.quaternion)
  boot.setFromEuler(angles.set(pitch, yaw, 0, 'YXZ'))
  shoe.quaternion.copy(leg).invert().multiply(boot)
}

function newJoint(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const pivot = new T.Group()
  pivot.position.set(x, y, z)
  parent.add(pivot)
  return pivot
}
export class Walker {
  root = new T.Group()
  hips = newJoint(this.root)
  torso = newJoint(this.hips)
  head = newJoint(this.torso, 0, 0.48, 0.019)
  mouth = newJoint(this.head, 0, 0.069, 0.118)
  tail = newJoint(this.head, 0.021, 0.036, -0.17)
  scarf = newJoint(this.torso, -0.14, 0.431, -0.134)
  limbs: Limb[] = []
  look: Outfit
  cycle = 0
  moving = 0
  running = 0
  private emphasis = 0
  seated = false
  scale = 1
  stride = 1.62
  constructor(g: Painter, seed = 0, vendor = false) {
    const r = random(seed * 741 + 29)
    const hero = seed === 0,
      female = hero || seed % 2 === 0
    this.look = {
      hero,
      seed,
      vendor,
      female,
      hat: hero || (!vendor && seed % 4 === 1),
      coat: hero ? 0xc64c24 : vendor ? 0xfee5bc : r.pick(jackets),
      pants: hero ? 0x23434a : r.pick(darks),
      hair: hero ? 0x44221b : r.pick(hairDyes),
      skin: hero ? 0xd99568 : r.pick(skins),
    }
    this.scale = hero ? 1 : vendor ? r(1.02, 1.07) : female ? r(0.88, 0.985) : r(0.94, 1.07)
    if (seed === 6) {
      this.look.coat = 0x368992
      this.look.skin = 0xce875a
      this.look.hair = 0x6d321d
    }
    if (seed === 7) this.look.coat = 0xd19242
    if (seed === 12) this.look.hair = 0x69472b
    if (seed === 13) {
      this.look.hair = 0x665345
      this.look.skin = 0xce875a
    }
    this.root.scale.setScalar(this.scale)
    this.root.name = hero ? 'Traveler' : 'Local ' + seed
    g.scene.add(this.root)
    const part = (parent: Joint, paint: (b: Batch) => void) => {
      const b = new Batch()
      if (!hero) {
        const geo = b.geo('flat')
        b.geo = () => geo
      }
      paint(b)
      b.finish(g.materials, parent, 2, 'Person')
    }
    part(this.head, (b) => headMesh(b, this.look))
    this.mouth.visible = false
    if (!hero) {
      part(this.mouth, (b) => {
        b.oval(v(0, -0.003, 0), 0.021, 0.013, 0.004, 0x57272a, 'skin', 0, 12)
        b.oval(v(0, -0.012, 0.001), 0.016, 0.004, 0.003, 0xa84940, 'skin', 0, 10)
      })
    }
    part(this.torso, (b) => bodyMesh(b, this.look))
    if (hero) {
      part(this.scarf, (b) => {
        ribbon(b, v(-0.037, 0, -0.026), 0.491, 0.089, 0xed5423)
        ribbon(b, v(0.013, -0.016, -0.038), 0.357, 0.074, 0xc7351b)
      })
      part(this.tail, (b) => {
        for (let i = 0; i < 6; i++) {
          const f = i / 6,
            t = TAU * f
          const p = v(0.043 * sin(t), -0.087, 0.036 * cos(t))
          b.oval(
            p,
            0.033,
            0.14,
            0.043,
            tint(this.look.hair, r(0.8, 1.14)),
            'flat',
            rot(0.28 + 0.13 * sin(t), -0.43, 0.16 * cos(t)),
            12,
          )
        }
      })
    }
    for (const side of [-1, 1]) {
      const thigh = newJoint(this.hips, side * 0.096, 0, 0),
        knee = newJoint(thigh, 0, -thighLength, 0),
        shoe = newJoint(knee, 0, -shinLength, 0)
      const shoulder = newJoint(this.torso, side * (female ? 0.201 : 0.223), 0.394, 0),
        elbow = newJoint(shoulder, 0, -0.257, 0)
      part(thigh, (b) => thighMesh(b, side, this.look))
      // Let the boot cuffs pass close together without narrowing the sole.
      const calf = newJoint(knee)
      calf.scale.x = 0.9
      part(calf, (b) => shinMesh(b, this.look))
      part(shoe, (b) => shoeMesh(b, this.look))
      part(shoulder, (b) => upperSleeve(b, this.look))
      part(elbow, (b) => armMesh(b, side, this.look))
      this.limbs.push({ side, thigh, knee, shoe, shoulder, elbow })
    }
    this.cycle = hero ? 0 : r()
  }
  speak(amount: number) {
    this.mouth.visible = amount > 0.04
    this.mouth.scale.set(0.77 + 0.23 * amount, Math.max(0.01, amount), 1)
  }
  private slope(paths: Paths, layer: Layer, x: number, s: number, radius = 0.4) {
    const dx = sin(this.root.rotation.y) * radius,
      ds = -cos(this.root.rotation.y) * radius
    return (
      (paths.height(x + dx, s + ds, false, layer) - paths.height(x - dx, s - ds, false, layer)) / (radius * 2)
    )
  }
  // Center the sole on the tread. The difference between the staircase
  // and its continuous ramp gives the distance to the center at this grade.
  private landing(paths: Paths, layer: Layer, x: number, z: number, target: T.Vector2) {
    const yaw = this.root.rotation.y
    const dx = sin(yaw) * this.scale,
      ds = -cos(yaw) * this.scale
    // Query the landing itself. The torso can be over the next flight
    // while this footprint is still on the last level step.
    const slope = this.slope(
      paths,
      layer,
      this.root.position.x - x * ds + z * dx,
      -this.root.position.z + x * dx + z * ds,
    )
    const grade = clamp(slope / 0.55, -1, 1)
    z += this.moving * grade * (grade > 0 ? 0.084 : 0.29)
    const center = z + 0.071 + clamp(slope, -0.66, 0.66) * 0.078
    const px = this.root.position.x - x * ds + center * dx
    const ps = -this.root.position.z + x * dx + center * ds
    const height = paths.height(px, ps, true, layer)
    const delta = height - paths.height(px, ps, false, layer)
    const localSlope = delta ? this.slope(paths, layer, px, ps, 0.045) : 0
    const adjustment = Math.abs(localSlope) > 0.12 ? delta / (localSlope * this.scale) : 0
    target.set(z + clamp(adjustment, -0.18, 0.18), (height - this.root.position.y) / this.scale)
  }
  private step(limb: Limb, q: number, paths: Paths, layer: Layer, grade: number) {
    const { side } = limb
    const m = this.moving,
      run = this.running,
      stride = this.stride / this.scale
    const down = Math.max(0, -grade)
    const stance = (lerp(0.857, 0.814, run) - 0.17 * Math.abs(grade)) / stride
    const swing = clamp((q - stance) / (1 - stance))
    const arc = sin(PI * swing),
      lift = arc * arc
    // Close, parallel footprints. Only the passing foot needs to clear
    // the other boot, so the weight-bearing leg keeps a constant track.
    const track = side * lerp(0.084, 0.052, ease(0.1, 1, m))
    const x = track + side * 0.065 * lift * m
    const toe = side * lerp(0.021, 0.012 - 0.006 * run, m)
    const heel = lerp(-0.15, -0.075, run) + 0.22 * down,
      push = lerp(0.77, 1.04, run) - 0.39 * down
    const pitch =
      m *
      lerp(
        heel * (1 - ease(0, 0.2, q / stance)) + push * ease(stance * 0.51, stance + 0.09, q),
        heel,
        ease(0.15, 0.9, swing),
      )
    // Roll over the heel, then the rounded sole from shoeMesh. During
    // contact, cancel the root's forward motion by the exact distance walked.
    const sp = sin(pitch),
      cp = cos(pitch)
    const clearance = Math.max(
      0.107 * cp + (sp < 0 ? -0.076 : 0.03) * sp,
      0.081 * cp + 0.068 * sp + Math.hypot(0.024 * cp, 0.151 * sp),
    )
    const roll = 0.095 * sp + (sp < 0 ? -0.076 : 0.175) * (1 - cp)
    // Match the planted foot's velocity at both ends of a stride while
    // keeping the ankle within reach, even at a sprint.
    const rise = swing * (1 - swing)
    const passing = swing - (rise * (1 - 2 * swing)) / (1 + 25 * rise)
    const level = lerp(passing, ease(0, 1, swing), stance)
    const flight = lerp(level, ease(0, 1, swing), Math.abs(grade) * (1 - run))
    // Lift before advancing on the way up. Reverse that order going down.
    const progress = clamp(flight - grade * arc * lerp(0.156, 0.095 / (0.18 + arc), run))
    const lead = lerp(0.012 * side, lerp(0.366, 0.296, run), m)
    // A swinging foot travels between two landings, clearing any risers
    // between them without popping up and down on each intermediate step.
    const planted = lead - q * stride * m
    this.landing(paths, layer, track, planted, from)
    if (swing > 0) this.landing(paths, layer, track, planted + stride * m, to)
    else to.copy(from)
    const z = lerp(from.x, to.x, progress) + roll
    const change = clamp(lerp(from.y, to.y, flight), -0.32, 0.51)
    const stepHeight = lerp(lift * (0.067 + 0.115 * run), 0.12 * lerp(lift, arc, run), Math.abs(grade))
    const y = clearance + change + stepHeight * m
    placeLeg(this.hips, limb, x, y, z, pitch, toe)
  }
  pose(t: number, dt: number, dist: number, paths: Paths, turn = 0, wave = 0, layer: Layer = 0) {
    const speed = dt > 0 ? dist / dt : 0
    const sitting = this.seated
    const phaseOffset = this.look.seed * 1.71
    this.moving = damp(this.moving, sitting ? 0 : clamp(speed / 0.85), 13, dt)
    this.running = damp(this.running, ease(2.34, 4.22, speed), 9, dt)
    const m = this.moving,
      R = this.running
    this.stride = lerp(1.54, 3.08, R) * this.scale
    this.cycle = fract(this.cycle + dist / this.stride)
    const f = this.cycle * TAU
    const idle = sin(t * 1.92 + phaseOffset),
      breath = idle * 0.008
    // Let the body follow phrases more slowly than the lips. A pause or
    // skipped line relaxes the gesture back into the normal breathing pose.
    const voice = this.mouth.visible ? this.mouth.scale.y : 0
    this.emphasis = damp(this.emphasis, voice, voice > this.emphasis ? 8.4 : 3.8, dt)
    const accent = this.emphasis * (1 - m)
    const { x, z } = this.root.position
    const grade = sitting || !m ? 0 : clamp(this.slope(paths, layer, x, -z) / 0.55, -1, 1)
    const sway = sin(f - 0.12) * (0.021 - 0.011 * R) * m
    const bob = lerp(0.882 - 0.034 * cos(2 * f - 0.19), 0.85 - 0.03 * cos(2 * f - 1.4), R)
    this.hips.position.set(sway, lerp(0.915 + breath * 0.36, bob - 0.062 * Math.abs(grade), m), 0)
    this.hips.rotation.set(0, -cos(f) * 0.075 * m, sway * 1.3)
    this.torso.rotation.set(
      0.036 + R * m * 0.19 + 0.083 * grade * m + 0.019 * m * cos(2 * f),
      0.165 * cos(f) * m + 0.025 * idle,
      -sway * 2.2 - turn * 0.027,
    )
    this.torso.position.y = breath * 0.53
    this.head.rotation.set(
      -0.024 - m * 0.07 * R - 0.023 * idle + 0.036 * m * sin(f * 2),
      sin(t * 0.87 + phaseOffset) * 0.135 * (1 - m) - cos(f) * m * 0.09 + 0.061 * turn,
      sin(t * 0.8) * 0.017 + sway,
    )
    if (accent > 0.01) {
      this.head.rotation.x += accent * (0.066 * sin(t * 7.8 + phaseOffset) - 0.045)
      this.head.rotation.z += accent * 0.115 * sin(t * 2.2 + phaseOffset)
      this.torso.rotation.x += accent * 0.042
    }
    this.scarf.rotation.set(
      0.36 + m * (0.47 + R * 0.47) + 0.11 * sin(2 * f + t * 2.6),
      sin(t * 2.9 + f) * 0.22,
      -0.46 + 0.17 * sin(t * 3.22 - f),
    )
    this.tail.rotation.set(
      0.46 + 0.18 * sin(t * 0.84) + m * (0.24 + 0.18 * cos(2 * f)),
      0.34,
      -0.29 + 0.11 * sin(t * 2) + m * 0.24 * cos(f),
    )
    if (sitting) {
      this.hips.position.set(0, 0.582, -0.055)
      this.hips.rotation.set(0, 0, 0)
      this.torso.rotation.set(0.081 + breath, 0, 0.01)
      this.head.rotation.set(-0.138 + 0.019 * idle, 0.22 * sin(t * 0.6), 0.035)
    }
    for (const l of this.limbs) {
      const { side, thigh, knee, shoe, shoulder, elbow } = l
      const q = fract(this.cycle + (side === 1 ? 0 : 0.5)),
        angle = q * TAU
      if (!sitting) this.step(l, q, paths, layer, grade)
      const arm = m * (0.31 + 0.39 * R) * cos(angle - 0.12)
      shoulder.rotation.set(0.121 + arm + R * 0.215, 0, side * (0.127 + m * 0.068 + 0.017 * idle))
      elbow.rotation.set(-0.22 - 0.097 * m - R * 0.79 - 0.068 * sin(angle) * m, 0, -side * 0.026)
      if (sitting) {
        thigh.rotation.set(-1.492, 0, side * 0.11)
        knee.rotation.set(1.46, 0, 0)
        shoe.rotation.set(0.031, side * 0.073, 0)
        shoulder.rotation.set(-0.26, 0, side * 0.117)
        elbow.rotation.x = -0.81
      } else if (wave > 0 && side < 0) {
        shoulder.rotation.z -= wave * 1.56
        shoulder.rotation.x -= wave * 0.47
        elbow.rotation.x -= wave * 1.21
        elbow.rotation.z -= wave * (1.07 + 0.36 * sin(t * 11))
      } else if (accent > 0.01 && side > 0) {
        const gesture = accent * (0.72 + 0.28 * sin(t * 3.3 + phaseOffset))
        shoulder.rotation.x -= gesture * 0.54
        shoulder.rotation.z += gesture * 0.45
        elbow.rotation.x -= gesture * 1.35
        elbow.rotation.z += gesture * 0.16
      }
    }
  }
}
