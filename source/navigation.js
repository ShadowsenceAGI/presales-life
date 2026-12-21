(function (global) {
  'use strict'

  var EPS = 1e-8
  var INTERIOR_EPS = 1e-7

  function point(value) {
    var x = Array.isArray(value) ? value[0] : value && value.x
    var y = Array.isArray(value) ? value[1] : value && value.y
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError('Point coordinates must be finite numbers')
    return { x: Number(x), y: Number(y) }
  }

  function add(a, b) { return { x: a.x + b.x, y: a.y + b.y } }
  function subtract(a, b) { return { x: a.x - b.x, y: a.y - b.y } }
  function scale(a, factor) { return { x: a.x * factor, y: a.y * factor } }
  function dot(a, b) { return a.x * b.x + a.y * b.y }
  function cross(a, b) { return a.x * b.y - a.y * b.x }
  function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) }
  function samePoint(a, b) { return distance(a, b) <= EPS }

  function signedArea(poly) {
    var total = 0
    for (var i = 0; i < poly.length; i += 1) total += cross(poly[i], poly[(i + 1) % poly.length])
    return total / 2
  }

  function normalizePolygon(raw) {
    if (!Array.isArray(raw)) throw new TypeError('Polygon must be an array')
    var poly = []
    for (var i = 0; i < raw.length; i += 1) {
      var candidate = point(raw[i])
      if (!poly.length || !samePoint(poly[poly.length - 1], candidate)) poly.push(candidate)
    }
    if (poly.length > 1 && samePoint(poly[0], poly[poly.length - 1])) poly.pop()
    if (poly.length < 3) throw new TypeError('Polygon needs at least three distinct vertices')

    var changed = true
    while (changed && poly.length > 3) {
      changed = false
      for (var j = 0; j < poly.length; j += 1) {
        var prev = poly[(j - 1 + poly.length) % poly.length]
        var current = poly[j]
        var next = poly[(j + 1) % poly.length]
        var before = subtract(current, prev)
        var after = subtract(next, current)
        if (Math.abs(cross(before, after)) <= EPS && dot(before, after) >= 0) {
          poly.splice(j, 1)
          changed = true
          break
        }
      }
    }

    var area = signedArea(poly)
    if (Math.abs(area) <= EPS) throw new TypeError('Polygon area must be non-zero')
    if (area < 0) poly.reverse()
    for (var k = 0; k < poly.length; k += 1) {
      var first = subtract(poly[(k + 1) % poly.length], poly[k])
      var second = subtract(poly[(k + 2) % poly.length], poly[(k + 1) % poly.length])
      if (cross(first, second) < -EPS) throw new TypeError('Only convex polygons are supported')
    }
    return poly
  }

  function offsetLines(poly, inwardDistance) {
    var lines = []
    for (var i = 0; i < poly.length; i += 1) {
      var a = poly[i]
      var b = poly[(i + 1) % poly.length]
      var edge = subtract(b, a)
      var length = Math.hypot(edge.x, edge.y)
      if (length <= EPS) throw new TypeError('Polygon contains a zero-length edge')
      var inwardNormal = { x: -edge.y / length, y: edge.x / length }
      lines.push({ normal: inwardNormal, constant: dot(inwardNormal, a) + inwardDistance })
    }
    return lines
  }

  function intersectLines(first, second) {
    var determinant = cross(first.normal, second.normal)
    if (Math.abs(determinant) <= EPS) return undefined
    return {
      x: (first.constant * second.normal.y - first.normal.y * second.constant) / determinant,
      y: (first.normal.x * second.constant - first.constant * second.normal.x) / determinant,
    }
  }

  function offsetConvex(poly, inwardDistance) {
    var lines = offsetLines(poly, inwardDistance)
    var result = []
    for (var i = 0; i < lines.length; i += 1) {
      var vertex = intersectLines(lines[(i - 1 + lines.length) % lines.length], lines[i])
      if (!vertex) return []
      result.push(vertex)
    }
    for (var j = 0; j < result.length; j += 1) {
      for (var k = 0; k < lines.length; k += 1) {
        if (dot(lines[k].normal, result[j]) < lines[k].constant - INTERIOR_EPS) return []
      }
    }
    return result
  }

  function insideInclusive(value, poly) {
    for (var i = 0; i < poly.length; i += 1) {
      if (cross(subtract(poly[(i + 1) % poly.length], poly[i]), subtract(value, poly[i])) < -INTERIOR_EPS) return false
    }
    return true
  }

  function insideStrict(value, poly) {
    for (var i = 0; i < poly.length; i += 1) {
      if (cross(subtract(poly[(i + 1) % poly.length], poly[i]), subtract(value, poly[i])) <= INTERIOR_EPS) return false
    }
    return true
  }

  function prepare(config) {
    if (!config || !Array.isArray(config.boundary)) throw new TypeError('A convex boundary is required')
    var radius = config.radius === undefined ? 0 : Number(config.radius)
    if (!Number.isFinite(radius) || radius < 0) throw new TypeError('Radius must be a non-negative finite number')
    var boundarySource = normalizePolygon(config.boundary)
    var boundary = offsetConvex(boundarySource, radius)
    if (boundary.length < 3) throw new TypeError('Radius leaves no walkable boundary')
    var obstacles = (config.obstacles || []).map(function (raw) {
      return offsetConvex(normalizePolygon(raw), -radius)
    })
    return { boundary: boundary, obstacles: obstacles, radius: radius }
  }

  function walkablePrepared(value, prepared) {
    if (!insideInclusive(value, prepared.boundary)) return false
    for (var i = 0; i < prepared.obstacles.length; i += 1) {
      if (insideStrict(value, prepared.obstacles[i])) return false
    }
    return true
  }

  // Half-plane clipping asks whether any part of the segment lies strictly
  // inside the convex polygon. A tangent or a segment along an edge remains legal.
  function segmentEntersInterior(a, b, poly) {
    var direction = subtract(b, a)
    var low = 0
    var high = 1
    for (var i = 0; i < poly.length; i += 1) {
      var edge = subtract(poly[(i + 1) % poly.length], poly[i])
      var alpha = cross(edge, subtract(a, poly[i]))
      var beta = cross(edge, direction)
      if (Math.abs(beta) <= EPS) {
        if (alpha <= INTERIOR_EPS) return false
        continue
      }
      var limit = (INTERIOR_EPS - alpha) / beta
      if (beta > 0) low = Math.max(low, limit)
      else high = Math.min(high, limit)
      if (low > high) return false
    }
    // Do not widen this final overlap with EPS: when the segment ends exactly
    // on a corner, the strict-interior interval begins just after t=1.
    return high >= 0 && low <= 1 && Math.max(low, 0) <= Math.min(high, 1)
  }

  function visiblePrepared(a, b, prepared) {
    if (!walkablePrepared(a, prepared) || !walkablePrepared(b, prepared)) return false
    // The shrunken outer polygon is convex, so legal endpoints imply the full
    // segment stays inside it. Obstacles still need continuous intersection tests.
    for (var i = 0; i < prepared.obstacles.length; i += 1) {
      if (segmentEntersInterior(a, b, prepared.obstacles[i])) return false
    }
    return true
  }

  function onSegment(value, a, b) {
    if (Math.abs(cross(subtract(b, a), subtract(value, a))) > INTERIOR_EPS) return false
    return dot(subtract(value, a), subtract(value, b)) <= INTERIOR_EPS
  }

  function segmentIntersections(a, b, c, d) {
    var r = subtract(b, a)
    var s = subtract(d, c)
    var denominator = cross(r, s)
    var delta = subtract(c, a)
    if (Math.abs(denominator) > EPS) {
      var t = cross(delta, s) / denominator
      var u = cross(delta, r) / denominator
      if (t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS) return [add(a, scale(r, Math.max(0, Math.min(1, t))))]
      return []
    }
    if (Math.abs(cross(delta, r)) > INTERIOR_EPS) return []
    var values = []
    ;[a, b, c, d].forEach(function (candidate) {
      if (onSegment(candidate, a, b) && onSegment(candidate, c, d) && !values.some(function (value) { return samePoint(value, candidate) })) values.push(candidate)
    })
    return values
  }

  function addUnique(values, candidate) {
    if (!values.some(function (value) { return samePoint(value, candidate) })) values.push({ x: candidate.x, y: candidate.y })
  }

  function polygonEdgeIntersections(first, second, output) {
    for (var i = 0; i < first.length; i += 1) {
      for (var j = 0; j < second.length; j += 1) {
        var hits = segmentIntersections(first[i], first[(i + 1) % first.length], second[j], second[(j + 1) % second.length])
        hits.forEach(function (hit) { addUnique(output, hit) })
      }
    }
  }

  function graphCandidates(prepared) {
    var candidates = []
    prepared.boundary.forEach(function (value) { addUnique(candidates, value) })
    prepared.obstacles.forEach(function (poly) { poly.forEach(function (value) { addUnique(candidates, value) }) })
    for (var i = 0; i < prepared.obstacles.length; i += 1) {
      polygonEdgeIntersections(prepared.boundary, prepared.obstacles[i], candidates)
      for (var j = i + 1; j < prepared.obstacles.length; j += 1) polygonEdgeIntersections(prepared.obstacles[i], prepared.obstacles[j], candidates)
    }
    return candidates.filter(function (value) { return walkablePrepared(value, prepared) })
  }

  function pathLength(points) {
    var total = 0
    for (var i = 1; i < points.length; i += 1) total += distance(points[i - 1], points[i])
    return total
  }

  function failure(reason) { return { points: [], length: Infinity, direct: false, reason: reason } }

  function route(from, to, config) {
    var start
    var finish
    var prepared
    try {
      start = point(from)
      finish = point(to)
      prepared = prepare(config)
    } catch (error) {
      return failure('INVALID_CONFIG')
    }
    if (!walkablePrepared(start, prepared)) return failure('START_NOT_WALKABLE')
    if (!walkablePrepared(finish, prepared)) return failure('END_NOT_WALKABLE')
    if (samePoint(start, finish)) return { points: [start], length: 0, direct: true }
    if (visiblePrepared(start, finish, prepared)) return { points: [start, finish], length: distance(start, finish), direct: true }

    var nodes = [start, finish]
    graphCandidates(prepared).forEach(function (candidate) {
      if (!samePoint(candidate, start) && !samePoint(candidate, finish)) addUnique(nodes, candidate)
    })
    var adjacency = nodes.map(function () { return [] })
    for (var i = 0; i < nodes.length; i += 1) {
      for (var j = i + 1; j < nodes.length; j += 1) {
        if (!visiblePrepared(nodes[i], nodes[j], prepared)) continue
        var weight = distance(nodes[i], nodes[j])
        adjacency[i].push({ node: j, weight: weight })
        adjacency[j].push({ node: i, weight: weight })
      }
    }

    var costs = nodes.map(function () { return Infinity })
    var previous = nodes.map(function () { return -1 })
    var visited = nodes.map(function () { return false })
    costs[0] = 0
    for (var round = 0; round < nodes.length; round += 1) {
      var current = -1
      for (var index = 0; index < nodes.length; index += 1) {
        if (!visited[index] && (current < 0 || costs[index] < costs[current] - EPS)) current = index
      }
      if (current < 0 || !Number.isFinite(costs[current])) break
      if (current === 1) break
      visited[current] = true
      adjacency[current].forEach(function (edge) {
        var next = costs[current] + edge.weight
        if (next < costs[edge.node] - EPS) {
          costs[edge.node] = next
          previous[edge.node] = current
        }
      })
    }
    if (!Number.isFinite(costs[1])) return failure('NO_PATH')

    var indices = []
    for (var cursor = 1; cursor >= 0; cursor = previous[cursor]) {
      indices.push(cursor)
      if (cursor === 0) break
      if (previous[cursor] < 0) return failure('NO_PATH')
    }
    indices.reverse()
    var points = indices.map(function (index) { return { x: nodes[index].x, y: nodes[index].y } })
    return { points: points, length: pathLength(points), direct: false }
  }

  function inflatePolygon(poly, radius) {
    try {
      var amount = Number(radius)
      if (!Number.isFinite(amount) || amount < 0) return []
      return offsetConvex(normalizePolygon(poly), -amount).map(function (value) { return [value.x, value.y] })
    } catch (error) {
      return []
    }
  }

  function isWalkable(value, config) {
    try { return walkablePrepared(point(value), prepare(config)) } catch (error) { return false }
  }

  function segmentVisible(a, b, config) {
    try { return visiblePrepared(point(a), point(b), prepare(config)) } catch (error) { return false }
  }

  // Sweep a continuous ray for keyboard and touch. Floor clicks use the
  // full path planner, but held input may only follow a clear segment.
  function steer(origin, vx, vy, config, reach = 320) {
    const start = point(origin)
    const nav = prepare(config)
    const size = Math.hypot(vx, vy * .72)
    if (!size || !Number.isFinite(size) || !walkablePrepared(start, nav)) return null
    const dx = vx / size, dy = vy * .72 / size
    function sweep(x, y) {
      const at = d => ({ x: start.x + d * x, y: start.y + d * y })
      let a = 0, b = reach
      if (visiblePrepared(start, at(b), nav)) return at(b)
      for (let k=0; k<13; k++) {
        const mid = (a+b) / 2
        if (visiblePrepared(start, at(mid), nav)) a = mid
        else b = mid
      }
      return a > 1.2 ? at(a) : null
    }
    const target = sweep(dx,dy)
    if (target && distance(start,target)>3) return target
    // Near a counter or a diagonal wall slide along the closest tangent.
    // Never guess an axis that points behind the held direction.
    let best = target, alignment = .20
    for (const polygon of [nav.boundary,...nav.obstacles]) {
      for (let k=0; k<polygon.length; k++) {
        const a=polygon[k], b=polygon[(k+1)%polygon.length], len=distance(a,b)
        if (len<EPS) continue
        const ux=(b.x-a.x)/len, uy=(b.y-a.y)/len
        const along=Math.max(0,Math.min(len,(start.x-a.x)*ux+(start.y-a.y)*uy))
        if (Math.hypot(a.x+along*ux-start.x,a.y+along*uy-start.y)>4) continue
        const dot=dx*ux+dy*uy
        if (Math.abs(dot)<alignment) continue
        const slide=sweep(ux*Math.sign(dot),uy*Math.sign(dot))
        if (slide && distance(start,slide)>2) { alignment=Math.abs(dot);best=slide }
      }
    }
    return best
  }

  // A visit ends on a reachable piece of floor, facing the speaker. The
  // actor may be standing inside a counter or just outside the walkable map.
  function approach(origin, target, config, options = {}) {
    const start = point(origin)
    const goal = point(target)
    const nav = prepare(config)
    if (!walkablePrepared(start, nav)) return null
    const range = options.spacing || 102
    const preferred = options.preferred && point(options.preferred)
    const choices = []
    const add = (p, bias) => {
      if (!walkablePrepared(p, nav)) return
      const gap = distance(p, goal)
      if (gap < range * .68 || gap > range * 2.25) return
      // Leave horizontal space between silhouettes. Prefer the player's
      // side of a counter to a path behind the person we want to speak to.
      const score = bias + Math.abs(gap-range)*1.15 + Math.min(350,distance(start,p))*.18 +
        Math.max(0,range*.64-Math.abs(goal.x-p.x))*.9
      choices.push({p,score})
    }
    if (preferred) add(preferred, -48)
    add(start, -24)
    for (const factor of [1,.83,1.24,1.65,2.1]) {
      for (let i=0;i<16;i++) {
        const a=i*Math.PI/8, r=range*factor
        add({x:goal.x+Math.cos(a)*r, y:goal.y+Math.sin(a)*r},0)
      }
    }
    choices.sort((a,b)=>a.score-b.score)
    for(const {p} of choices) {
      const result=route(start,p,config)
      if(result.points.length) return {target:p,route:result}
    }
    return null
  }

  // Floor taps near the edge of a prop snap to the nearest valid point.
  function floorPoint(input,config,radius=60) {
    const pos=point(input)
    const nav=prepare(config)
    if (walkablePrepared(pos,nav)) return pos
    for(let r=8;r<=radius;r+=8) {
      for(let i=0;i<16;i++) {
        const a=i*Math.PI/8
        const p={x:pos.x+Math.cos(a)*r,y:pos.y+Math.sin(a)*r}
        if (walkablePrepared(p,nav)) return p
      }
    }
    return null
  }

  global.Navigation = Object.freeze({
    approach, floorPoint,
    steer: steer,
    route: route,
    inflatePolygon: inflatePolygon,
    isWalkable: isWalkable,
    segmentVisible: segmentVisible,
  })
})(typeof window !== 'undefined' ? window : globalThis)
