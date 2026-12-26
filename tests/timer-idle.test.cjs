const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','battle-panel.js'),'utf8');

function fixture({id='pc',mode='attack',empty=false}={}){
  const nodes=new Map(),scheduled=new Map(),events={};
  let now=0,nextId=0,onInert;
  function element(){
    const classes=new Set();
    return {
      dataset:{},options:[],children:[],value:'',scrollTop:0,
      classList:{
        contains:key=>classes.has(key),
        toggle:(key,active)=>active?classes.add(key):classes.delete(key)
      },
      setAttribute(){},
      append(...items){this.children.push(...items)},
      replaceChildren(...items){this.children=this.options=items;this.value=items[0]?.value||''},
      add(item){this.options.push(item)},
      querySelectorAll(selector){
        assert.equal(selector,'[data-timer]');
        return this.children.flatMap(c=>c.dataset.timer?[c]:c.querySelectorAll(selector));
      }
    };
  }
  function get(key){
    if(!nodes.has(key))nodes.set(key,element());
    return nodes.get(key);
  }
  const document={
    hidden:false,createElement:element,querySelector:get,
    addEventListener:(event,callback)=>{events[event]=callback}
  };
  const context={
    window:{},document,Date:{now:()=>now},
    Option:function(text,value){this.text=text;this.value=value},
    MutationObserver:class{
      constructor(callback){onInert=callback}
      observe(target,options){
        assert.equal(target,get('#mapPanel'));
        assert.deepEqual([...options.attributeFilter],['inert']);
      }
    },
    setTimeout(callback,ms){scheduled.set(++nextId,{at:now+ms,callback});return nextId},
    clearTimeout(id){scheduled.delete(id)}
  };
  context.BattleTables={status:()=>''};
  vm.runInNewContext(source,context);
  const groups=[{index:1,label:'A',objectives:['A'],rows:[
    {name:'ATV',side:'attack',cd:3},{name:'LSV',side:'defense',cd:5}
  ]}];
  if(empty)groups[0].rows=[];
  function messages(n){return [n.textContent,...(n.children||[]).map(messages)].filter(Boolean).join(' ')}
  const panel=context.window.BattlePanel.attach({
    state:()=>({mode,id,stage:0,groups}),canEdit:()=>true,unitFor:()=>null
  });
  return {
    tab(name){get('.side-tabs .active').dataset.panelTab=name;panel.render(true)},
    filter(side){const select=get('#vehicleSide');select.value=side;select.onchange()},
    hide(value){document.hidden=value;events.visibilitychange()},
    collapse(value){get('#mapPanel').inert=value;onInert()},
    buttons:()=>get('#vehicleRows').querySelectorAll('[data-timer]'),
    labels:()=>messages(get('#vehicleRows')),
    reset:map=>panel.resetTimers(map),
    pending:()=>scheduled.size,
    advance(ms){
      const until=now+ms;
      while(scheduled.size){
        assert.equal(scheduled.size,1);
        const [id,{at,callback}]=scheduled.entries().next().value;
        assert(at>now);
        if(at>until)break;
        now=at;scheduled.delete(id);callback();
      }
      now=until;
    }
  };
}

test('No timer while idle, after cancellation or after the final deadline',()=>{
  const f=fixture();
  assert.equal(f.pending(),0);
  f.tab('vehicles');
  const [a]=f.buttons();
  assert.equal(f.pending(),0);
  a.onclick();
  assert.equal(f.pending(),1);
  f.advance(1000);
  assert.equal(a.textContent,'余 2 秒');
  a.onclick();
  assert.equal(a.textContent,'3 秒');
  assert.equal(f.pending(),0);
  a.onclick();
  f.advance(3000);
  assert.equal(f.pending(),0);
  assert.equal(a.classList.contains('running'),false);
  assert.equal(a.textContent,'3 秒');
});

