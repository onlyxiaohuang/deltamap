'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Load the browser modules as shipped, including when the Pro package uses ESM.
const root = path.join(__dirname, '..');
const browser = vm.createContext({window: {}});
function load(file) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), browser, {filename: file});
}
for (const file of ['vehicle-data.js', 'battle-tables.js', 'tactics.js', 'assets/data/attack-reference.js', 'assets/data/king-maps.js']) load(file);
const ids = fs.readdirSync(path.join(root, 'assets/data'))
  .filter(name => /^map_\w+\.js$/.test(name)).map(name => name.slice(4, -3));
for (const id of ids) load('assets/data/map_' + id + '.js');
const {window} = browser;
const {VehicleData, Tactics, KingMaps} = window;

// The parser receives the editor's projection as an argument. A deterministic
// stub keeps these tests focused on matching the correct source coordinates.
const project = ({x, y}) => ({x: 2048 + Number(x) / 256, y: 2048 + Number(y) / 256});
function groups(id, mode = 'attack') {
  const src = window[id + (mode === 'attack' ? '_pc' : '_pc_s')];
  return VehicleData.parse(src, window[id].info, mode, project);
}
const point = (x, y) => ({x, y});
const arrow = (a, b) => ({type: 'arrow', team: 'friendly', points: [a, b]});
const meters = [2048, 1024];

test('all bundled PC maps parse both modes without silently supplying attack data for king', () => {
  assert.ok(ids.includes('pc') && ids.includes('tjg'));
  for (const id of ids) {
    assert.ok(groups(id).length > 0, id);
    assert.equal(groups(id, 'occupy').length, 1, id);
    assert.equal(VehicleData.parse(window[id + '_pc'], window[id].info, 'king', project).length, 0);
    for (const group of [...groups(id), ...groups(id, 'occupy')]) {
      for (const row of group.rows) {
        assert.ok(row.name && row.icon, id + ' missing name or icon');
        for (const n of [row.cd, row.count]) assert.ok(n === null || Number.isFinite(n));
      }
    }
  }
});

test('PC excludes mobile-only deployments and keeps the PC ticket trigger', () => {
  const rows = groups('jq', 'occupy')[0].rows;
  assert.ok(rows.some(r => r.icon === 'deploy_atvqdxc'));
  assert.ok(!rows.some(r => r.location === '据点D' && r.count === 11));
  const spawn = groups('hdz')[0].rows.find(r => r.kind === 'spawn' && r.icon === 'q_orvtjc');
  assert.match(spawn.condition, /300票/);
  assert.doesNotMatch(spawn.condition, /280票|手游/);
  assert.equal(spawn.side, 'unknown');
});

test('same-stage opposing vehicles remain distinct and ticket triggers are not cooldowns', () => {
  const [a, b, c] = groups('mgjcq');
  assert.ok(a.rows.some(r => r.icon === 'deploy_qxtk'));
  const guns = b.rows.filter(r => r.icon === 'deploy_lstjp' && r.kind === 'deploy');
  assert.deepEqual(Array.from(guns, r => r.side).sort(), ['attack', 'defense']);
  assert.ok(guns.every(r => r.count === 1 && r.cd === 90));
  for (const [group, threshold] of [[b, '80%'], [c, '40%']]) {
    const lsv = group.rows.find(r => r.icon === 'q_lqqdxc' && r.kind === 'spawn');
    assert.ok(lsv.point && lsv.condition.includes(threshold));
    assert.equal(lsv.cd, null);
    assert.equal(lsv.count, null);
  }
});

test('separate boat spawns survive while duplicate deployment records do not inflate counts', () => {
  const boats = groups('pc')[0].rows.filter(r => r.kind === 'spawn' && r.icon === 'q_cfz');
  assert.equal(boats.length, 8);
  assert.equal(new Set(boats.map(r => JSON.stringify(r.point))).size, 8);
  assert.ok(boats.some(r => /损毁后5\s*秒刷新/.test(r.condition)));
  const vehicles = groups('dg', 'occupy')[0].rows.filter(r =>
    r.location === '运输要道' && r.icon === 'deploy_orvtjc');
  assert.equal(vehicles.length, 1);
  assert.equal(vehicles[0].count, 1);
});

test('occupy unlocks identify the correct faction and actual objective anchor', () => {
  const rows = groups('pc', 'occupy')[0].rows;
  const anchors = window.pc_pc_s.mapArticle.flat(Infinity);
  for (const [location, side] of [['据点A', 'attack'], ['据点F', 'defense']]) {
    const vehicle = rows.find(r => r.icon === 'deploy_g1bzc' && r.location === location);
    assert.equal(vehicle.side, side);
    assert.match(vehicle.condition, /占领/);
    const expected = project(anchors.find(a => a.name === location));
    assert.equal(vehicle.point.x, expected.x);
    assert.equal(vehicle.point.y, expected.y);
  }
  const shared = groups('tjg', 'occupy')[0].rows.find(r => r.side === 'both');
  assert.ok(shared.points.some(p => p.side === 'attack'));
  assert.ok(!shared.points.some(p => p.side === 'defense'));
});

test('king deployment limits are distinct from count, and map positions fit the canvas', () => {
  const tank = KingMaps.pc[0].rows.find(r => r.side === 'attack' && r.icon === 'deploy_m1a4zztk');
  assert.equal(tank.count, 1);
  assert.equal(tank.limit, 3);
  assert.equal(tank.cd, 150);
  for (const [id, stages] of Object.entries(KingMaps)) {
    assert.ok(ids.includes(id), id);
    for (const stage of stages) {
      assert.ok(stage.objectives.length, id);
      for (const p of [...stage.objectives, ...stage.rows.flatMap(r => r.points || [])]) {
        assert.ok([p.x, p.y].every(n => Number.isFinite(n) && n >= 0 && n <= 4096), id);
      }
    }
  }
});

