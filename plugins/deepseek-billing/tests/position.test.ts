import assert from 'node:assert/strict'
import { test } from 'node:test'
import { placePanel } from '../src/client/position.ts'

test('sits above the trigger when the viewport has room', () => {
  const position = placePanel({ width: 1200, height: 900 }, { top: 760, bottom: 790, left: 360, right: 650 })
  assert.equal(position.placement, 'above')
  assert.equal(position.left, 360)
  assert.equal(position.bottom, 148)
  assert.equal(position.width, 408)
  assert.equal(position.maxHeight, 560)
  assert.equal(position.top, undefined)
})

test('clamps a left-overflowing panel into the viewport', () => {
  const position = placePanel({ width: 500, height: 800 }, { top: 600, bottom: 630, left: 320, right: 500 })
  assert.equal(position.width, 408)
  assert.equal(position.left, 80)
  assert.equal(position.placement, 'above')
})

test('flips below when above has no usable space', () => {
  const position = placePanel({ width: 900, height: 700 }, { top: 180, bottom: 210, left: 100, right: 400 })
  assert.equal(position.placement, 'below')
  assert.equal(position.top, 218)
  assert.equal(position.bottom, undefined)
  assert.equal(position.maxHeight, 470)
})

test('uses a viewport-derived width on narrow screens', () => {
  const position = placePanel({ width: 360, height: 640 }, { top: 500, bottom: 530, left: 180, right: 360 })
  assert.equal(position.width, 336)
  assert.equal(position.left, 12)
  assert.equal(position.maxHeight, 480)
})

test('does not allocate height beyond a very short viewport', () => {
  const position = placePanel({ width: 800, height: 180 }, { top: 120, bottom: 150, left: 20, right: 300 })
  assert.equal(position.placement, 'above')
  assert.equal(position.maxHeight, 100)
})