test('Vehicle tab, sidebar and page visibility preserve wall-clock deadlines without polling',()=>{
  const f=fixture();
  f.tab('vehicles');
  f.buttons()[1].onclick();
  f.tab('maps');
  assert.equal(f.pending(),0);
  f.advance(1000);
  f.tab('vehicles');
  assert.equal(f.buttons()[1].textContent,'余 4 秒');
  f.collapse(true);
  assert.equal(f.pending(),0);
  f.advance(1000);
  f.collapse(false);
  assert.equal(f.buttons()[1].textContent,'余 3 秒');
  f.hide(true);
  assert.equal(f.pending(),0);
  f.advance(1000);
  f.hide(false);
  assert.equal(f.buttons()[1].textContent,'余 2 秒');
  f.hide(true);
  f.advance(60000);
  f.hide(false);
  assert.equal(f.buttons()[1].textContent,'5 秒');
  assert.equal(f.pending(),0);
});

test('Only listed countdowns share a single wake-up, even when staggered',()=>{
  const f=fixture();
  f.tab('vehicles');
  const [a,b]=f.buttons();
  a.onclick();
  f.advance(300);
  b.onclick();
  assert.equal(f.pending(),1);
  f.advance(1300);
  assert.equal(a.textContent,'余 2 秒');
  assert.equal(b.textContent,'余 4 秒');
  f.filter('attack');
  f.advance(1600);
  assert.equal(f.pending(),0);
  f.filter('defense');
  assert.equal(f.buttons()[0].textContent,'余 3 秒');
  assert.equal(f.pending(),1);
  f.advance(2100);
  assert.equal(f.pending(),0);
});

test('Vehicle hints distinguish deployment uncertainty from a confirmed absence',()=>{
  const missing=fixture({id:'yz',mode:'king',empty:true});
  missing.tab('vehicles');
  assert.match(missing.labels(),/双方部署资料待核/);
  assert.doesNotMatch(missing.labels(),/未列出专属载具/);
  assert.equal(missing.pending(),0);
  const defense=fixture({id:'hdz',mode:'king'});
  defense.tab('vehicles');
  assert.match(defense.labels(),/LAV-AA.*待核/);
  defense.filter('attack');
  assert.doesNotMatch(defense.labels(),/LAV-AA.*待核/);
  const occupy=fixture({id:'hdz',mode:'occupy'});
  occupy.tab('vehicles');
  assert.doesNotMatch(occupy.labels(),/LAV-AA.*待核/);
});

test('King timers expire to a manual review with no wake-ups, even across filters and hidden tabs',()=>{
  const f=fixture({mode:'king'});
  f.tab('vehicles');
  const [a,b]=f.buttons();
  a.onclick();b.onclick();
  f.advance(3000);
  assert.equal(a.textContent,'到时待核 ×');
  assert(a.classList.contains('review'));
  assert(!a.classList.contains('running'));
  assert.match(a.title,/次数和审批/);
  assert.equal(f.pending(),1);
  f.filter('attack');assert.equal(f.pending(),0);
  f.hide(true);f.advance(30000);f.hide(false);
  f.filter('defense');
  const [def]=f.buttons();
  assert.equal(def.textContent,'到时待核 ×');
  assert.equal(f.pending(),0);
  def.onclick();
  assert.equal(def.textContent,'5 秒');assert.match(def.title,/申请/);
  assert.equal(f.pending(),0);
  def.onclick();assert.equal(f.pending(),1);
  def.onclick();assert.equal(f.pending(),0);
  f.filter('');
  assert.equal(f.buttons()[0].textContent,'到时待核 ×');
  f.buttons()[1].onclick();
  f.reset();
  assert.equal(f.pending(),0);
  assert.equal(f.buttons()[0].textContent,'3 秒');
  assert.equal(f.buttons()[1].textContent,'5 秒');
});

test('Finishing a King round leaves drills on other maps or in other modes alone',()=>{
  for(const mode of ['king','attack','occupy']){
    const f=fixture({id:'pc',mode});
    f.tab('vehicles');
    const [a]=f.buttons();
    a.onclick();
    f.reset('dc');
    assert.equal(f.pending(),1);
    f.advance(1000);assert.equal(a.textContent,'余 2 秒');
    f.reset('pc');
    assert.equal(f.pending(),mode==='king'?0:1);
    assert.equal(a.textContent,mode==='king'?'3 秒':'余 2 秒');
  }
});
