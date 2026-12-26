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
function interiorCache(){
  const requests=[],ctx={Image:class{
    constructor(){requests.push(this)}
    load(w=2048,h=2048){this.naturalWidth=w;this.naturalHeight=h;this.onload()}
  }};
  ctx.window=ctx;
  vm.runInNewContext(fs.readFileSync(path.join(base,'field-scenes.js'),'utf8'),ctx);
  return {requests,retry:file=>ctx.FieldScenes.retryImage({file}),read:(file,refresh=()=>{})=>ctx.FieldScenes.image({file},refresh)};
}
test('Retrying a failed or stalled floor preserves healthy cached images and ignores late responses',async()=>{
  const {requests,read,retry}=interiorCache();
  const good=read('ok');good.img.load();assert.equal(retry('ok'),false);
  const failed=read('bad');failed.img.onerror();assert(retry('bad'));
  const pending=read('bad',()=>assert.fail('stale callback')),late=pending.img.onload;
  assert(retry('bad'));assert.equal(await pending.ready,'error');
  const restored=read('bad');late();assert.equal(restored.status,'loading');
  assert.match(restored.img.src,/\?retry=/);assert(!good.img.src.includes('?'));
  restored.img.load();assert.equal(await restored.ready,'ready');
  assert.equal(read('bad'),restored);assert.equal(read('ok'),good);
  assert.equal(requests.length,4);assert.equal(retry('missing'),false);
});

test('Interior cache favors recent floors and caps pixel cost and tiny entries independently',()=>{
  const {requests,read}=interiorCache();
  const list=[];
  for(let i=0;i<5;i++){
    const entry=read(i+'.webp');
    entry.img.load();list.push(entry);
    assert.equal(entry.status,'ready');
    assert.equal(entry.img.onload,null);
  }
  assert.equal(read('0.webp'),list[0]);
  read('new.webp').img.load();
  assert.equal(read('0.webp'),list[0]);
  assert.equal(read('new.webp').status,'ready');
  assert.equal(requests.length,6);
  assert.notEqual(read('1.webp'),list[1],'discard the least recent 16 MiB plan');
  const tiny=interiorCache();
  const first=tiny.read('initial');
  first.img.load(16,16);
  for(let n=1;n<=10;n++)tiny.read('tiny'+n).img.load(16,16);
  assert.notEqual(tiny.read('initial'),first);
  assert.equal(tiny.read('tiny10').status,'ready');
});

test('Interior cache handles a recent pair, an evicted export, and out-of-order completions',async()=>{
  const {requests,read}=interiorCache(),calls=[];
  const pending=read('old',()=>calls.push('stale'));
  for(let i=0;i<10;i++)read('floor'+i).img.load(256,256);
  pending.img.load();
  assert.equal(await pending.ready,'ready','explicit exports can finish after eviction');
  assert.deepEqual(calls,[]);
  const one=read('before',()=>calls.push('prior')),two=read('after');
  assert.equal(read('before',()=>calls.push('latest')),one);
  two.img.load(3200,3200);one.img.load(3200,3200);
  assert.deepEqual(calls,['latest']);
  assert.equal(read('after'),two);assert.equal(read('before'),one);
  assert.equal(requests.length,13);
  const failed=read('broken',()=>calls.push('error'));
  failed.img.onerror();assert.equal(await failed.ready,'error');
  assert.equal(failed.img.onerror,null);
  assert.equal(read('broken'),failed,'prevent a redraw loop for a missing file');
  assert.equal(calls.at(-1),'error');
});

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
