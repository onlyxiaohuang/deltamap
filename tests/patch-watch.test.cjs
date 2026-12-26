'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sandbox = vm.createContext({window:{},URL});
for(const file of ['assets/data/armory-data.js','assets/data/patches.js','patch-watch.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),sandbox,{filename:file});
}
const {PatchWatch:tracker,PatchNotes:notes} = sandbox.window;

test('scope boundaries keep unrelated balance notes out of the PC list',()=>{
  const raw = [
    '● unscoped','○ M4A1 调整',
    '【全模式】','● SVCH 射手步枪：','○ SVCH扩容弹匣：容量 20 → 25',
    '【烽火地带】','● PSG-1','○ 精确扳机调整',
    '〖全面战场〗','● M14 射手步枪','○ 27 米伤害倍率调整',
    '黑潮爆破：','● MK4 冲锋枪：','○ 枪管伤害调整',
    '【天际港-攻防】','● 触发事件后 C3 据守时间调整为 5 分钟',
    '【胜者为王】','● 堑壕战上架频率提升',
    '【未知分区】','● 不适用的调整'
  ].join('\r\n');
  const data=tracker.parseAnnouncement(raw);
  assert.equal(data.length,4);
  assert.deepEqual(Array.from(data,r=>r.mode),['all','mp','attack','king']);
  assert.equal(data[0].weapon,'SVCH');
  assert.equal(data[0].part,'SVCH扩容弹匣');
  assert.equal(data[1].weapon,'M14');
  assert.equal(data[2].title,'天际港');
});

test('Single-mode fix bullets stand alone, including the December AP-20 repair',()=>{
  const text=[
    '【全面战场】','● M14 射手步枪：','问题修复与优化',
    '● 处理了不相关的活动', '● 修复了全面战场 12Gauge 独头 AP-20 弹药无效的问题',
    '● 修复了匹配超时的问题','● 修复了全面战场移动端准星的问题',
    '● 修复了烽火地带弹药的问题','● 修复了占领模式中地图标记不显示的问题',
    '● 修复了全面战场及胜者为王据点的问题','【未知分区】',
    '● 修复了全面战场载具的问题','〖天际港-攻防〗','● 修复了 C3 滑索提前显示的问题',
    '● 大事件后巡线鱼鹰出现时间调整为剩余 2 分钟','〖胜者为王〗','● 堑壕战轮换频率提高'
  ].join('\n');
  const rows=tracker.parseAnnouncement(text);
  assert.deepEqual(Array.from(rows,r=>[r.mode,r.type]),[
    ['mp','弹药'],['occupy','地图'],['attack','地图'],['attack','载具'],['king','模式']
  ]);
  assert.match(rows[0].title,/AP-20/);
  assert.equal(rows[0].weapon,'');
  assert.equal(rows[2].title,'天际港');
  assert.equal(tracker.parseAnnouncement('【问题修复与优化】\n● 修复了胜者为王据点显示问题')[0].mode,'king');
});
test('Curated December fixes retain sources and keep event changes out of King vehicle data',()=>{
  const ammo=notes.find(r=>r.title.includes('AP-20'));
  assert.equal(ammo.date,'2026-12-17');
  assert.equal(ammo.mode,'mp');assert.equal(ammo.type,'弹药');
  assert.match(ammo.source,/2507950\/view\/670637001287925920/);
  assert.equal(tracker.affected(ammo,[{weapon:'M14'}]).length,0);
  const zip=notes.find(r=>r.title.includes('滑索'));
  assert.equal(zip.mode,'attack');assert.equal(zip.date,'2026-12-10');
  assert.match(zip.source,/2507950\/view\/672888073616360133/);
  assert(!notes.some(r=>r.mode==='king'&&/滑索|巡线鱼鹰/.test(r.title)));
  assert.equal(new Set(notes.map(tracker.key)).size,notes.length);
});
test('saved plans match the declared weapon and part, without prefix collisions',()=>{
  const changes=tracker.parseAnnouncement('【全面战场】\n● M700 狙击步枪：\n○ 改动\n● M14 射手步枪：\n○ 改动');
  assert.equal(changes[0].weapon,'M700');
  assert.equal(tracker.affected(changes[0],[{weapon:'M7'}]).length,0);
  assert.equal(tracker.affected(changes[1],[{weapon:'M-14 射手步枪'},{weapon:'Mini-14'}]).length,1);
  const mag=notes.find(r=>r.weapon==='SVCH');
  const plans=[{weapon:'SVCH',parts:[]},{weapon:'M14',parts:['扩容弹匣']},{weapon:'SVCH',parts:['SVCH扩容弹匣']}];
  assert.deepEqual(tracker.affected(mag,plans),plans.slice(2));
  assert.equal(tracker.affected(notes.find(r=>r.type==='地图'),plans).length,0);
});

const patchStore='deltamap-patches-v1';
function sampleReviews(){
  const entries=tracker.merge([],notes),r=entries.find(row=>row.weapon==='M14'&&row.mode==='mp');
  assert(r);
  const plans=['a','b'].map(reviewId=>({reviewId,name:reviewId.toUpperCase(),weapon:'M14',parts:[]}));
  return {r,plans,state:{entries,done:new Set(),reviews:new Map()}};
}

test('Patch plans are independent, tolerate old backups and reopen only changed configurations',()=>{
  const {r,plans,state}=sampleReviews(),k=tracker.key(r);
  const progress=(s,items=plans)=>tracker.progress(s,r,items);
  state.done.add(k);
  const restored=tracker.restore({format:patchStore,entries:[],done:[k]},state);
  assert(restored.done.has(k));
  assert(progress(restored,[]).done);
  assert.equal(progress(restored).pending.length,2);
  assert(!progress(restored).done);
  const a=tracker.reviewed(restored,r,plans,[plans[0]],true);
  assert.deepEqual(Array.from(progress(a).pending,p=>p.name),['B']);
  assert(!progress(a).done);
  const b=tracker.reviewed(a,r,plans,[plans[1]],true);
  assert(progress(b).done);assert(b.done.has(k));
  const update=[plans[0],{...plans[1],reviewId:'new-b'}];
  assert.deepEqual(Array.from(progress(b,update).pending,p=>p.name),['B']);
  assert.equal(progress(b,[...plans,{...plans[0],reviewId:'c'}]).pending.length,1);
  const undo=tracker.reviewed(b,r,plans,[plans[0]],false);
  assert.deepEqual(Array.from(progress(undo).pending,p=>p.name),['A']);
  assert.equal(progress(b).pending.length,0);
  assert.equal(progress(tracker.reviewed(b,r,plans,plans,false)).pending.length,2);
  assert(progress(tracker.reviewed(restored,r,plans,plans,true)).done);
});

test('Patch plans round-trip per-entry progress without leaking loadout data or overriding other rows',()=>{
  const {r,plans,state}=sampleReviews(),k=tracker.key(r);
  plans[0].name='秘密配装';plans[0].code='隐私码';
  const a=tracker.reviewed(state,r,plans,[plans[0]],true);
  const raw=tracker.bundle(a);
  assert.doesNotMatch(raw,/秘密配装|隐私码/);
  const packed=JSON.parse(raw);
  const blank={entries:[],done:new Set()};
  const restored=tracker.restore(packed,blank);
  assert.deepEqual(Array.from(tracker.progress(restored,r,plans).pending,p=>p.name),['B']);
  const b=tracker.reviewed(state,r,plans,[plans[1]],true);
  const merged=tracker.restore(packed,b);
  assert(tracker.progress(merged,r,plans).done);
  const other={...r,date:'2025-01-01'};
  assert.equal(tracker.progress(merged,other,plans).pending.length,2);
  assert.throws(()=>tracker.restore({...packed,reviews:{bad:true}},state));
  assert.throws(()=>tracker.restore({...packed,reviews:[[999999,['a']]]},state));
  assert.throws(()=>tracker.restore({...packed,reviews:[[0,[42]]]},state));
  assert.equal(state.reviews.size,0);
  assert.equal(restored.reviews.get(k).size,1);
});

test('Patch plans use real armory saves and distinguish the magazine from the weapon',()=>{
  const w=sandbox.window.ArmoryData.weapons.find(p=>p.name==='SVCH');
  const gear='SVCH扩容弹匣',rows=[
    {id:'1',name:'原厂',gun:w.id,build:{parts:[]}},
    {id:'2',name:'中场',gun:w.id,build:{parts:[gear]}},
    {id:'3',name:'开局',gun:w.id,build:{parts:[gear,'SVCH长枪管']}}
  ];
  const ctx={window:{ArmoryData:sandbox.window.ArmoryData},localStorage:{
    getItem:k=>k==='deltamap-armory-v1'?JSON.stringify(rows):null
  }};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','armory.js'),'utf8'),ctx);
  const plans=ctx.window.Armory.getPlans(true);
  const {state}=sampleReviews(),entry=state.entries.find(x=>x.weapon==='SVCH'&&x.type==='配件');
  const next=tracker.reviewed(state,entry,plans,[plans[1]],true);
  assert.deepEqual(Array.from(tracker.progress(next,entry,plans).pending,p=>p.name),['开局']);
  assert.deepEqual(Array.from(tracker.progress(next,entry,plans).hits,p=>p.name),['中场','开局']);
  const other={...entry,weapon:'',part:gear};
  assert.equal(tracker.progress(next,other,plans).pending.length,2);
});

test('Patch panel counts only pending builds, keeps legacy ticks and does no work while hidden',()=>{
  const data=new Map(),handlers={};
  class Node{
    constructor(tag){this.tag=tag;this.value='';this.className='';this.children=[];this.attrs={};this.classList={toggle(){}}}
    setAttribute(k,v){this.attrs[k]=v}
    querySelector(){return null}
    replaceChildren(...items){this.children=items}
    append(...items){this.children.push(...items)}
    add(item){this.append(item)}
    click(){this.onclick()}
  }
  const {r,plans}=sampleReviews(),k=tracker.key(r);
  const general={...r,weapon:'',title:'常规提醒',type:'地图'};
  data.set(patchStore,JSON.stringify({format:patchStore,entries:[r,general],done:[k]}));
  let renders=0;
  const app=()=>{
    const root=new Node('div'),ctx={URL,window:{PatchNotes:[r,general],addEventListener:(name,fn)=>handlers[name]=fn},
      document:{createElement:t=>new Node(t)},location:{protocol:'file:'},Option:class extends Node{},
      localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','patch-watch.js'),'utf8'),ctx);
    ctx.window.PatchWatch.mount(root,{plans(){renders++;return plans}});
    const flatten=n=>[n,...n.children.flatMap(flatten)];
    const byClass=c=>flatten(root).filter(n=>n.className.split(' ').includes(c));
    const filter=flatten(root).find(n=>n.attrs['aria-label']==='筛选状态');
    const query=flatten(root).find(n=>n.type==='search');
    const show=value=>{filter.value=value;filter.onchange()};
    const stat=()=>byClass('pw-stat')[2].children[1].textContent;
    return {root,show,query,stat,buttons:()=>byClass('pw-plan'),find:byClass};
  };
  let p=app();
  assert.equal(p.stat(),2);assert.equal(p.buttons().length,2);
  assert.match(p.find('pw-hit')[0].textContent,/0 \/ 2/);
  const stale=p.buttons()[1];
  p.buttons()[0].click();stale.click();
  assert.equal(p.stat(),1);assert.equal(p.buttons()[0].attrs['aria-pressed'],'true');
  assert.equal(p.buttons()[1].attrs['aria-pressed'],'false');
  p=app();assert.equal(p.stat(),1);
  p.show('plans');assert.equal(p.find('pw-card').length,1);
  plans[0].name='短程演练';plans[1].name='第二套';
  p.query.value='短程演练';p.query.oninput();assert.equal(p.find('pw-card').length,0);
  p.query.value='第二套';p.query.oninput();assert.equal(p.find('pw-card').length,1);
  p.query.value='';p.query.oninput();
  assert.match(p.find('pw-hit')[0].textContent,/1 \/ 2/);
  p.buttons()[1].click();assert.equal(p.stat(),0);assert.equal(p.find('pw-card').length,0);
  p.show('done');assert.equal(p.buttons().length,2);
  p.root.hidden=true;const count=renders;
  plans[0]={...plans[0],reviewId:'revised'};
  handlers['dm-plans']();assert.equal(renders,count);
  p.root.hidden=false;handlers['dm-plans']();
  assert.equal(p.buttons().length,0);assert.equal(p.stat(),1);
  p.show('plans');assert.equal(p.buttons()[1].attrs['aria-pressed'],'true');
  p.buttons()[0].click();p.show('done');p.buttons()[1].click();
  assert.equal(p.stat(),1);p.show('');
  assert.equal(p.find('pw-review').length,1);
  p.find('pw-review')[0].click();p.show('done');
  assert.equal(p.find('pw-card').length,1);assert.equal(p.find('pw-checked').length,1);
});

test('backup retains reviewed rows, rejects invalid dates and untrusted links',()=>{
  const entries=tracker.merge([],notes);
  const done=tracker.key(entries[0]);
  const prior={entries,done:new Set()};
  const restored=tracker.restore({format:'deltamap-patches-v1',entries,done:[done,'unknown']},prior);
  assert.equal(restored.entries.length,notes.length);
  assert.equal(restored.done.size,1);assert(restored.done.has(done));
  assert.equal(tracker.safeSource('https://df.qq.com.bad.example/'),'');
  assert.equal(tracker.safeSource('javascript:alert(1)'),'');
  assert.ok(entries.every(r=>r.source));
  assert.throws(()=>tracker.merge(entries,[{...entries[0],date:'2026-02-31'}]));
  assert.throws(()=>tracker.merge(entries,[{...entries[0],mode:'operations'}]));
  assert.throws(()=>tracker.readRSS('<!DOCTYPE x><rss/>'));
});

test('Match notices preserve mode, distinguish observer seats and keep deployment checks manual',()=>{
  const king=notes.filter(r=>r.mode==='king');
  assert(king.some(r=>r.title.includes('地图禁用')));
  assert(king.some(r=>r.title.includes('训练人数')&&r.detail.includes('游戏内观战位')));
  const aa=notes.filter(r=>r.title.includes('A 区守方 LAV-AA'));
  assert.deepEqual(Array.from(aa,r=>r.mode).sort(),['attack','king']);
  assert(king.some(r=>r.title.includes('部署申请')&&r.action.includes('损毁')));
  assert(aa.every(r=>r.source.startsWith('https://apps.apple.com/')));
});
