import * as T from 'three'
import { Batch } from './geo.ts'
import { PI, TAU, v, lerp, sin, cos, max, abs, ease, damp, random, tint } from './math.ts'
import type { Painter } from './render.ts'
import type { Point } from './routes.ts'
import { reef, crabBays } from './trails.ts'

// A bench faces each shelf. The sideways gait and claws have their own
// pivots so a crab can finish walking before it raises its large claw.
export function rockPool(g: Painter, parent: T.Object3D, bay: (typeof crabBays)[number]) {
  const { side, s } = bay,
    red = side < 0
  const shell = red ? 0xff5933 : 0x339ce0,
    edge = red ? 0xea3623 : 0x345cb4,
    joint = red ? 0xe74621 : 0x367aca,
    cream = 0xffedc2,
    orange = red ? 0xff9738 : 0xff9462
  const b = new Batch(),
    ledge = new T.Group(),
    crab = new T.Group()
  ledge.name = 'Crab ledge'
  ledge.position.set(side * 7.38, reef.depth + 0.74, -s - 1)
  ledge.rotation.y = (-side * PI) / 2
  parent.add(ledge)
  const r = random(red ? 6238 : 2728)
  // Flat sandstone shelf with a darker undercut edge and flecks of shell.
  const lip = (f: number) => 1 + 0.041 * sin(4 * f) + 0.056 * cos(7 * f)
  b.geo('cliff').grid(
    34,
    6,
    (t, h) => {
      const f = t * TAU,
        k = lip(f) * (0.79 + 0.19 * sin(h * PI * 2 + 2) + 0.31 * h)
      return {
        p: v(cos(f) * 1.79 * k, (h - 1) * (3.32 + 0.24 * sin(5 * f)), sin(f) * 0.96 * k),
        c: tint(0x637374, 0.69 + 0.5 * h),
        uv: [t * 3.2, h],
      }
    },
    0x637374,
    true,
  )
  b.geo('stone').grid(34, 4, (t, h) => {
    const f = t * TAU,
      k = lip(f) * (1.1 + 0.19 * sin(2)) * h
    return {
      p: v(cos(f) * 1.79 * k, 0.004 * (1 - h), sin(f) * 0.96 * k),
      c: tint(0xe4c395, 1 - 0.17 * h + 0.054 * cos(f * 7)),
    }
  })
  for (let i = 0; i < 33; i++) {
    const f = r(0, TAU),
      k = r(0.86, 1.07),
      w = r(0.031, 0.091)
    b.oval(
      v(cos(f) * 1.72 * k, 0.018, sin(f) * 0.95 * k),
      w,
      0.53 * w,
      0.73 * w,
      r.pick([cream, 0x97908a, 0xbaafa1]),
      'stone',
      r(0, PI),
      7,
    )
  }
  for (const sign of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const a = v(sign * (1.53 + r(-0.16, 0.22)), 0.004, r(-0.41, 0.27))
      const top = a.clone().add(v(sign * r(0.035, 0.24), r(0.12, 0.52), r(-0.16, 0.1)))
      b.rod(a, top, 0.064, 0.016, red ? 0x358577 : 0x7d68bc, 'flat', 6, true, red ? 0x90db83 : 0xf59bc9)
    }
  b.finish(g.materials, ledge, 0, 'Tide pool')
  // The glass walk is outside the town's shadow maps. A soft ellipse
  // stays on the shelf while the body bobs with each sideways step.
  const shade = new T.Mesh(
    new T.PlaneGeometry(1.74, 1.02).rotateX(-PI / 2),
    g.shader(
      'varying vec2 st; void main(){ st=2.*uv-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      'varying vec2 st; void main(){gl_FragColor=vec4(.022,.073,.091,.67*(1.-smoothstep(.04,.99,dot(st,st))));}',
      {},
      { transparent: true, depthWrite: false },
    ),
  )
  shade.position.y = 0.008
  ledge.add(crab, shade)
  crab.name = red ? 'Vermilion crab' : 'Blue crab'
  crab.rotation.y = side * 0.266
  crab.scale.setScalar(1.12)
  // The top and underside meet at a scalloped rim.
  b.oval(v(0, 0.218, 0), 0.344, 0.117, 0.26, cream, 'flat', 0, 18)
  b.oval(v(0, 0.288, 0), 0.398, 0.168, 0.306, shell, 'flat', 0, 20)
  for (let i = 0; i < 13; i++) {
    const f = (i - 6) * 0.328
    b.oval(v(0.38 * sin(f), 0.296, -0.291 * cos(f)), 0.061, 0.034, 0.052, i % 2 ? orange : edge, 'flat', f, 8)
  }
  for (const d of [-1, 1]) {
    for (const [x, z, w] of [
      [0.11, -0.06, 0.038],
      [0.222, -0.076, 0.031],
      [0.28, 0.05, 0.018],
      [0.202, 0.108, 0.018],
      [0.138, -0.18, 0.029],
    ]) {
      const height = 0.288 + 0.166 * Math.sqrt(1 - (x / 0.398) ** 2 - (z / 0.306) ** 2)
      b.oval(v(d * x, height, z), w, w * 0.46, w, cream, 'flat', 0, 8)
    }
    b.rod(v(d * 0.117, 0.37, 0.155), v(d * 0.147, 0.515, 0.186), 0.044, 0.036, orange)
    b.oval(v(d * 0.15, 0.521, 0.187), 0.077, 0.085, 0.072, cream, 'flat', 0, 13)
    b.oval(v(d * 0.142, 0.532, 0.225), 0.059, 0.069, 0.054, 0x141a30, 'flat', 0, 12)
    b.oval(v(d * 0.142 - 0.018, 0.56, 0.268), 0.014, 0.016, 0.012, 0xffffff, 'flat', 0, 7)
    b.oval(v(d * 0.053, 0.282, 0.288), 0.05, 0.03, 0.023, orange)
  }
  b.finish(g.materials, crab, 0, 'Carapace')
  const limbs: ((step: number, stride: number, wave: number, t: number) => void)[] = []
  for (const d of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const leg = new T.Group()
      leg.position.set(0.218 * d, 0.193, 0.121 - i * 0.091)
      crab.add(leg)
      const offset = 0.13 - i * 0.132
      const knee = v(d * (0.33 - 0.017 * i), 0.064, offset),
        joint2 = v(d * (0.406 - 0.022 * i), -0.094, offset * 1.37)
      b.rod(v(), knee, 0.047, 0.037, joint, 'flat', 7, false, orange)
      b.oval(knee, 0.041, 0.04, 0.042, cream, 'flat', 0, 7)
      b.rod(knee, joint2, 0.034, 0.023, shell, 'flat', 7)
      b.rod(joint2, v(d * (0.443 - 0.024 * i), -0.192, offset * 1.46), 0.023, 0.003, orange, 'flat', 7)
      b.finish(g.materials, leg, 0, 'Walking leg')
      limbs.push((step, stride) => {
        const a = step + PI * i + (d > 0 ? PI : 0)
        leg.rotation.z = d * stride * 0.21 * max(0, sin(a))
        leg.rotation.y = d * stride * 0.22 * cos(a)
      })
    }
    const arm = new T.Group(),
      claw = new T.Group(),
      thumb = new T.Group()
    arm.position.set(d * 0.276, 0.245, 0.132)
    crab.add(arm)
    const large = d === side
    if (large) arm.name = 'Waving claw'
    const elbow = v(d * 0.237, 0.009, 0.075),
      wrist = v(d * 0.326, 0.154, 0.204)
    b.rod(v(), elbow, 0.068, 0.046, joint)
    b.oval(elbow, 0.055, 0.058, 0.059, orange)
    b.rod(elbow, wrist, 0.043, 0.079, orange, 'flat', 9, false, shell)
    b.finish(g.materials, arm, 0, 'Forearm')
    arm.add(claw)
    claw.position.copy(wrist)
    claw.scale.setScalar(large ? 1.12 : 0.81)
    b.oval(v(0, 0.033, 0), 0.157, 0.126, 0.112, shell, 'flat', 0, 14)
    b.rod(v(d * 0.082, 0.042, 0), v(d * 0.117, 0.178, 0), 0.084, 0.048, shell)
    b.rod(v(d * 0.117, 0.17, 0), v(d * 0.043, 0.253, 0), 0.049, 0.009, cream)
    b.oval(v(d * 0.014, 0.032, 0.102), 0.041, 0.026, 0.014, orange)
    b.finish(g.materials, claw, 0, 'Pincer')
    claw.add(thumb)
    thumb.position.set(-d * 0.084, 0.05, 0)
    b.rod(v(), v(-d * 0.027, 0.11, 0), 0.061, 0.041, orange)
    b.rod(v(-d * 0.027, 0.109, 0), v(d * 0.01, 0.187, 0), 0.039, 0.007, cream)
    b.finish(g.materials, thumb, 0, 'Dactyl')
    limbs.push((_, stride, wave, t) => {
      const lift = large ? wave : 0.06 * stride
      const sway = sin(t * 6.6)
      arm.rotation.z = d * (-0.22 + 0.046 * sin(t * 2.4 + d) + lift * (0.906 + 0.218 * sway))
      claw.rotation.z = d * (0.196 + 0.095 * sin(t * 2.25) - lift * (0.42 - 0.28 * sway))
      thumb.rotation.z = d * (0.24 + 0.198 * sin(t * 3.14 + d) + lift * (0.32 + 0.295 * cos(t * 9.7)))
    })
  }
  let last = -1,
    attention = 0,
    phase = 0
  return (t: number, seat?: Point) => {
    const dt = last < 0 ? 0 : Math.min(0.1, t - last)
    last = t
    const watching = seat && seat.s === s && seat.x * side > 0
    attention = damp(attention, watching ? 1 : 0, 1.98, dt)
    const x = lerp(0.8 * sin(0.92 * t + side), 0, attention)
    const stride = dt > 0 ? Math.min(1, (abs(crab.position.x - x) / dt) * 1.68) : 0
    phase += stride * dt * 12
    crab.position.x = shade.position.x = x
    crab.position.y = 0.008 + stride * 0.019 * abs(sin(phase))
    const wave = ease(0.52, 0.95, attention)
    for (const move of limbs) move(phase, stride, wave, t)
  }
}
