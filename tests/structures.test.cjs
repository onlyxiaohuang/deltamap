const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..'),w={};w.window=w;
for(const script of ['assets/data/scenes','assets/data/structures','assets/structures','field-scenes','squads','assets/data/king-maps']){
  vm.runInNewContext(fs.readFileSync(path.join(root,script+'.js'),'utf8'),w,{filename:script});
}
const {IndoorAtlas:{floors},SceneData,FieldScenes,Structures}=w;
const all=Object.values(floors).flat(),byId=id=>all.find(f=>f.id===id);
test('Offline geometry covers all five maps and is independent of the 17 floor images',()=>{
  assert.equal(Object.values(SceneData.floors).flat().filter(f=>f.file).length,17);
  assert.equal(all.length,34);
  const ids=new Set();
  for(const [map,count] of Object.entries({jzt:3,tjg:4,yz:9,hdz:6,dsc:12})){
    assert.equal(floors[map].length,count);
    for(const f of floors[map]){
      assert(!ids.has(f.id));ids.add(f.id);
      assert(!f.file&&Number.isFinite(f.level)&&f.note);
      assert(f.x>0&&f.y>0&&f.w>0&&f.h>0&&f.x+f.w<4096&&f.y+f.h<4096);
      assert(f.surface||f.lines);
      for(const p of [f.surface,f.lines,f.zone].filter(Boolean)){
        assert.match(p,/^M[MLHVZ0-9 ]+$/);
      }
      assert(w.KingMaps[map][f.stage-1],f.id);
      assert.equal(FieldScenes.image(f),undefined);
      const plan={drawings:{[map]:[]},scenes:{[map+':king']:{floor:f.id,event:f.only||''}}};
      FieldScenes.hydrate(plan);
      assert.equal(plan.scenes[map+':king'].floor,f.id);
    }
  }
});
test('Structure markers stay inside their associated floor and use map coordinates',()=>{
  const marked=Object.values(SceneData.floors).flat().filter(f=>f.marks);
  assert.equal(marked.length,38);
  let count=0;
  for(const f of marked){
    for(const [x,y,title] of f.marks){
      assert(x>=f.x&&x<=f.x+f.w&&y>=f.y&&y<=f.y+f.h&&title,f.id+' '+title);
      count++;
    }
    for(const [x,y,z] of f.elevations||[])assert(x>=f.x&&x<=f.x+f.w&&y>=f.y&&y<=f.y+f.h&&Number.isFinite(z));
  }
  assert.equal(count,198);
});
test('C3 samples are grouped by height, with no invented stairs on the top plane',()=>{
  assert.deepEqual(Array.from(floors.tjg,f=>Math.round(f.level)),[193,205,212,217]);
  assert.equal(floors.tjg.flatMap(f=>f.elevations).length,15);
  for(const f of floors.tjg){
    assert.equal(f.only,'after');
    assert.equal(FieldScenes.scene('tjg','king',{floor:f.id,event:'before'}).floor,'');
    assert.equal(f.marks.some(m=>m[2].includes('旗位')),f.id==='tjg-c3-212');
  }
  assert(!byId('tjg-c3-217').marks.some(m=>m[2].includes('梯')));
});
test('Event comparisons share extents and stay distinct when reloading a plan',()=>{
  for(const map of ['yz','dsc']){
    const f=Structures.paired(map,null,'before'),after=Structures.paired(map,f,'after');
    assert.equal(f.only,'before');assert.equal(after.only,'after');
    for(const field of ['x','y','w','h','level','stage'])assert.equal(f[field],after[field]);
    assert.notEqual(f.lines,after.lines);
    assert.equal(Structures.paired(map,after,'before'),f);
    assert.equal(FieldScenes.visible({scope:{floor:f.id,event:'before'}},{floor:after.id,event:'after'}),false);
  }
  for(const mode of ['attack','occupy'])assert.equal(FieldScenes.scene('yz',mode,{floor:'yz-d2'}).floor,'');
  assert.equal(FieldScenes.scene('yz','king',{floor:'yz-d2'}).floor,'yz-d2');
});
test('Current Colosseum D2 is north-west of the event pit, not a second flag below D1',()=>{
  assert(!byId('dsc-sub').marks.some(m=>m[2].includes('D2')));
  const [x,y]=byId('dsc-stands').marks.find(m=>m[2].includes('D2'));
  const point=w.KingMaps.dsc[3].objectives.find(o=>o.name.endsWith('D2'));
  assert.equal(x,point.x);assert.equal(y,point.y);
  assert(x<byId('dsc-sub').x);
});
