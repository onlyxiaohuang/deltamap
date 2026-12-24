const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');

function load(state = {}) {
  const ctx = vm.createContext({window:{}, module:{exports:{}},localStorage:{
    getItem(key){return state[key] || null}
  }});
  for(const filename of ['assets/data/armory-data.js','armory.js']){
    vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..',filename),'utf8'),ctx,{filename});
  }
  return {...ctx.window,...ctx.module.exports};
}
const {ArmoryData:data,calculate,cleanBuild,customPart,packed,resolve,setPart}=load();
const part=name=>data.parts.find(p=>p.name===name);
const view=(model,parts=[],d=0)=>calculate(resolve(model),cleanBuild(resolve(model),{parts}),d);
const json=v=>JSON.parse(JSON.stringify(v));

test('S12 全面战场内置数据完整，适配列表无重项、无悬空型号',()=>{
  assert.equal(data.season,'S12');
  assert.equal(data.weapons.length,68);
  assert.equal(new Set(data.weapons.map(w=>w.id)).size,68);
  assert.equal(data.parts.length,134);
  assert.equal(new Set(data.parts.map(p=>p.name)).size,134);
  assert.equal(data.parts.reduce((n,p)=>n+p.fit.length,0),1330);
  for(const w of data.weapons){
    assert.equal(resolve(w.name),w);
    assert.ok(data.parts.some(p=>p.fit.includes(w.id)));
    assert.ok([w.damage,w.rpm,w.speed,w.mag].every(n=>Number.isFinite(n)&&n>0));
    assert.equal(w.bands[0][0],0);
    assert.equal(w.range,w.bands[1][0]);
    for(const [i,[d,m]] of w.bands.entries()){
      if(i)assert.ok(d>=w.bands[i-1][0]);
      assert.ok(Number.isFinite(m)&&m>0);
    }
  }
  for(const p of data.parts){
    assert.ok(p.fit.length>0);
    assert.equal(p.fit.length,new Set(p.fit).size);
    assert.ok(p.delta.length===4&&p.delta.every(Number.isFinite));
    for(const id of p.fit){
      const w=data.weapons.find(w=>w.id===id);
      assert.ok(w);
      const build=cleanBuild(w,{parts:[p.name]});
      assert.equal(build.parts[0],p);
      const stats=calculate(w,build,30);
      assert.ok(stats.damage>0&&stats.mag>0&&stats.rpm>0&&stats.at>0);
      assert.ok(stats.speed>0||p.unknownSpeed);
    }
  }
});
test('型号别名、原厂面板与分段边界',()=>{
  assert.equal(resolve('AS Val').name,'AS-Val');
  assert.equal(resolve('M4A1突击步枪').id,'18010000001');
  const {damage,rpm,speed,range,mag}=view('M4A1');
  assert.deepEqual([damage,rpm,speed,range,mag],[20,800,550,25,30]);
  assert.deepEqual([26,27,40,60,80].map(d=>view('M14',[],d).multiplier),[100,85,75,60,50]);
  assert.equal(view('R93').multiplier,80);
});
test('同项加法、枪口互斥与弹容替换，跨型号过滤',()=>{
  const parts=['AR加百列长枪管组合','轻语战术消音器'];
  const stats=view('M4A1',parts,30);
  assert.equal(stats.speed,682);
  assert.equal(stats.range,31);
  assert.equal(stats.at,20);
  assert.equal(view('M4A1',parts,31).at,17);
  assert.deepEqual(json(stats.delta),[13,-16,10,-16]);
  assert.equal(view('SVCH',['SVCH扩容弹匣']).mag,25);
  assert.equal(view('M4A1',['SVCH扩容弹匣']).mag,30);
  const build=cleanBuild(resolve('M4A1'),{parts});
  setPart(build,part('AR特勤一体消音组合'));
  assert.deepEqual(json(packed(build).parts),['AR特勤一体消音组合']);
  setPart(build,part('轻语战术消音器'));
  assert.deepEqual(json(packed(build).parts),['轻语战术消音器']);
});
test('特殊枪管覆盖分段，无法确认的初速保留未知',()=>{
  const s=view('AS-Val',['AS Val刺客高级枪管'],30);
  assert.deepEqual([s.damage,s.speed,s.range,s.multiplier],[26,450,30,85]);
  assert.equal(view('P90',['P90长弓精钢枪管']).speed,550);
  assert.equal(view('MCX-LT',['MCX LT猎手枪管']).speed,null);
});
test('自填槽位校验、数值边界、草稿序列化和独立复制',()=>{
  const p=customPart({name:'补录',slot:'弹匣',capacity:43,delta:[999,-133,-1.5,null]});
  assert.deepEqual(json(p.delta),[100,-100,-1.5,0]);
  assert.equal(customPart({name:'未识别',slot:'x'}),null);
  assert.equal(view('M4A1',[p]).mag,43);
  const w=resolve('M4A1'),a=cleanBuild(w,{parts:[p,'轻语战术消音器'],note:'精校',code:'ABC'});
  const b=cleanBuild(w,packed(a));
  b.parts[0].delta[0]=0;b.note='B';
  assert.equal(a.parts[0].delta[0],100);
  assert.equal(a.note,'精校');assert.equal(b.code,'ABC');
});
test('方案接口可在挂载前使用，损坏存档不会阻塞加载',()=>{
  const key='deltamap-armory-v1';
  const rows=[null,{gun:'missing'},{gun:resolve('M4A1').id,id:'id',name:'草稿 1',build:{parts:['轻语战术消音器','无此配件']}}];
  const app=load({[key]:JSON.stringify(rows)}).Armory;
  assert.deepEqual(json(app.getPlans()),[{weapon:'M4A1',name:'草稿 1',parts:['轻语战术消音器']}]);
  assert.equal(app.openWeapon('M4A1'),true);
  assert.equal(app.openWeapon('未收录'),false);
  assert.deepEqual(json(load({[key]:'!'}).Armory.getPlans()),[]);
});
