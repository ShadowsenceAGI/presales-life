import fs from 'node:fs';
import vm from 'node:vm';

const box = { window: {}, console };
vm.createContext(box);
for (const file of ['source/navigation.js', 'source/life-layouts.js']) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), box, { filename: file });
}

const Navigation = box.window.Navigation;
const layouts = box.window.LifeLayouts;
const EPSILON = 1e-6;
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const samePoint = (a, b) => Math.abs(a.x - b.x) < EPSILON && Math.abs(a.y - b.y) < EPSILON;
const asPoint = value => ({ x: value[0], y: value[1] });
const checks = [];
const failures = [];
function check(condition, message, context) {
  if (!condition) failures.push({ ...context, message });
  return condition;
}

for (const layout of [layouts.street, layouts.home]) {
  const nodes = [
    { id: 'entrance', title: '入口', point: asPoint(layout.entrance) },
    ...layout.points.map(point => ({ id: point.id, title: point.title, point: asPoint(point.spot) }))
  ];

  for (const node of nodes) {
    check(Navigation.isWalkable(node.point, layout.navigation), `${layout.id}/${node.id} must be walkable`, {
      layout: layout.id, node: node.id, point: node.point
    });
  }

  for (const from of nodes) {
    for (const to of nodes) {
      if (from === to) continue;
      const result = Navigation.route(from.point, to.point, layout.navigation);
      const context = { layout: layout.id, from: from.id, to: to.id };
      if (!check(!result.reason, `${layout.id}: ${from.id} -> ${to.id} failed: ${result.reason}`, context)) {
        checks.push({ ...context, direct: false, waypoints: 0, length: null, straightLength: Number(distance(from.point, to.point).toFixed(3)), segmentChecks: 0, reason: result.reason });
        continue;
      }
      const sameEndpoint = samePoint(from.point, to.point);
      if (!check(Array.isArray(result.points) && result.points.length >= (sameEndpoint ? 1 : 2), `${layout.id}: empty route`, context)) continue;
      check(Number.isFinite(result.length), `${layout.id}: route length is not finite`, context);
      check(samePoint(result.points[0], from.point), `${layout.id}: route start drifted for ${from.id}`, context);
      check(samePoint(result.points.at(-1), to.point), `${layout.id}: route end drifted for ${to.id}`, context);

      let measuredLength = 0;
      for (let index = 0; index < result.points.length; index += 1) {
        const point = result.points[index];
        check(Number.isFinite(point.x) && Number.isFinite(point.y), `${layout.id}: non-finite waypoint`, { ...context, waypoint: index });
        check(Navigation.isWalkable(point, layout.navigation), `${layout.id}: waypoint is not walkable`, { ...context, waypoint: index, point });
        if (!index) continue;
        const previous = result.points[index - 1];
        check(!samePoint(previous, point), `${layout.id}: duplicate consecutive waypoint`, { ...context, segment: index - 1 });
        check(Navigation.segmentVisible(previous, point, layout.navigation), `${layout.id}: blocked segment ${index - 1} in ${from.id} -> ${to.id}`, { ...context, segment: index - 1 });
        measuredLength += distance(previous, point);
      }

      const straightLength = distance(from.point, to.point);
      const straightVisible = Navigation.segmentVisible(from.point, to.point, layout.navigation);
      check(result.length + EPSILON >= straightLength, `${layout.id}: route is shorter than Euclidean distance`, context);
      check(Math.abs(result.length - measuredLength) < EPSILON, `${layout.id}: reported length mismatch`, context);
      check(result.direct === straightVisible, `${layout.id}: direct flag disagrees with segment visibility`, context);
      if (result.direct) {
        check(result.points.length === (sameEndpoint ? 1 : 2), `${layout.id}: direct route has extra points`, context);
        check(Math.abs(result.length - straightLength) < EPSILON, `${layout.id}: direct length mismatch`, context);
      }

      checks.push({
        layout: layout.id,
        from: from.id,
        to: to.id,
        direct: result.direct,
        waypoints: result.points.length,
        length: Number(result.length.toFixed(3)),
        straightLength: Number(straightLength.toFixed(3)),
        segmentChecks: result.points.length - 1
      });
    }
  }
}

check(checks.length === 62, 'expected all 62 ordered point pairs', { actual: checks.length });
for (const forward of checks) {
  const reverse = checks.find(item => item.layout === forward.layout && item.from === forward.to && item.to === forward.from);
  check(!!reverse, `missing reverse route for ${forward.layout}/${forward.from}/${forward.to}`, forward);
  if (reverse && forward.length !== null && reverse.length !== null) {
    check(Math.abs(forward.length - reverse.length) < .002, `asymmetric route length for ${forward.layout}/${forward.from}/${forward.to}`, forward);
  }
}

const evidence = {
  passed: failures.length === 0,
  layouts: 2,
  orderedPointPairs: checks.length,
  streetPairs: checks.filter(item => item.layout === 'street').length,
  homePairs: checks.filter(item => item.layout === 'home').length,
  directRoutes: checks.filter(item => item.direct).length,
  routedSegments: checks.reduce((sum, item) => sum + item.segmentChecks, 0),
  failureCount: failures.length,
  failures,
  assertions: [
    'all endpoints and waypoints are walkable',
    'route endpoints equal requested endpoints',
    'every route segment passes Navigation.segmentVisible',
    'reported route length equals measured segment length',
    'direct routes equal Euclidean distance',
    'forward and reverse route lengths agree'
  ],
  routes: checks
};

fs.mkdirSync('work/qa', { recursive: true });
fs.writeFileSync('work/qa/life-route-checks.json', JSON.stringify(evidence, null, 2));
console.log(JSON.stringify({
  passed: evidence.passed,
  orderedPointPairs: evidence.orderedPointPairs,
  streetPairs: evidence.streetPairs,
  homePairs: evidence.homePairs,
  directRoutes: evidence.directRoutes,
  routedSegments: evidence.routedSegments,
  failures: evidence.failureCount,
  output: 'work/qa/life-route-checks.json'
}, null, 2));
if (!evidence.passed) throw new Error(`life navigation checks failed: ${evidence.failureCount}; see work/qa/life-route-checks.json`);
