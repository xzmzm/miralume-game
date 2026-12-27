import { fieldChinese } from './observations.ts'
import type { Language } from './dialogue.ts'

export function read(key: string, def: string) {
  if (typeof window === 'undefined') return def
  try {
    return localStorage.getItem('miralume-v1-' + key) ?? def
  } catch {
    return def
  }
}
export function save(key: string, val: string) {
  try {
    localStorage.setItem('miralume-v1-' + key, val)
  } catch {
    /* Private windows may disable persistence. */
  }
}

// The simulation keeps stable names and IDs. Localize at the presentation
// boundary so changing languages never invalidates a route or a saved find.
const zh: Record<string, string> = {
  ...fieldChinese,
  'Riverglass Arcade': '镜波拱廊',
  'Jellyfish Grotto': '水母幽湾',
  'Seabed Dome': '澄海穹顶',
  'Tide Steps': '听潮石阶',
  'Windmill Meadow': '风车花丘',
  'Brass Star Deck': '铜镜星台',
  'Ribbon Skybridge': '彩带云桥',
  'West Ridge Trail': '西岸登山道',
  'East Ridge Trail': '东岸登山道',
  'UNDERWATER WALK': '水下观景步道',
  'NORTH GALLERY': '北廊观龟',
  'SOUTH GALLERY': '南廊赏水母',
  'WEST EXIT': '西岸出口',
  'EAST EXIT': '东岸出口',
  'WEST SUMMIT': '西岸山顶',
  'EAST SUMMIT': '东岸山顶',
  'RIDGE CROSSING': '山顶吊桥',
  'WEST DESCENT': '下山至西岸',
  'EAST DESCENT': '下山至东岸',
  'Underwater glass walk': '水下玻璃通道',
  'Luminous jellyfish': '发光水母',
  'Turtle lookout': '海龟观景厅',
  'West summit': '西岸山顶',
  'East summit': '东岸山顶',
  'Ribbons and swallows': '彩带与飞燕',
  'Sit by the glass': '坐下看海底生物',
  'Sit to watch the crabs': '坐下看小蟹',
  'Sit above the falls': '坐下俯瞰瀑布',
  'Field notes': '自然手记',
  'All eight field notes': '八篇手记已集齐',
  'Turn the dial': '转动铜轮',
  'Watch the sails': '看风车转动',
  'Watch the millstone': '观看石磨',
  Recorded: '已记录',
  'Walk here': '步行前往',
  'The depths and the peaks': '水下与山顶',
  'New walks': '新路线',
  Town: '小镇',
  Underwater: '水下',
  Summits: '山顶',
  'Riverglass Arcade and the summit trails': '水下拱廊与两岸山顶',
  Miralume: '映光峡谷',
  'Miralume Canyon': '映光峡谷',
  'A canyon walk': '漫步两岸',
  'Río Miralume': '映光河',
  River: '河上风光',
  'Lirio Terrace': '百合露台',
  'Sunwater Market': '晴川集市',
  'Willow Quay': '柳岸码头',
  'The Boat Landing': '游船码头',
  'Boat Landing': '游船码头',
  'Orchid Steps': '兰花石阶',
  'Mistfall Steps': '雾瀑石阶',
  'Cloudrest Point': '栖云台',
  'The Tea Garden': '山顶茶园',
  'Sunspire Bridge': '日晖桥',
  'Sunspire Passage': '日晖隧道',
  'Cascade Bridge': '听瀑桥',
  'Cloud Tea Passage': '云间隧道',
  'Nube Upstairs': '云间茶室二楼',
  'Nube Downstairs': '云间茶室一楼',
  'Nube Stairs': '茶室楼梯',
  'RIVER PASSAGE': '沿阶下行',
  'TEA LOUNGE': '临窗茶座',
  'TEA COUNTER': '茶室柜台',
  'WEST PASSAGE': '沿阶上行',
  'West entrance': '西岸洞口',
  'Waterfall crossing': '瀑布间的石桥',
  'Upper tea lounge': '二楼茶座',
  'Willow Bridge': '垂柳桥',
  Sunspire: '日晖桥',
  Willow: '垂柳桥',
  'Upper crossing': '上层桥',
  'Lower crossing': '下层桥',
  'Starting point': '起点',
  Overlook: '观景台',
  'Paper & Tide': '纸与潮书店',
  'Café Lirio': '百合咖啡馆',
  'Casa Sol': '日光面包房',
  Azul: '湛蓝陶坊',
  Nube: '云间茶室',
  Lirio: '百合咖啡馆',
  Bookshop: '书籍与地图',
  'Coffee house': '手冲咖啡',
  Bakery: '新鲜烘焙',
  Ceramics: '手作陶器',
  'Tea garden': '高山茶园',
  'River chart': '映光河水道图',
  'Lirio coffee': '百合特调咖啡',
  'Honey roll': '蜂蜜卷',
  'Glazed swallow': '釉彩小燕子',
  'Cloud tea': '云雾茶',
  'Leaf through the atlas': '翻看地图册',
  'Try the house coffee': '品尝招牌咖啡',
  'Taste a honey roll': '尝尝蜂蜜卷',
  'Choose a souvenir': '挑选纪念品',
  'Sip the cloud tea': '品一杯云雾茶',
  'UPPER BRIDGE': '上层步行桥',
  'LOWER BRIDGE': '下层步行桥',
  'RIVER LINE': '映光河游船',
  'ESPRESSO  •  LATTE': '浓缩  •  拿铁',
  'BREAD  •  PASTRY': '面包  •  甜点',
  'JASMINE   •   OOLONG': '茉莉  •  乌龙',
  'HAND THROWN': '手工拉坯',
  'BOOKS   &   MAPS': '图书与地图',
  'River charts and tales': '一河风物与传说',
  'HOUSE COFFEE': '招牌咖啡',
  'Orange peel   •   Cane sugar': '鲜橙皮  •  蔗糖',
  'FRESHLY BAKED': '每日现烤',
  'Honey rolls   •   Sourdough': '蜂蜜卷  •  酸种面包',
  'RIVER CLAY': '河畔陶泥',
  'Small-batch ceramics': '手作陶器',
  'CLOUD TEA': '云雾茶',
  'Jasmine   •   Oolong': '茉莉  •  乌龙',
  'SUNSPIRE BRIDGE': '日晖桥',
  Mina: '米娜',
  Ivo: '伊沃',
  Luz: '露丝',
  Noé: '诺埃',
  Nia: '妮娅',
  Rui: '阿睿',
  'Canyon local': '峡谷居民',
  'Stand up': '起身',
  'Sit and watch the river': '坐下看河景',
  'Sit under the parasol': '在伞下小坐',
  'Sit at the table': '在桌边坐下',
  'Take a river cruise': '乘船游览',
  'Return to the landing': '返回码头',
  'Back at Willow Quay': '已返回柳岸码头',
  'Speed up the boat': '游船加速',
  'Game tools': '游戏工具',
  'Movement joystick': '移动摇杆',
  'Map · M': '地图 · M',
  'Photo mode · P': '拍照模式 · P',
  'Menu · Esc': '菜单 · Esc',
  'Sound · N': '声音 · N',
  'Mute · N': '静音 · N',
  'Sound on · N': '开启声音 · N',
  'Tap for sound': '轻点开启声音',
  Move: '移动',
  'Click to look around': '点击环视',
  'Click to show cursor': '点击显示光标',
  'Click again or drag to look around.': '请再次点击，或拖动环视。',
  'Look around': '环视',
  Back: '返回',
  Menu: '菜单',
  Run: '奔跑',
  'Toggle run': '切换奔跑',
  'Run on': '已开启奔跑',
  'Run off': '已关闭奔跑',
  'Hold to speed up': '按住加速',
  Interact: '互动',
  Map: '地图',
  'Stop walking': '停止行走',
  'Switch to a jog': '改为小跑',
  'Back to a walk': '改回散步',
  'River cruise': '峡谷游船',
  Zoom: '变焦',
  'Camera zoom': '调节焦距',
  'Change lighting': '切换光照',
  'Save photo': '保存照片',
  'Exit photo mode': '退出拍照模式',
  'Photo mode': '拍照模式',
  'Photo captured': '照片已保存',
  'This browser could not save the frame.': '浏览器无法保存这张照片。',
  'Take a breather': '歇一会儿',
  'Time of day': '时段',
  Graphics: '画质',
  Sunlit: '晴昼',
  'Golden hour': '金色黄昏',
  Twilight: '暮色',
  Light: '流畅',
  Balanced: '均衡',
  Cinematic: '电影级',
  Language: '语言',
  System: '跟随系统',
  'Voice volume': '对白音量',
  Off: '关闭',
  'Right-click to walk': '右键点击行走',
  'Turn camera': '转动视角',
  'Scroll to zoom': '滚轮缩放',
  'Canyon map': '峡谷地图',
  'Hide controls': '隐藏界面',
  'Full screen': '全屏',
  'Exit full screen': '退出全屏',
  'Full screen is unavailable here.': '当前无法进入全屏模式。',
  'Sound on': '声音开启',
  'Sound off': '声音关闭',
  'Return to start': '返回起点',
  'Return to Lirio Terrace': '返回百合露台',
  'Resume walk': '继续漫步',
  'Choose a destination to walk there.': '选择目的地，即可自动步行前往。',
  'You’re on the river. Return to the landing to walk.': '你正在乘船，返回码头后即可步行。',
  'Move a little closer to the open path and try again.': '请靠近步道后再试。',
  'Local finds': '当地特产',
  'All five local finds': '五件特产已收集齐全',
  'Walking routes and destinations': '步行路线和目的地',
  Close: '关闭',
  Continue: '继续',
  'Stop voice': '停止播放',
  'Replay voice': '重听对白',
  'Retry voice': '重试播放',
  'Enable sound': '开启声音',
}

