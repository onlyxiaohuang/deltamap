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
