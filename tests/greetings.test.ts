import test from 'node:test'
import assert from 'node:assert/strict'
import { Greetings } from '../src/greetings.ts'
import { entrance, shops } from '../src/layout.ts'
import { systemLanguage } from '../src/locale.ts'
import { clipName, dialogue, subtitle, takes, type Speaker } from '../src/dialogue.ts'

test('all five doorways greet once, rearm outside and ignore threshold jitter', () => {
  const detector = new Greetings()
  for (const shop of shops) {
    const step = (depth: number, dt = 0.1) =>
      detector.update(dt, { x: shop.side * (entrance(shop) + depth), s: shop.s, moving: true })
    assert.equal(step(-1.2), undefined)
    assert.equal(step(0.23), shop.id)
    assert.equal(step(2, 60), undefined)
    assert.equal(step(-0.5), undefined)
    assert.equal(step(0.25), undefined)
    step(-2)
    assert.equal(step(0.25), shop.id)
    step(-2)
    assert.equal(step(0.25), undefined)
  }
})

test('greetings use walking encounters, never stationary time or frame count', () => {
  let rolls = 0
  const detector = new Greetings(() => {
    rolls++
    return 0.9
  })
  const p = { x: -15, s: 12, moving: false }
  const local = { x: -16, s: 12, speaker: 'mina' as const }
  assert.equal(detector.update(20, p, local), undefined)
  assert.equal(rolls, 0)
  p.moving = true
  for (let i = 0; i < 600; i++) assert.equal(detector.update(1 / 60, p, local), undefined)
  assert.equal(rolls, 1)
  detector.update(1, { ...p, s: 18 })
  assert.equal(detector.update(1, p, local), undefined)
  detector.update(1, { ...p, s: 18 })
  assert.equal(detector.update(1, p, local), 'mina')
  assert.equal(detector.update(60, p, local), undefined)
})

test('nearby speakers take turns and a shop welcome takes priority', () => {
  const detector = new Greetings(() => 0)
  const p = { x: -15, s: 12, moving: true }
  const a = { ...p, speaker: 'mina' as const }
  const b = { ...p, speaker: 'ivo' as const }
  assert.equal(detector.update(0.1, p, a), 'mina')
  assert.equal(detector.update(1, p, b), undefined)
  const cafe = shops.find((s) => s.id === 'lirio')!
  assert.equal(detector.update(1, { ...p, x: -(entrance(cafe) + 1) }), 'lirio')
  detector.update(15, { ...p, s: 18 })
  assert.equal(detector.update(1, p, a), undefined)
  detector.afterConversation()
  assert.equal(detector.update(1, p, b), undefined)
  detector.update(15, { ...p, s: 18 })
  assert.equal(detector.update(1, p, b), 'ivo')
})

test('the system preference respects ordered languages and region tags', () => {
  assert.equal(systemLanguage(['zh-Hans-CN', 'en-US']), 'zh')
  assert.equal(systemLanguage(['zh_TW']), 'zh')
  assert.equal(systemLanguage(['en-GB', 'zh-HK']), 'en')
  assert.equal(systemLanguage(['ja-JP', 'zh-SG']), 'zh')
  assert.equal(systemLanguage(['it-IT']), 'en')
})

test('each role has localized greetings and conversations without performance cues', () => {
  const names = new Set<string>()
  for (const speaker of Object.keys(dialogue) as Speaker[]) {
    for (const language of ['zh', 'en'] as const) {
      for (const take of takes) {
        const line = { speaker, language, take }
        const text = subtitle(line)
        assert.ok(text && !/[\[\]]/.test(text))
        assert.equal(/[\u3400-\u9fff]/.test(text), language === 'zh')
        assert.ok(!names.has(clipName(line)))
        names.add(clipName(line))
      }
    }
  }
  assert.equal(names.size, 66)
})
