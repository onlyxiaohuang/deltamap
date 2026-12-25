'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');

const maps = ['jzt','tjg','yz','hdz','dsc'];
const w = {};
w.window = w;
const read = file => fs.readFileSync(path.join(__dirname,'..',file+'.js'),'utf8');
for (const file of ['vehicle-data','battle-tables','assets/data/king-maps','assets/data/attack-reference',
  ...maps.map(id=>'assets/data/map_'+id)]) {
  vm.runInNewContext(read(file),w,{filename:file});
}
// The reference coordinates use horizontal x and z in metres. Convert to the
// same centimetre inputs that the app receives for Tencent's flat layers.
function project(p,info) {
  assert.equal(info.rotate,false);
  return {x:2048+2048*(Number(p.x)-info.centerX)/info.width,
    y:2048+2048*(Number(p.y)+info.centerY)/info.height};
}
function verifyPoint(id,r,x,z) {
  const p=project({x:x*100,y:z*100},w[id].info);
  assert.ok(Math.abs(r.point.x-p.x)<0.51 && Math.abs(r.point.y-p.y)<0.51,id+' '+r.name);
}
function prepared(id,mode='king') {
  const data=mode==='king'?w.KingMaps[id]:
    w.VehicleData.parse(w[id+'_pc'+(mode==='occupy'?'_s':'')],w[id].info,mode,project);
  return w.BattleTables.prepare(id,mode,data).map(g=>g.rows);
}
const only=(rows,filter)=>{
  const result=rows.filter(filter);
  assert.equal(result.length,1);
  return result[0];
};

test('every reviewed comparison fits its own map, mode and playable canvas',()=>{
  for(const id of maps) {
    const king=prepared(id),attack=w.AttackReference[id],occupy=w.OccupyReference[id];
    assert.equal(attack.length,prepared(id,'attack').length,id);
    assert.equal(occupy.length,prepared(id,'occupy').length,id);
    for(const rows of [...king,...attack,...occupy]) {
      for(const r of rows) {
        assert.ok(r.name && r.icon && r.source && r.condition,id+' '+r.icon);
        assert.ok(Array.isArray(r.points));
        for(const p of r.points) assert.ok([p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=4096));
        assert.equal(new Set(r.points.map(p=>p.x+','+p.y)).size,r.points.length);
        if(r.template)assert.ok(r.cd>0 && Number.isFinite(r.cd));
        if(r.uncertain)assert.equal(r.cd,null);
      }
    }
    assert.ok(occupy[0].some(r=>r.side==='attack') && occupy[0].some(r=>r.side==='defense'));
    assert.ok(occupy[0].every(r=>r.tickets==null && r.count==null && !r.phase));
  }
});

test('Pyramid D1/D2 share the two opposing refresh entries, with separate thresholds by mode',()=>{
  const rows=prepared('jzt')[3];
  const a=only(rows,r=>r.side==='attack'),d=only(rows,r=>r.side==='defense');
  assert.equal(a.tickets,100);
  assert.equal(a.cd,80);
  verifyPoint('jzt',d,1516.22,-794.95);
  assert.equal(d.tickets,undefined);
  assert.match(d.condition,/待核/);
  assert.equal(d.cd,60);
  assert.equal(only(w.AttackReference.jzt[3],r=>r.side==='attack').tickets,190);
  const official=only(prepared('jzt','attack')[3],r=>r.icon==='q_orvtjc');
  assert.equal(official.side,'attack');
  assert.ok(Math.hypot(official.point.x-a.point.x,official.point.y-a.point.y)<1);
  assert.match(official.condition,/190/);
  const layer=w.BattleTables.kingStages(w.KingMaps.jzt,w.BattleTables.prepare('jzt','king',w.KingMaps.jzt),()=>null);
  assert.equal(layer[3].items.filter(p=>p.category==='vehicle'&&p.icon==='deploy_orvtjc').length,2);
});

test('Skyport C3 links only post-event bases. Osprey is an assault event, never a cooldown',()=>{
  const king=prepared('tjg'),att=w.AttackReference.tjg[2];
  const after=att.filter(r=>r.phase==='after'&&r.kind==='deploy');
  assert.equal(after.length,2);
  assert.equal(king[3].length,2);
  for(const r of [...after,...king[3]]) {
    const expected=r.side==='attack'?[1993,1522]:[1539,1197];
    assert.deepEqual([r.point.x,r.point.y],expected);
    assert.equal(r.cd,null);
    assert.equal(r.limit,undefined);
  }
  const event=only(att,r=>r.kind==='event');
  assert.equal(event.phase,'after');
  assert.equal(event.cd,null);
  assert.match(event.condition,/剩 2 分钟/);
  assert.match(event.note,/1500/);
  assert.equal(king.flat().some(r=>r.kind==='event'),false);
  assert.equal(prepared('tjg','attack').flat().filter(r=>r.kind==='event').length,1);
  assert.match(only(king[1],r=>r.kind==='spawn').condition,/阈值待核/);
});

test('Aftershock shared identifiers are alternatives. Colosseum uses separate mode triggers',()=>{
  const shock=prepared('yz');
  assert.equal(shock[2].length,2);
  for(const r of shock[2]){
    assert.equal(r.points.length,2);
    assert.ok(r.count!==2);
  }
  assert.ok(shock.slice(3).every(rows=>!rows.length));
  const arena=prepared('dsc');
  assert.equal(only(arena[0],r=>r.kind==='spawn').tickets,160);
  assert.equal(only(arena[1],r=>r.kind==='spawn').tickets,145);
  assert.equal(arena[2].length,0);
  for(const rows of w.AttackReference.dsc.slice(0,2))assert.equal(only(rows,r=>r.kind==='spawn').tickets,250);
  assert.equal(only(prepared('dsc','attack')[0],r=>r.icon==='deploy_sxzjc').cd,90);
});

test('Storm Eye D and E share spawners, preserving both jet ski locations and distinct CD templates',()=>{
  const king=prepared('hdz'),ref=w.AttackReference.hdz;
  for(const list of [king,ref]){
    const boats=only(list[3],r=>r.side==='defense'&&r.icon==='deploy_mtt');
    assert.equal(boats.count,2);
    assert.equal(boats.points.length,2);
    assert.equal(only(list[3],r=>r.side==='defense'&&r.icon==='deploy_ucb9597').count,1);
    assert.equal(only(list[4],r=>r.side==='attack'&&r.icon==='deploy_sxzjc').count,1);
    verifyPoint('hdz',only(list[0],r=>r.icon==='deploy_aakfc'),919.85,-1151.38);
    verifyPoint('hdz',only(list[1],r=>r.icon==='deploy_orvtjc'),617.61,-1117.47);
  }
  assert.deepEqual(Array.from(king[0].filter(r=>r.kind==='spawn'),r=>r.tickets),[180,160,140]);
  assert.equal(only(king[3],r=>r.kind==='spawn').cd,75);
  assert.equal(only(ref[3],r=>r.kind==='spawn').cd,90);
  for(const index of [0,1,4]){
    const rows=prepared('hdz','attack')[index];
    assert.equal(only(rows,r=>r.icon==='q_lqqdxc').side,'attack');
    assert.ok(!rows.some(r=>r.kind==='spawn'&&r.icon==='q_cfz'));
  }
});
