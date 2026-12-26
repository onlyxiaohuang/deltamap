'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={},globals={window};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/veto.js'),'utf8'),globals);
const {read,change,summary,remaining}=window.Veto;
const maps=[{id:'pc',name:'攀升'},{id:'yz',name:'余震'},{id:'dc',name:'断层'}];
test('Invalid, duplicate and outdated records cannot claim extra maps or choose sides on bans',()=>{
  assert.equal(read(maps,'?').pool.length,3);
  assert.equal(read(maps,'{"pool":[]}').pool.length,0);
  const s=read(maps,JSON.stringify({pool:['pc','pc','dc','removed'],rows:[
    null,{id:'yz',action:'last'},{id:'pc',action:'constructor'},
    {id:'pc',action:'ourBan',side:'attack'},{id:'pc',action:'last'},
    {id:'dc',action:'theirPick',side:'oops'}
  ]}));
  assert.equal(s.rows.length,2);
  assert.equal(s.rows[0].side,'');
  assert.equal(s.rows[1].side,'');
  assert.equal(remaining(s).length,0);
});
test('A match accepts flexible pick order, protects occupied maps and exports our perspective',()=>{
  const base=read(maps);
  const picked=change(base,{type:'add',id:'dc',action:'theirPick'});
  assert.equal(change(picked,{type:'add',id:'dc',action:'ourBan'}),picked);
  assert.equal(change(picked,{type:'pool',pool:['yz']}),picked);
  const first=change(picked,{type:'side',id:'dc',side:'defense'});
  const both=change(first,{type:'add',id:'pc',action:'ourBan'});
  assert.equal(picked.rows[0].side,'');
  assert.equal(base.rows.length,0);
  assert.equal(remaining(both).join(','),'yz');
  assert.equal(summary(both,maps),'禁选记录 · 我方视角\n1. 对方选图 断层 · 我方先守\n2. 我方禁用 攀升\n余图 · 余震');
  const kept=read(maps,JSON.stringify(both));
  assert.equal(summary(kept,maps),summary(both,maps));
  const last=change(kept,{type:'add',id:'yz',action:'last'});
  assert.match(summary(last,maps),/3\. 留图 余震 · 待选边$/);
  assert.equal(remaining(change(last,{type:'clear'})).length,3);
  assert.equal(remaining(last).length,0);
});
test('Panel saves only its own record, opens on command and recovers after undo and clipboard failure',async()=>{
  class Node {
    constructor(tag){this.tag=tag;this.children=[];this.classList={add(){}}}
    append(...items){this.children.push(...items)}
    replaceChildren(...items){this.children=items;if(this.tag==='select')this.value=items[0]?.value||''}
    setAttribute(k,v){this[k]=v}
    add(item){if(!this.children.length)this.value=item.value;this.append(item)}
    select(){this.selected=true}
  }
  const db=new Map(),visits=[];
  Object.assign(globals,{
    localStorage:{getItem:key=>db.get(key),setItem:(key,val)=>db.set(key,val)},
    document:{createElement:tag=>new Node(tag)},
    Option:class {constructor(text,value){this.text=text;this.value=value}},
    navigator:{}
  });
  const root=new Node('div');
  const start=()=>window.Veto.attach(root,{maps,open:(...args)=>visits.push(args)});
  const all=node=>node instanceof Node?[node,...node.children.flatMap(all)]:[];
  const get=name=>all(root).find(n=>n.textContent===name||n['aria-label']===name);
  start();
  assert.equal(db.size,0);
  get('地图').value='dc';get('禁选操作').value='ourPick';get('记录一步').onclick();
  assert.equal(get('打开主案').disabled,true);
  const side=get('断层 我方首局阵营');side.value='attack';side.onchange();
  assert.equal(visits.length,0);
  get('打开主案').onclick();
  assert.deepEqual(visits,[['dc','attack']]);
  get('清空步骤').onclick();assert.equal(get('打开主案'),undefined);
  get('撤销').onclick();assert.equal(get('断层 我方首局阵营').value,'attack');
  assert.deepEqual([...db.keys()],['deltamap-veto-v1']);
  start();
  await get('复制禁选记录').onclick();
  const manual=get('禁选记录文本');
  assert.equal(manual.selected,true);
  assert.match(manual.value,/我方选图 断层 · 我方先攻/);
  assert.equal(visits.length,1);
});
