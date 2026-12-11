import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const sourceDir = path.dirname(fileURLToPath(import.meta.url))
const projectDir = path.dirname(sourceDir)
const outputPath = path.join(projectDir, 'work', 'qa', 'room-route-checks.json')

const box = { window: {}, console }
vm.createContext(box)
for (const file of ['rooms.js', 'navigation.js', 'layouts.js']) {
  vm.runInContext(fs.readFileSync(path.join(sourceDir, file), 'utf8'), box, { filename: file })
}

const rooms = box.window.RoomData?.rooms ?? []
const Navigation = box.window.Navigation
const EPS = 1e-5
const failures = []
const roomReports = []
let entryRoutes = 0
let pairRoutes = 0
let replanRoutes = 0
let segmentChecks = 0
let directExpectations = 0

function asPoint(value) {
  return Array.isArray(value) ? { x: value[0], y: value[1] } : { x: value.x, y: value.y }
}

function distance(a, b) {
  const first = asPoint(a)
  const second = asPoint(b)
  return Math.hypot(first.x - second.x, first.y - second.y)
}

function samePoint(a, b) {
  return distance(a, b) <= EPS
}

function polylineLength(points) {
  let total = 0
  for (let index = 1; index < points.length; index += 1) total += distance(points[index - 1], points[index])
  return total
}

function midpoint(points) {
  const total = polylineLength(points)
  if (points.length === 1 || total <= EPS) return asPoint(points[0])
  let remaining = total / 2
  for (let index = 1; index < points.length; index += 1) {
    const a = asPoint(points[index - 1])
    const b = asPoint(points[index])
    const length = distance(a, b)
    if (remaining <= length + EPS) {
      const ratio = length <= EPS ? 0 : Math.min(1, remaining / length)
      return { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio }
    }
    remaining -= length
  }
  return asPoint(points.at(-1))
}

function stationLabel(station, index) {
  return station.id || station.title || `station-${index + 1}`
}

function addFailure(room, type, data = {}) {
  const record = { roomId: room.id, roomTitle: room.title, type, ...data }
  failures.push(record)
  return record
}

function validateRoute(room, from, to, label, kind) {
  const directVisible = Navigation.segmentVisible(from, to, room.navigation)
  const result = Navigation.route(from, to, room.navigation)
  const localFailures = []
  if (!result.points.length) {
    localFailures.push(addFailure(room, 'unreachable', { kind, label, reason: result.reason }))
    return { result, localFailures, directVisible }
  }
  if (!samePoint(result.points[0], from)) {
    localFailures.push(addFailure(room, 'route-start-changed', { kind, label, expected: asPoint(from), actual: asPoint(result.points[0]) }))
  }
  if (!samePoint(result.points.at(-1), to)) {
    localFailures.push(addFailure(room, 'route-end-changed', { kind, label, expected: asPoint(to), actual: asPoint(result.points.at(-1)) }))
  }
  if (directVisible) {
    directExpectations += 1
    if (!result.direct || result.points.length !== (samePoint(from, to) ? 1 : 2)) {
      localFailures.push(addFailure(room, 'visible-route-not-direct', { kind, label, points: result.points.length, direct: result.direct }))
    }
  } else if (result.direct) {
    localFailures.push(addFailure(room, 'blocked-route-marked-direct', { kind, label }))
  }
  for (let index = 1; index < result.points.length; index += 1) {
    segmentChecks += 1
    if (!Navigation.segmentVisible(result.points[index - 1], result.points[index], room.navigation)) {
      localFailures.push(addFailure(room, 'segment-crosses-obstacle', { kind, label, segment: index,
        from: asPoint(result.points[index - 1]), to: asPoint(result.points[index]) }))
    }
  }
  const measured = polylineLength(result.points)
  if (!Number.isFinite(result.length) || Math.abs(measured - result.length) > EPS) {
    localFailures.push(addFailure(room, 'length-mismatch', { kind, label, reported: result.length, measured }))
  }
  return { result, localFailures, directVisible }
}

if (!Navigation || typeof Navigation.route !== 'function') throw new Error('Navigation IIFE did not load')

