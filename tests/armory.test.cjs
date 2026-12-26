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
test('Game code survives load, A/B copy, save and reload beyond the former limit',()=>{
  const {codeError,reviewId}=load(),gun=resolve('M14');
  for(const n of [220,221,385,2048,2049]){
    const value='Cd+/'.repeat(Math.ceil(n/4)).slice(0,n-2)+'==';
    const first=cleanBuild(gun,{code:value});
    const copy=cleanBuild(gun,packed(first));
    const saved=JSON.stringify(packed(copy));
    assert.equal(cleanBuild(gun,JSON.parse(saved)).code,value);
    assert.equal(!!codeError(value),n>2048);
  }
  const prefix='a'.repeat(220);
  const old={id:'a',build:packed(cleanBuild(gun,{code:prefix+'Y='}))};
  assert.notEqual(reviewId(old,packed(cleanBuild(gun,{code:prefix+'y='}))),old.id);
  assert.equal(reviewId(old,packed(cleanBuild(gun,{code:' '+prefix+'Y= '}))),old.id);
});

test('Game code rejects multi-line and oversized replacements without touching the prior draft',()=>{
  const {bindCode}=load(),log=[],writes=[],state={code:'keep'};
  const input={value:state.code,setRangeText(s,a,b,mode){
    assert.equal(mode,'end');this.value=this.value.slice(0,a)+s+this.value.slice(b);
  }};
  bindCode(input,()=>state,()=>writes.push(state.code),s=>log.push(s));
  function paste(raw,a=0,b=input.value.length){
    let prevented=false;
    input.selectionStart=a;input.selectionEnd=b;
    input.onpaste({clipboardData:{getData:type=>type==='text/plain'?raw:''},preventDefault(){prevented=true}});
    if(!prevented){input.setRangeText(raw,a,b,'end');input.oninput()}
  }
  paste('x'.repeat(2049));paste('one\ntwo');paste('  ');
  assert.equal(state.code,'keep');assert.equal(input.value,'keep');
  assert.equal(writes.length,0);assert.equal(log.length,3);
  paste(' \tAb+/==\r\n');assert.equal(input.value,'Ab+/==');
  paste('X'.repeat(2043),2,3);
  assert.equal(input.value.length,2048);assert.equal(writes.length,2);
  paste('0',3,3);assert.equal(writes.length,2);
  assert.equal(state.code,input.value);
  input.value='x'.repeat(2050);input.oninput();
  assert.equal(input.value,writes.at(-1));assert.equal(writes.length,2);
  let cancelled=false;
  input.ondrop({dataTransfer:{getData:()=> 'a\nb'},preventDefault(){cancelled=true}});
  assert(cancelled);assert.equal(state.code,writes.at(-1));
  cancelled=false;
  input.ondrop({dataTransfer:{getData:()=> '  '},preventDefault(){cancelled=true}});
  assert(cancelled);assert.equal(state.code,writes.at(-1));
  input.ondrop({dataTransfer:{getData:()=> 'Ab+/==\r\n'},preventDefault(){assert.fail('trailing newline')}});
  input.value='Ab+/==';input.oninput();
  assert.equal(state.code,'Ab+/==');
});