test('an enemy by the middle of a route is measured against the segment in map metres', () => {
  const objects = [arrow(point(100, 200), point(1100, 200)),
    {type:'marker', team:'enemy', points:[point(600, 240)]}];
  const {tips} = Tactics.analyze({objects, meters});
  const nearby = tips.find(t => t.evidence.includes('敌方'));
  assert.match(nearby.evidence, /10 米/);
  assert.deepEqual({...nearby.point}, point(600, 200));
  assert.ok(tips.some(t => t.evidence.includes('500 米')));
});

test('king multi-point advice respects stage scope and faction', () => {
  const pois = KingMaps.pc[1].objectives.map(p => ({...p, category:'objective'}));
  const params = {mode:'king', stage:2, meters:[2000,2000], pois,
    objects:[arrow(point(800, 1200), pois[0])]};
  const both = t => t.evidence.includes('B1') && t.evidence.includes('B2');
  const attack = Tactics.analyze(params).tips.find(both);
  const defense = Tactics.analyze({...params, side:'defense'}).tips.find(both);
  assert.ok(attack && defense);
  assert.notEqual(attack.action, defense.action);
  assert.ok(!Tactics.analyze({...params, stage:0}).tips.some(both));
  assert.ok(Tactics.analyze({...params, mode:'occupy', stage:0}).tips.some(both));
});

test('empty or incomplete drawings get a starting prompt without inventing a target', () => {
  const {tips} = Tactics.analyze({mode:'king', objects:[{type:'arrow', points:[point(12, 20)]}]});
  assert.ok(tips[0].action);
  assert.match(tips[0].evidence, /没有标注/);
  assert.equal(tips[0].point, null);
});

test('multiline text is tied to its map position and does not mutate the plan', () => {
  const p = point(900, 440);
  const objects = [arrow(point(100, 400), point(900, 400)),
    {type:'text', text:'二队\n  集合', points:[p]}];
  const before = structuredClone(objects);
  const {tips} = Tactics.analyze({objects, meters, callouts:[{name:'隐藏地名', showName:false, ...p}]});
  const text = tips.find(t => t.evidence.includes('二队 集合'));
  assert.match(text.evidence, /10 米/);
  assert.deepEqual({...text.point}, p);
  assert.ok(!tips.some(t => t.evidence.includes('隐藏地名')));
  assert.deepEqual(objects, before);
});

test('the final PC table and the map keep the same corrected side and actual spot', () => {
  const table = window.BattleTables.prepare('mgjcq','attack',groups('mgjcq'));
  const row = table[1].rows.find(r => r.icon === 'q_lqqdxc');
  assert.equal(row.side, 'attack');
  assert.equal(row.points[0].side, row.side);
  const spot = window.BattleTables.placeSpawns([], [row])[0];
  assert.equal(spot.side, row.side);
  assert.equal(spot.x, row.point.x);
  const fault = window.BattleTables.prepare('dc', 'attack', groups('dc'));
  assert.ok(!fault[0].rows.some(r => r.icon === 'deploy_f45azdj'));
  assert.ok(fault[1].rows.some(r => r.icon === 'deploy_csv35'));
  assert.ok(fault[1].rows.filter(r => r.icon === 'deploy_f45azdj').every(r => r.cd === 100 && !r.points.length));
});

test('a second friendly arrow covers B2 while enemy and remote arrows do not', () => {
  const pois = KingMaps.pc[1].objectives.map(p => ({...p, category:'objective'}));
  const start = point(200, 400);
  const objects = [arrow(start, pois[0]), {...arrow(start, pois[1]), team:'enemy'}, arrow(start, point(3800,3900))];
  const analyze = stage => Tactics.analyze({mode:'king', stage, meters:[2048,2048], pois, objects});
  assert.match(analyze(0).nearestObjective, /B1/);
  const coverage = () => analyze(2).tips.find(t => t.kind === 'coverage');
  assert.match(coverage().evidence, /B1 1 条.*B2 0 条/);
  assert.deepEqual({...coverage().point}, point(pois[1].x, pois[1].y));
  objects.push(arrow(start, pois[1]));
  assert.match(coverage().evidence, /B1 1 条.*B2 1 条/);
  assert.match(coverage().action, /同步/);
});

test('a single C-area allocation remains searchable from both sub-objectives', () => {
  const group=window.BattleTables.prepare('qhz','occupy',groups('qhz','occupy'))[0];
  const shared=group.rows.filter(r=>r.appliesTo?.includes('C1')&&r.appliesTo.includes('C2'));
  assert.equal(shared.length,1);
  assert.equal(shared[0].count,2);
  assert.equal(shared[0].point,null);
});

test('PC comparison keeps different ticket values separate from the map defaults', () => {
  for (const [id, stages] of Object.entries(window.AttackReference)) {
    assert.equal(stages.length, groups(id).length);
    for (const r of stages.flat()) {
      assert.ok(r.icon && r.name && r.side);
      assert.ok(r.points.every(p => [p.x,p.y].every(n => n >= 0 && n <= 4096)));
    }
  }
  const orv = rows => rows.find(r => r.kind==='spawn' && /突击车/.test(r.name));
  assert.match(orv(groups('qhz')[0].rows).condition, /300票/);
  assert.match(orv(window.AttackReference.qhz[0]).condition, /330 票/);
  assert.ok(window.AttackReference.tjg[2].some(r => r.phase==='after'));
});
