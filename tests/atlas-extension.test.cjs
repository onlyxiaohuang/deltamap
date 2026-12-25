const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),w={};
w.window=w;
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const scripts=['assets/data/scenes','assets/data/structures','assets/data/atlas-extension','assets/structures','field-scenes','squads'];
for(const s of scripts)vm.runInNewContext(read(s+'.js'),w,{filename:s});
const {SceneData:{floors},FieldScenes:F,Structures:S}=w;
const all=Object.values(floors).flat();
const get=id=>all.find(f=>f.id===id);
const counts={pc:8,ljd:9,gc:5,jq:9,qhz:10,df:7,dg:12,hdz:10,jzt:3,dc:8,yz:9,wmsyh:10,dsc:12,mgjcq:9,tjg:4};

test('Every map has navigable plans and desktop resources',()=>{
  const launcher=read(fs.existsSync(path.join(root,'launcher/Program.Pro.cs'))?'launcher/Program.Pro.cs':'launcher/Program.cs');
  const html=read('index.html');
  assert(html.indexOf('assets/data/atlas-extension.js')>html.indexOf('assets/data/structures.js'));
  assert(html.indexOf('assets/structures.js')>html.indexOf('assets/data/atlas-extension.js'));
  assert(launcher.includes('assets/data/atlas-extension.js'));
  assert.equal(Object.keys(floors).length,15);
  assert.equal(new Set(all.map(x=>x.id)).size,125);
  assert.equal(new Set(all.map(x=>x.file)).size,125);
  assert.equal(all.flatMap(f=>f.marks).length,546);
  for(const [map,n] of Object.entries(counts)){
    const group=floors[map];
    assert.equal(group.length,n,map);
    for(const f of group){
      assert(f.stage>0&&f.stage<=5&&f.note&&f.marks.length,f.id);
      assert(f.x>=0&&f.y>=0&&f.x+f.w<=4096&&f.y+f.h<=4096);
      assert(launcher.includes(f.file),f.id);
      const img=fs.readFileSync(path.join(root,'assets/interiors',f.file));
      assert.equal(img.toString('ascii',8,12),'WEBP');
      for(const [x,y,name] of f.marks)assert(name&&x>=f.x&&x<=f.x+f.w&&y>=f.y&&y<=f.y+f.h,f.id+' '+name);
      if(f.model)assert(f.surface||f.lines||f.outline,f.id);
      if(f.traced)assert(f.outline&&f.note.includes('投影')||f.outline&&f.note.includes('平面参照'));
      for(const mode of ['attack','king','occupy']){
        const k=map+':'+mode,scene={floor:f.id,event:f.only||''};
        const plan={drawings:{[map]:[]},scenes:{[k]:scene}};
        F.hydrate(plan);
        assert.equal(plan.scenes[k]?.floor,F.available(f,mode)?f.id:undefined,f.id+' '+mode);
      }
    }
  }
});

test('Keep competition landmarks, assault-only points and drawings separate',()=>{
  assert.equal(all.filter(f=>f.traced).length,10);
  for(const mode of ['king','occupy']){
    for(const id of ['mgjcq-b3','mgjcq-c2'])assert(!F.available(get(id),mode));
    assert(!S.inMode('攻防 B1',mode));
  }
  assert(S.inMode('胜者 B1','king'));
  assert(!S.inMode('胜者 B1','attack'));
  assert(S.inMode('地堡南岔口','attack'));
  const scope={mode:'king',floor:'qhz-b1',event:''};
  assert(!F.visible({scope},{...scope,floor:'qhz-b1-top'}));
  assert(!F.visible({scope},{...scope,mode:'attack'}));
});
test('Event pairs work across both legacy and new plan registries',()=>{
  for(const [map,before,after] of [['pc','pc-d','ascent-d2-interior'],['ljd','flashpoint-c1','ljd-c1-after'],['wmsyh','wmsyh-d1','wmsyh-d1-crater']]){
    const a=get(before),b=get(after);
    assert.equal(S.paired(map,a,'after'),b);
    assert.equal(S.paired(map,b,'before'),a);
    assert(!F.scene(map,'attack',{floor:b.id,event:'before'}).floor);
    assert.equal(F.eventFor(map,'king',a,''),'before');
    assert.equal(F.eventFor(map,'king',b,'before'),'after');
    assert(!S.paired(map,floors[map][0],'after'));
  }
  assert(!F.phase('wmsyh','king'));
  assert(!F.phase('ljd','attack'));
});
test('Selecting a different sector clears stale phases while the surviving C2 stays available',()=>{
  for(const mode of ['king','attack']){
    assert.equal(F.eventFor('pc',mode,get('pc-a'),'after'),'');
    assert.equal(F.eventFor('pc',mode,get('ascent-c-interior'),'before'),'');
    assert.equal(F.eventFor('jq',mode,get('jq-c2'),'after'),'after');
    assert.equal(F.eventFor('jq',mode,get('jq-c1'),'after'),'before');
    assert.equal(F.eventFor('jq',mode,get('jq-b2'),'before'),'');
  }
});
