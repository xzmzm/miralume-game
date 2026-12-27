import { reef, ridge, REEF, RIDGE, millRoom, starRoom, type SummitRoom } from './trails.ts'
import type { Paths } from './layout.ts'

// The map, the plaques beside the rail and the local notebook share these
// records. Save just the IDs so the text can change languages in place.
export const observations = [
  {
    id: 'shoal',
    icon: 'fish',
    layer: REEF,
    x: -12.4,
    s: reef.hall,
    yaw: 1.34,
    name: 'Silver Shoal',
    label: 'Watch the shoal',
    text: 'Tiny silver fish bank together along the curved glass. For an instant, their scales flash in a single ribbon.',
    zh: ['银鳞鱼群', '贴壁观鱼', '小鱼贴着弧形玻璃一齐转身。银鳞一闪，拱顶上方多了一道亮带。'],
  },
  {
    id: 'ray',
    icon: 'ray',
    layer: REEF,
    x: 11.8,
    s: reef.hall,
    yaw: 2.67,
    name: 'Spotted Ray',
    label: 'Track the ray',
    text: 'The ray skims the sand. A ripple runs from the front of each broad fin all the way to the tip.',
    zh: ['斑点鳐', '追踪鳐影', '斑点鳐贴着底沙滑过。宽大的胸鳍一起一伏，波纹一直传到鳍尖。'],
  },
  {
    id: 'jellies',
    icon: 'jelly',
    layer: REEF,
    x: 0,
    s: reef.grotto - 2.45,
    yaw: Math.PI,
    name: 'Glowing Jellyfish',
    label: 'Observe the glow',
    text: 'Translucent bells pulse with the current. Pale blue light traces the fine tentacles against the deeper water.',
    zh: ['发光水母', '观察荧光', '半透明的伞盖随水流张合，触须上的淡蓝微光在深水里格外醒目。'],
  },
  {
    id: 'coral',
    icon: 'coral',
    layer: REEF,
    x: 0,
    s: 39.84,
    yaw: -1.42,
    name: 'Reef Coral',
    label: 'Inspect the coral',
    text: 'Rose and amber coral grow on the same ledge. Small fish dart into the gaps between the branches.',
    zh: ['枝状珊瑚', '细看珊瑚', '橙粉和浅黄的珊瑚长在同一块礁石上，小鱼一转身就钻进了枝杈间的缝隙。'],
  },
  {
    id: 'turtle',
    icon: 'turtle',
    layer: REEF,
    x: 0,
    s: reef.dome + 2.36,
    yaw: 0.12,
    name: 'Sea Turtle',
    label: 'Watch the turtle',
    text: 'The turtle sweeps both front flippers down together, then glides for several body lengths without another stroke.',
    zh: ['海龟', '记录龟迹', '海龟同时向下划动两只前鳍，接着一动也不动，滑出去好几个身长。'],
  },
  {
    id: 'mill',
    icon: 'mill',
    layer: RIDGE,
    x: -37.25,
    s: 44.58,
    yaw: -1.12,
    name: 'Meadow Windmill',
    label: 'Start the sails',
    text: 'The wooden brake lifts and the canvas sails catch the wind. A wave of colour travels across the meadow.',
    zh: ['西丘风车', '启动风车', '拨开木闸，帆布叶片渐渐转快。一阵风吹过，山花一片接一片地俯下身去。'],
  },
  {
    id: 'flock',
    icon: 'bird',
    layer: RIDGE,
    x: 0,
    s: ridge.span,
    yaw: 1.68,
    name: 'Bridge Flock',
    label: 'Watch the flock',
    text: 'As the ribbons stream out from the cables, the swallows tilt their wings and ride the same updraft past the bridge.',
    zh: ['桥畔飞羽', '驻足观鸟', '谷风把桥索上的彩带吹直了。几只燕子侧过翅膀，借着这股上升气流掠过桥面。'],
  },
  {
    id: 'scope',
    icon: 'scope',
    layer: RIDGE,
    x: 33.9,
    s: 35.22,
    yaw: -2.33,
    name: 'Brass Telescope',
    label: 'Sight the stars',
    text: 'Through the brass telescope, a faint patch of light resolves into a cluster of stars. Turn the dial to find another.',
    zh: ['黄铜望远镜', '调镜观星', '贴近目镜，一小团朦胧的光斑散成了许多颗星。转动铜轮，还能找到别的星群。'],
  },
] as const
const inside = (room: SummitRoom, d: number) => ({
  x: room.x + d * Math.sin(room.yaw),
  s: room.s - d * Math.cos(room.yaw),
  yaw: -room.yaw,
  layer: RIDGE as typeof RIDGE,
})
// These two working exhibits are part of the buildings. No extra stamp
// is needed, and a visitor can start the mill from either end of its shaft.
export const exhibits = [
  {
    id: 'millstone',
    icon: 'gear',
    ...inside(millRoom, 1.79),
    name: 'The Stone Mill',
    label: 'Start the millstone',
    text: 'Wooden gears turn softly as fine flour streams into the cloth sack.',
    zh: ['石磨坊', '启动石磨', '木齿轮缓缓转动，细白的面粉轻轻流进布袋。'],
  },
  {
    id: 'orrery',
    icon: 'planet',
    ...inside(starRoom, 2.51),
    name: 'The Orrery Dome',
    label: 'Speed up the orrery',
    text: 'The brass model picks up speed. Each planet traces a different path around its tiny sun.',
    zh: ['穹顶星仪室', '加速行星仪', '圆顶下，黄铜行星仪越转越快，几颗行星各自绕着小太阳运行。'],
  },
] as const
export type Observation = (typeof observations)[number] | (typeof exhibits)[number]
export type NoteId = Observation['id']
export const fieldChinese = Object.fromEntries(
  [...observations, ...exhibits].flatMap((n) => [
    [n.name, n.zh[0]],
    [n.label, n.zh[1]],
    [n.text, n.zh[2]],
  ]),
)
export function addObservations(paths: Paths) {
  for (const note of [...observations, ...exhibits]) {
    paths.spots.push({
      kind: 'view',
      note,
      x: note.x,
      s: note.s,
      label: note.label,
      radius: note.id === 'millstone' || note.id === 'orrery' ? 1.83 : note.layer === REEF ? 2.64 : 2.56,
      layer: note.layer,
    })
  }
}
