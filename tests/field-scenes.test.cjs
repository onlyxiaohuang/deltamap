const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const base=path.resolve(__dirname,'..');
const sandbox={};sandbox.window=sandbox;
for(const name of ['assets/data/scenes.js','squads.js','field-scenes.js']){
  vm.runInNewContext(fs.readFileSync(path.join(base,name),'utf8'),sandbox,{filename:name});
}
const {SceneData:{floors,events},FieldScenes:F}=sandbox;
test('All 17 interior overlays have local WebP files and valid world bounds',()=>{
  const all=Object.values(floors).flat();
  assert.equal(new Set(all.map(f=>f.file)).size,17);
  for(const f of all){
    const b=fs.readFileSync(path.join(base,'assets','interiors',f.file));
    assert.equal(b.toString('ascii',8,12),'WEBP');
    assert.ok(f.x>0&&f.y>0&&f.w>0&&f.h>0&&f.x+f.w<4096&&f.y+f.h<4096);
  }
});
test('Switching phase changes objectives, capture polygons and deployment data',()=>{
  for(const [id,phase,targets,bases] of [['pc','after','据点D2',1],['tjg','before','据点C1,据点C2',6],['tjg','after','据点C3',4],['jq','after','据点C2',4]]){
    const {items,boundaries}=events[id][phase];
    assert.equal(items.filter(p=>p.category==='objective').map(p=>p.name).join(),targets);
    assert.equal(items.filter(p=>p.category==='base').length,bases);
    assert.equal(boundaries.objectives.length,targets.split(',').length);
    for(const p of items)assert.ok(fs.existsSync(path.join(base,'assets','icons',p.icon+'.png')));
    for(const poly of boundaries.map.concat(boundaries.objectives)){
      assert.ok(poly.points.length>=3);
      assert.ok(poly.points.every(p=>p.x>=0&&p.x<=4096&&p.y>=0&&p.y<=4096));
    }
    assert.equal(F.phase(id,'occupy'),null);
    for(const mode of ['attack','king'])assert.equal(F.phase(id,mode).end,id==='pc'?5:4);
  }
  const zip=scene=>scene.items.filter(p=>p.icon==='q_hs').length;
  assert.equal(zip(events.tjg.after)-zip(events.tjg.before),10);
});
test('Legacy marks are shared, scoped marks and tasks stay within mode, floor, event and stage',()=>{
  const s={mode:'attack',floor:'manual-2',event:'after',stage:5};
  assert.equal(F.visible({},s),true);
  assert.equal(F.visible({},s,false),false);
  assert.equal(F.visible({scope:{mode:'attack',floor:s.floor}},s),true);
  assert.equal(F.visible({scope:s},s,false),true);
  for(const different of [{event:'before'},{floor:'manual-1'},{stage:4},{mode:'king'}]){
    assert.equal(F.visible({scope:s},{...s,...different}),false);
  }
  assert.equal(F.visible({scope:s},{...s,stage:0}),true);
});
test('Restore drops invalid scene options and incompatible pre-event overlays',()=>{
  const state={drawings:{pc:[],ljd:[]}};
  F.hydrate(state);
  assert.equal(Object.keys(state.squads).length,0);
  F.hydrate(state,{scenes:{'pc:attack':{floor:'invalid',event:'after'},'ljd:king':{floor:'flashpoint-c1',event:'after'}},squads:{pc:[{id:'one',point:{x:8,y:-3}},null]}});
  assert.equal(state.scenes['pc:attack'].floor,'');
  assert.equal(state.scenes['ljd:king'].floor,'');
  assert.equal(state.squads.pc.length,1);
  assert.equal(state.squads.pc[0].point,null);
});
