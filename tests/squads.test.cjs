'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const browser=vm.createContext({window:{}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','squads.js'),'utf8'),browser);
const {normalize,assignments,order,nextTeam,scopeOf}=browser.window.Squads;
const plain=value=>JSON.parse(JSON.stringify(value));

test('normalization retains range fields and avoids changing source objects',()=>{
  const raw=Object.freeze({id:'  id-1 ',scope:{floor:'B1'},squad:' A队 ',objective:'据点 b1',
    point:{x:4096,y:0},color:'#FFB43B',status:'doing',task:'留守\n楼梯'});
  const a=normalize(raw);
  assert.equal(a.id,'id-1');
  assert.equal(a.objective,'B1');
  assert.equal(a.task,'留守 楼梯');
  assert.equal(a.color,'#ffb43b');
  assert.equal(a.status,'doing');
  assert.deepEqual(plain(a.point),raw.point);
  assert.notEqual(a.point,raw.point);
  assert.deepEqual(a.scope,raw.scope);
  assert.equal(raw.squad,' A队 ');
});

test('invalid colors, coordinates and status cannot masquerade as valid records',()=>{
  for(const p of [{x:1,y:-1},{x:4097,y:1},{x:'2',y:2},{x:NaN,y:2},null]){
    assert.equal(normalize({point:p}).point,null);
  }
  const bad=normalize({color:'red;display:none',status:'constructor',task:9});
  assert.equal(bad.status,'todo');
  assert.equal(bad.color,'#d5f249');
  assert.equal(bad.task,'');
});

test('goal coverage follows canonical names, counts active orders and ignores repeated map objects',()=>{
  const goals=[{name:'据点B1',x:26,y:27},{name:'B1',x:55,y:77},{name:'B2',x:40,y:55}];
  const cards=[{objective:'b1',squad:'A队',status:'doing'},{objective:'据点B1',squad:'B队',status:'todo'},
    {objective:'B2',squad:'C队',status:'done'},{objective:'桥头',squad:'D队'},
    {objective:'B1',squad:'a 小队',status:'doing'}];
  assert.deepEqual(plain(assignments(goals,cards)),[
    {name:'B1',point:{x:26,y:27},teams:['A队','B队']},
    {name:'B2',point:{x:40,y:55},teams:[]}
  ]);
  assert.equal(normalize({objective:'据点北楼二层'}).objective,'据点北楼二层');
});

test('briefing contains only populated fields and retains the caller and handoff',()=>{
  const c={squad:'D队',alias:'后勤',objective:'C2',task:'留守',signal:'桥头到位',relief:'A队'};
  assert.equal(order(c),'D队 · 后勤，C2，留守，转点信号 桥头到位，接替 A队');
  assert.equal(order({squad:'A',role:'支援',task:'接防'}),'A，支援，接防');
});

test('Handoff addresses are explicit, optional and backward compatible',()=>{
  const route=relief=>browser.window.Squads.handoff({squad:'A队',relief});
  for(const value of ['C队','c 小队','@C队','＠c小队','@c'])assert.equal(route(value).id,'C');
  assert.deepEqual(plain(route('@机动队：先到门口')),{id:'机动',owner:'A',note:'先到门口'});
  for(const value of [null,3,'C队不用来','等 C 队信号','@C队、D队','@C队 @D队','@教练','@替补队','自行撤离','@C队不用来','C或D队']){
    assert.equal(route(value),null,String(value));
  }
  assert.equal(browser.window.Squads.handoff({squad:'A队',relief:'C队',status:'done'}),null);
});

test('Task editor previews the intended team and keeps handoff notes in the existing field',()=>{
  const walk=node=>[node,...(node.children||[]).flatMap(walk)];
  class El{
    constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.style={setProperty(){}};this.dataset={}}
    setAttribute(k,v){this[k]=v}
    append(...args){this.children.push(...args)}
    add(item){this.append(item)}
    replaceChildren(...args){this.children=args}
    querySelectorAll(tag){return walk(this).filter(n=>n.tag===tag)}
    querySelector(tag){return this.querySelectorAll(tag)[0]}
    addEventListener(k,fn){this.listeners[k]=fn}
  }
  const root=new El('div'),state={id:'pc',mode:'king',stage:2,editable:true,goals:[],cards:[]};
  const vmEnv={document:{createElement:tag=>new El(tag),createDocumentFragment:()=>new El("fragment")},window:{},Option:class{},
    FormData:class{constructor(form){return walk(form).filter(n=>n.name).map(n=>[n.name,n.value])}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','squads.js'),'utf8'),vmEnv);
  vmEnv.window.Squads.attach(root,{state:()=>state,put:card=>state.cards.push(card)});
  const find=s=>walk(root).find(n=>n.name===s||n.textContent===s);
  find('新建空白任务').onclick();
  const input=(key,value)=>{
    const field=find(key);field.value=value;field.oninput();
    for(const n of walk(root))if(n.listeners?.input&&n!==field&&walk(n).includes(field))n.listeners.input();
  };
  const hint=()=>walk(root).find(n=>n['aria-live']==='polite').textContent;
  input('objective','B1');input('task','守点');input('relief','C队不用来');
  assert.match(hint(),/仅保留原文/);
  input('relief','@C队 到位后守楼梯');assert.match(hint(),/C 队简报/);
  input('squad','C队');assert.match(hint(),/与原队相同/);
  input('squad','A队');assert.match(hint(),/C 队简报/);
  root.querySelector('form').onsubmit({preventDefault(){}});
  assert.equal(state.cards.length,1);
  assert.equal(state.cards[0].relief,'@C队 到位后守楼梯');
  assert.equal(state.cards[0].squad,'A队');
});

test('suggested callsign uses the first free letter and cycles team colours',()=>{
  assert.equal(nextTeam([]).squad,'A队');
  assert.equal(nextTeam([{squad:'a小队'},{squad:'C队'}]).squad,'B队');
  assert.equal(nextTeam([{squad:'A'},{squad:'B队'}]).squad,'C队');
  assert.equal(nextTeam([{squad:'A 队'},{squad:'B 小队'}]).squad,'C队');
});

test('local drafts are isolated by session, map, mode, stage, floor and event',()=>{
  const s={sessionId:'office',id:'pc',mode:'king',stage:2,floor:'1F',event:'before'};
  for(const k of Object.keys(s))assert.notEqual(scopeOf(s),scopeOf({...s,[k]:'another'}));
  assert.equal(scopeOf(s),scopeOf({...s,cards:[{id:'new'}],editable:false}));
});