test('Game code survives the real save path; cancelling and quota failure preserve review state',()=>{
  const db=new Map(),events=[],notices=[],draftWrites=[];
  let ok=true,quota=false;
  const noop=()=>{};
  class Node{
    constructor(){this.value='';this.children=[];this.style={};this.classList={add:noop,toggle:noop,remove:noop}}
    get childNodes(){return this.children}
    get firstChild(){return this.children[0]}
    replaceChildren(...nodes){this.children=nodes}
    append(...nodes){this.children.push(...nodes)}
    add(node){this.append(node)}
    setAttribute(){}
    reset(){}
    scrollIntoView(){}
    click(){this.onclick()}
    getContext(){return new Proxy({},{get:()=>noop})}
  }
  function mount(){
    const ids=new Map();
    const q=id=>{
      if(!ids.has(id))ids.set(id,new Node());
      return ids.get(id);
    };
    const root=new Node(),handlers={},timers=new Map();
    let counter=0;
    const listen=(name,f)=>{handlers[name]=f};
    root.querySelector=selector=>q(selector.slice(4));
    const env={
      document:{createElement:()=>new Node(),addEventListener:listen},Option:class extends Node{},confirm:()=>ok,
      addEventListener:listen,
      setTimeout(f){timers.set(++counter,f);return counter},
      clearTimeout(id){timers.delete(id)},
      Event:class{constructor(type){this.type=type}},dispatchEvent:e=>events.push(e.type),
      ResizeObserver:class{observe(){}disconnect(){}},localStorage:{
        getItem:k=>db.get(k)||null,
        setItem(k,v){
          if(quota&&k==='deltamap-armory-v1')throw Error('quota');
          if(k==='deltamap-armory-draft-v1')draftWrites.push(JSON.parse(v));
          db.set(k,v)
        }
      }
    };
    env.window=env;vm.createContext(env);
    for(const name of ['assets/data/armory-data.js','armory.js']){
      vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name),'utf8'),env,{filename:name});
    }
    env.Armory.mount(root,{toast:s=>notices.push(s)});
    assert(!root.innerHTML.includes('id="ar-code" maxlength="220"'));
    return {q,app:env.Armory,document:env.document,timers,handlers};
  }
  const code='AbC+/'.repeat(76)+'==',other=code.slice(0,-3)+'x==';
  let ui=mount();
  function edit(id,value){const field=ui.q(id);field.value=value;field.oninput({target:field})}
  const stamp=()=>ui.app.getPlans(true)[0].reviewId;
  const save=()=>{ui.q('plan-name').value='A 组';ui.q('save').click()};
  const stored=()=>JSON.parse(db.get('deltamap-armory-v1'))[0].build.code;
  for(let i=1;i<=60;i++)edit('distance',String(i));
  assert.equal(draftWrites.length,0);assert.equal(ui.timers.size,1);
  ui.q('distance').onchange();
  assert.equal(draftWrites.length,1);assert.equal(draftWrites.at(-1).distance,60);
  assert.equal(ui.timers.size,0);
  for(let i=1;i<=25;i++)edit('note','a'.repeat(i));
  assert.equal(ui.timers.size,1);
  ui.timers.values().next().value();
  assert.equal(draftWrites.length,2);assert.equal(ui.timers.size,0);
  const lastDraft=()=>{const d=draftWrites.at(-1);return d.plans[d.gun][d.target]};
  assert.equal(lastDraft().note,'a'.repeat(25));
  edit('note','离开');ui.document.hidden=true;ui.handlers.visibilitychange();
  assert.equal(lastDraft().note,'离开');assert.equal(draftWrites.length,3);
  ui.handlers.pagehide();assert.equal(draftWrites.length,3);
  ui.document.hidden=false;edit('note','重试');ui.handlers.pagehide();
  assert.equal(lastDraft().note,'重试');assert.equal(draftWrites.length,4);
  edit('note','返回地图');ui.app.flushDraft();ui.app.flushDraft();
  assert.equal(draftWrites.length,5);assert.equal(lastDraft().note,'返回地图');
  for(const n of [219,220,221]){
    edit('code','a'.repeat(n));assert.equal(ui.q('code-hint').hidden,n!==220);
  }
  edit('code',code);save();const initial=stamp();
  assert.equal(lastDraft().code,code);assert.equal(ui.timers.size,0);
  ui.q('copy').click();assert.equal(ui.q('code').value,code);
  ui=mount();assert.equal(ui.q('code').value,code);
  edit('note','新备注');save();assert.equal(stamp(),initial);
  edit('code',other);ok=false;save();
  assert.equal(stamp(),initial);assert.equal(stored(),code);
  ok=true;quota=true;save();
  assert.equal(stamp(),initial);assert.equal(stored(),code);
  assert.match(notices.at(-1),/未保存/);
  quota=false;save();
  const changed=stamp();assert.notEqual(changed,initial);assert.equal(stored(),other);
  assert.deepEqual(events,['dm-plans','dm-plans','dm-plans']);
  ui=mount();assert.equal(stamp(),changed);
  ui.q('a').click();assert.equal(ui.q('code').value,code);
  const buttons=node=>[node,...(node.children||[]).flatMap(buttons)];
  buttons(ui.q('plans')).find(btn=>btn.textContent==='载入 A').click();
  assert.equal(ui.q('code').value,other);
});

test('Patch plan identity changes on edits to parts, custom stats or share code only',()=>{
  const api=load(),gun=resolve('M4A1').id;
  const a={slot:'前握把',name:'样本',custom:true,delta:[2,0,0,0]};
  const stamp=(prior,build)=>api.reviewId(prior,build);
  const prior={id:'a',gun,name:'第一组',build:{parts:['轻语战术消音器',a],note:'备注',code:'保密码'}};
  assert.equal(stamp(prior,{...prior.build,note:'别的备注',parts:[a,'轻语战术消音器']}),prior.id);
  const changed=stamp(prior,{...prior.build,parts:['轻语战术消音器',{...a,delta:[1,0,0,0]}]});
  assert.notEqual(changed,prior.id);
  const current={...prior,reviewId:changed};
  assert.equal(stamp(current,{...prior.build}),changed);
  assert.notEqual(stamp(current,{...prior.build,code:'新分享码'}),changed);
  assert.notEqual(stamp(current,{...prior.build,parts:[]}),changed);
  const arm=load({'deltamap-armory-v1':JSON.stringify([prior,{...current,id:'b',name:'第二组'}])}).Armory;
  assert.deepEqual(json(arm.getPlans(true).map(p=>p.reviewId)),['a',changed]);
  assert.doesNotMatch(JSON.stringify(arm.getPlans(true)),/保密码|备注|delta/);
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