for (const room of rooms) {
  const before = failures.length
  const stations = room.stations ?? []
  const invalidPoints = []
  const entranceWalkable = Navigation.isWalkable(room.entrance, room.navigation)
  if (!entranceWalkable) {
    invalidPoints.push({ type: 'entrance', point: asPoint(room.entrance) })
    addFailure(room, 'initial-point-in-obstacle-or-outside', { pointType: 'entrance', point: asPoint(room.entrance) })
  }
  stations.forEach((station, index) => {
    if (!Navigation.isWalkable(station.spot, room.navigation)) {
      const label = stationLabel(station, index)
      invalidPoints.push({ type: 'station', station: label, point: asPoint(station.spot) })
      addFailure(room, 'initial-point-in-obstacle-or-outside', { pointType: 'station', station: label, point: asPoint(station.spot) })
    }
  })

  stations.forEach((station, index) => {
    entryRoutes += 1
    const label = `entrance -> ${stationLabel(station, index)}`
    validateRoute(room, room.entrance, station.spot, label, 'entry')
  })

  const pairLengths = new Map()
  for (let fromIndex = 0; fromIndex < stations.length; fromIndex += 1) {
    for (let toIndex = 0; toIndex < stations.length; toIndex += 1) {
      if (fromIndex === toIndex) continue
      pairRoutes += 1
      const fromStation = stations[fromIndex]
      const toStation = stations[toIndex]
      const fromLabel = stationLabel(fromStation, fromIndex)
      const toLabel = stationLabel(toStation, toIndex)
      const checked = validateRoute(room, fromStation.spot, toStation.spot, `${fromLabel} -> ${toLabel}`, 'station-pair')
      if (checked.result.points.length) pairLengths.set(`${fromIndex}:${toIndex}`, checked.result.length)
    }
  }
  for (const [key, length] of pairLengths) {
    const [fromIndex, toIndex] = key.split(':').map(Number)
    const reverse = pairLengths.get(`${toIndex}:${fromIndex}`)
    if (reverse !== undefined && Math.abs(length - reverse) > EPS) {
      addFailure(room, 'asymmetric-shortest-length', { label: `${stationLabel(stations[fromIndex], fromIndex)} <-> ${stationLabel(stations[toIndex], toIndex)}`, forward: length, reverse })
    }
  }

  stations.forEach((station, index) => {
    const initial = Navigation.route(room.entrance, station.spot, room.navigation)
    if (!initial.points.length) return
    const from = midpoint(initial.points)
    const alternateIndex = (index + 1) % stations.length
    const alternate = stations[alternateIndex]
    replanRoutes += 1
    const label = `mid(${stationLabel(station, index)}) -> ${stationLabel(alternate, alternateIndex)}`
    const checked = validateRoute(room, from, alternate.spot, label, 'mid-route-replan')
    if (checked.result.points.length && !samePoint(checked.result.points[0], from)) {
      // validateRoute already records this; this branch keeps the intent explicit.
    }
  })

  roomReports.push({
    roomId: room.id,
    roomTitle: room.title,
    stations: stations.length,
    entrance: asPoint(room.entrance),
    entranceWalkable,
    invalidPoints,
    entryRoutes: stations.length,
    orderedStationPairRoutes: stations.length * Math.max(0, stations.length - 1),
    midpointReplans: stations.length,
    failures: failures.slice(before),
  })
}

const groupedFailures = roomReports.flatMap(room => {
  const groups = new Map()
  for (const failure of room.failures) {
    const labels = groups.get(failure.type) ?? []
    if (failure.label && labels.length < 8) labels.push(failure.label)
    else if (failure.station && labels.length < 8) labels.push(failure.station)
    else if (failure.pointType && labels.length < 8) labels.push(failure.pointType)
    groups.set(failure.type, labels)
  }
  return [...groups].map(([type, labels]) => ({ roomId: room.roomId, type,
    count: room.failures.filter(item => item.type === type).length, examples: labels }))
})

const report = {
  checkedAt: new Date().toISOString(),
  scope: 'Six room navigation geometry loaded from rooms.js + layouts.js; continuous collision uses navigation.js.',
  summary: {
    rooms: rooms.length,
    stations: rooms.reduce((total, room) => total + room.stations.length, 0),
    entryRoutes,
    orderedStationPairRoutes: pairRoutes,
    midpointReplans: replanRoutes,
    totalRoutes: entryRoutes + pairRoutes + replanRoutes,
    directExpectations,
    segmentChecks,
    failures: failures.length,
    passed: rooms.length === 6 && rooms.reduce((total, room) => total + room.stations.length, 0) === 34 && failures.length === 0,
  },
  failureList: groupedFailures,
  rooms: roomReports,
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true })
fs.writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
console.log(JSON.stringify({ output: outputPath, ...report.summary }, null, 2))
if (groupedFailures.length) {
  console.error('Route validation failures:')
  for (const failure of groupedFailures) console.error(`- ${failure.roomId}: ${failure.type} x${failure.count}${failure.examples.length ? ` (${failure.examples.join('; ')})` : ''}`)
}
if (!report.summary.passed) process.exitCode = 1
