import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(here, 'navigation.js'), 'utf8')
const context = vm.createContext({ window: {}, console, Math, Number, Array, Object, Infinity, TypeError })
vm.runInContext(source, context, { filename: 'navigation.js' })
const Navigation = context.window.Navigation

const square = [[0, 0], [100, 0], [100, 100], [0, 100]]
const rectangle = [[40, 40], [60, 40], [60, 60], [40, 60]]
const close = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`)
const pointClose = (actual, expected) => { close(actual.x, expected.x); close(actual.y, expected.y) }
const everySegmentVisible = (result, config) => result.points.slice(1).every((item, index) => Navigation.segmentVisible(result.points[index], item, config))

assert.ok(Navigation && typeof Navigation.route === 'function', 'IIFE must export window.Navigation')

{
  const config = { boundary: square, obstacles: [], radius: 3 }
  const result = Navigation.route({ x: 10, y: 12 }, [90, 82], config)
  assert.equal(result.direct, true)
  assert.equal(result.points.length, 2)
  close(result.length, Math.hypot(80, 70))
}

{
  const config = { boundary: square, obstacles: [rectangle], radius: 5 }
  const result = Navigation.route([10, 50], [90, 50], config)
  assert.equal(result.direct, false)
  assert.equal(result.points.length, 4)
  close(result.length, 2 * Math.hypot(25, 15) + 30)
  assert.equal(JSON.stringify(result.points.slice(1, -1).map(value => [Math.round(value.x), Math.round(value.y)])),
    JSON.stringify(result.points[1].y < 50 ? [[35, 35], [65, 35]] : [[35, 65], [65, 65]]))
  assert.ok(everySegmentVisible(result, config), 'all detour segments must be continuously visible')

  const changed = Navigation.route(result.points[1], [12, 90], config)
  pointClose(changed.points[0], result.points[1])
  assert.ok(!changed.points.some(value => Math.abs(value.x - 10) < 1e-6 && Math.abs(value.y - 50) < 1e-6), 'replan must not return to the old entrance')
}

{
  const expanded = Navigation.inflatePolygon(rectangle, 5)
  assert.equal(JSON.stringify(expanded.map(value => value.map(Math.round))), JSON.stringify([[35, 35], [65, 35], [65, 65], [35, 65]]))
  const config = { boundary: square, obstacles: [rectangle], radius: 5 }
  assert.equal(Navigation.isWalkable([35, 50], config), true, 'inflated obstacle boundary is legal')
  assert.equal(Navigation.isWalkable([35.01, 50], config), false, 'inside the safety envelope is illegal')
  assert.equal(Navigation.segmentVisible([10, 35], [90, 35], config), true, 'tangent segment is legal')
  assert.equal(Navigation.segmentVisible([10, 35.1], [90, 35.1], config), false, 'continuous test catches shallow penetration')
}

{
  const obstacles = [
    [[30, 35], [55, 35], [55, 60], [30, 60]],
    [[45, 45], [70, 45], [70, 70], [45, 70]],
    [[72, 20], [82, 20], [82, 55], [72, 55]],
  ]
  const config = { boundary: square, obstacles, radius: 2 }
  const result = Navigation.route([8, 50], [92, 50], config)
  assert.ok(result.points.length >= 3, 'multiple overlapping obstacles need a detour')
  assert.ok(everySegmentVisible(result, config), 'no graph edge may cross an overlapping obstacle interior')
  result.points.forEach(value => assert.equal(Navigation.isWalkable(value, config), true))
}

{
  const config = { boundary: square, obstacles: [], radius: 5 }
  assert.equal(Navigation.isWalkable([4.999, 50], config), false)
  assert.equal(Navigation.isWalkable([5, 50], config), true)
  const edgeStart = Navigation.route([5, 50], [75, 75], config)
  assert.ok(edgeStart.points.length > 0, 'a legal edge position must support replanning')
  const same = Navigation.route([5, 50], [5, 50], config)
  assert.equal(same.direct, true)
  assert.equal(same.length, 0)
  assert.equal(same.points.length, 1)
}

{
  const wall = [[40, -10], [60, -10], [60, 110], [40, 110]]
  const result = Navigation.route([10, 50], [90, 50], { boundary: square, obstacles: [wall], radius: 0 })
  assert.equal(result.reason, 'NO_PATH')
  assert.equal(result.points.length, 0, 'failure must never fall back to a line through an obstacle')
  assert.equal(result.length, Infinity)
}

{
  const invalidStart = Navigation.route([2, 50], [80, 50], { boundary: square, obstacles: [], radius: 5 })
  assert.equal(invalidStart.reason, 'START_NOT_WALKABLE')
  assert.equal(invalidStart.points.length, 0)
  const invalidEnd = Navigation.route([10, 50], [50, 50], { boundary: square, obstacles: [rectangle], radius: 0 })
  assert.equal(invalidEnd.reason, 'END_NOT_WALKABLE')
}

console.log('navigation.test.mjs: 7 scenarios passed')