export type LanguagePreference = Language | 'system'
export function systemLanguage(
  tags: readonly string[] = navigator.languages?.length ? navigator.languages : [navigator.language],
): Language {
  // Browsers expose the user's preferred languages in order. Match either
  // available translation before falling back to English.
  for (const tag of tags) {
    if (/^(zh|cmn|yue)(?:[-_]|$)/i.test(tag)) return 'zh'
    if (/^en(?:[-_]|$)/i.test(tag)) return 'en'
  }
  return 'en'
}
const saved = read('language', 'system')
export let preference: LanguagePreference = saved === 'zh' || saved === 'en' ? saved : 'system'
export let language: Language = preference === 'system' ? systemLanguage() : preference
export const t = (text: string) => (language === 'zh' ? (zh[text] ?? text) : text)
export const walkToLabel = (title: string) => (language === 'zh' ? '步行前往' + t(title) : 'Walk to ' + title)
export function setLanguage(value: LanguagePreference) {
  preference = value
  language = value === 'system' ? systemLanguage() : value
  save('language', preference)
  localizePage()
}
export function loadLettering() {
  if (language !== 'zh' || document.fonts.check('600 46px CanyonSC', '峡')) return
  return document.fonts.load('600 46px CanyonSC', '峡').catch(() => {})
}
export function localizePage() {
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
  document.title = t('Miralume') + ' · ' + t('A canyon walk')
  document.querySelector('#splash h1')!.textContent = t('Miralume')
  document.querySelector('#splash .overline')!.textContent = t('A canyon walk')
  document
    .getElementById('game')!
    .setAttribute(
      'aria-label',
      language === 'zh'
        ? '映光峡谷，第三人称漫步游戏。用 W A S D 移动，或右键点击步道行走。点击画面后移动鼠标环视，再次点击显示光标。按 M 查看地图，按 Esc 打开菜单，按 L 切换语言。'
        : 'Miralume, a third-person walking game. Move with W A S D or right-click a path. Click to look around with the mouse and click again to show the cursor. Press M for the map, Escape for controls or L to change language.',
    )
}
