const {test}=require('node:test');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ids=new Map(),db=new Map();
let tick=0;
const noop=()=>{}, ctx=new Proxy({measureText:s=>({width:s.length*9}),getTransform:()=>({a:1}),createLinearGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]||noop});
class Elem{
 constructor(){Object.assign(this,{clientWidth:1140,clientHeight:880,offsetWidth:280,offsetHeight:42,value:'',hidden:false,disabled:false,style:{setProperty:noop,removeProperty:noop},dataset:{},children:[],classList:{contains:()=>false,add:noop,remove:noop,toggle:noop}})}
 set innerHTML(html){this.children=[];this.html=html}
 get innerHTML(){return this.html||''}
 get options(){return this.children}
 get selectedOptions(){return this.children.filter(i=>i.value===this.value)}
 appendChild(x){this.children.push(x)}
 add(x){this.children.push(x)}
 append(...x){this.children.push(...x)}
 prepend(...x){this.children.unshift(...x)}
 replaceChildren(...x){this.children=x;this.value=x[0]?.value||''}
 querySelector(s){return get(s)}
 querySelectorAll(){return []}
 addEventListener(){}
 setAttribute(){}
 removeAttribute(){}
 getAttribute(){return null}
 getContext(){return ctx}
 getBoundingClientRect(){return {top:0,left:0,width:1140,height:880,bottom:880,right:1140}}
 showModal(){this.open=true}
 close(){this.open=false}
 focus(){}
 blur(){}
 select(){}
 remove(){}
 matches(){return false}
 contains(){return false}
 click(){this.onclick?.({target:this})}
}
function get(s){if(!ids.has(s))ids.set(s,new Elem());return ids.get(s)}
const w={document:{body:get('body'),head:get('head'),activeElement:null,documentElement:get('root'),querySelector:get,querySelectorAll:()=>[],getElementById:s=>get('#'+s),createElement:()=>new Elem(),createDocumentFragment:()=>new Elem(),addEventListener:noop},console,Option:class{constructor(text,value){this.text=text;this.value=value}},navigator:{},devicePixelRatio:1,requestAnimationFrame:()=>++tick,cancelAnimationFrame:noop,innerWidth:1440,innerHeight:880,setTimeout:()=>++tick,clearTimeout:noop,clearInterval:noop,addEventListener:noop,dispatchEvent:noop,CustomEvent:class{},getComputedStyle:()=>({}),ResizeObserver:class{observe(){}},MutationObserver:class{observe(){}},Path2D:class{},Image:class{},matchMedia:()=>({matches:false,addEventListener:noop}),localStorage:{getItem:k=>db.get(k)||null,setItem:(k,x)=>db.set(k,x),removeItem:k=>db.delete(k)}};
w.window=w;vm.createContext(w);
const load=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');
for(const f of ['assets/data/king-maps','assets/data/attack-reference','vehicle-data','battle-tables','tactics','battle-panel','assets/data/scenes','assets/data/structures','assets/data/atlas-extension','assets/structures','field-scenes','squads','assets/veto','assets/prep']){
 vm.runInContext(load(f+'.js'),w,{filename:f});
}
function start(){
 const src=load('app.js').replace('}init();','}init();window.testBoard={switchMode,setStage,add,restore,selectScene,objects,sceneCards,importFile,save,scopeDescription,currentPlan,refreshPrep:()=>prepPanel.refresh(),timerPanel:battlePanel,undoData:()=>JSON.parse(history[hIndex]),project:()=>project};');
 vm.runInContext(src,w,{filename:'app.js'});return w.testBoard;
}
get('#showCommon').checked=true;get('#planSide').value='attack';
test('Board workflow across plans, stages, imports, undo and reload',async()=>{
 let board=start();
 const choose=p=>{get('#playbook').value=p;get('#playbook').onchange()};
 board.switchMode('king');board.setStage(2);
 const arrow=()=>board.add({type:'arrow',color:'#d5f249',points:[{x:1100,y:1100},{x:1702,y:2004}]});
 arrow();assert.equal(board.objects().length,1);
 choose('attack');assert.equal(board.objects().length,0);
 arrow();assert.equal(board.objects().length,1);
 get('#prepOpen').click();assert(get('#prepSheet').open);
 assert(get('#prepIssues').children.some(x=>x.textContent.includes('箭头')));
 const points=get('#prepPoints'),orders=get('#prepPointsText');
 assert(!points.hidden);assert.match(get('#prepPointsLabel').textContent,/B1 未列队.*B2 未列队/);
 points.open=true;
 const card={id:'p1',objective:'B1',squad:'一队',task:'守楼梯',signal:'到位',relief:'@二队 北侧',
   scope:{mode:'king',plan:'attack',stage:2}};
 board.project().squads.pc=[card,{...card,id:'p2',task:'隔离方案',scope:{...card.scope,plan:'defense'}},
   {...card,id:'p3',task:'隔离阶段',scope:{...card.scope,stage:1}},
   {...card,id:'p4',task:'隔离楼层',scope:{...card.scope,floor:'pc-b2'}}];
 board.refreshPrep();assert(points.open);assert.match(orders.textContent,/一队 · 守楼梯 · 转点口令 到位 · 接替 二队 北侧/);
 assert(!orders.textContent.includes('隔离'));
 board.project().squads.pc=[];board.refreshPrep();
 assert(!orders.textContent.includes('守楼梯'));
 const routeButton=()=>get('#prepIssues').children.find(x=>x.textContent.includes('箭头')).children[0];
 const staleRoute=routeButton();
 const names=get('#prepNames');names.value='A队 一 二 三\n教练 老王'; names.oninput();
 staleRoute.click();assert(get('#prepSheet').open,'ignore replaced warnings');
 const preFocus=JSON.stringify(board.project());
 assert.equal(routeButton().textContent,'定位');routeButton().click();
 assert(!get('#prepSheet').open);assert.equal(get('#focusSpot').hidden,false);
 assert.equal(JSON.stringify(board.project()),preFocus,'locating an issue does not edit a project');
 get('#prepOpen').click();assert.equal(names.value,'A队 一 二 三\n教练 老王');
 assert(get('#prepTeam').options.some(opt=>opt.value==='A'));
 get('#prepSave').click();assert.equal(board.project().lineup.text,names.value);
 get('#prepDuplicate').click();assert.equal(board.currentPlan(),'attackAlt');assert.equal(board.objects().length,1);
 arrow();assert.equal(board.objects().length,2);assert.equal(board.undoData().length,2);board.restore(0);assert.equal(board.objects().length,1);
 choose('defense');assert.equal(board.objects().length,0);assert.equal(get('#planSide').value,'defense');
 arrow();board.setStage(1);assert.equal(board.objects().length,0);
 get('#prepOpen').click();assert(points.hidden);assert(!points.open);assert.equal(orders.textContent,'');
 get('#prepClose').click();board.setStage(2);assert.equal(board.objects().length,1);
 board.selectScene({floor:'pc-b2',event:''});arrow();assert.equal(board.objects().length,2);
 choose('attack');assert.equal(board.objects().length,1);
 choose('defense');board.save(true);
 board=start();assert.equal(board.currentPlan(),'defense');assert.equal(board.objects().length,2);
 const str=JSON.stringify(board.project());
 choose('');assert.equal(board.objects().length,1);
 await board.importFile({text:async()=>str});assert.equal(board.currentPlan(),'defense');assert.equal(board.objects().length,2);
 if(w.DeltaMapAPI){
  const api=w.DeltaMapAPI;
  api.applyOperation({type:'meta.set',payload:{playbooks:{'pc:king':'attackAlt'}}});
  assert.equal(board.currentPlan(),'attackAlt');assert.equal(board.objects().length,1);
  assert.equal(api.getState().lineup.text,names.value);
  api.replaceState(JSON.parse(str));assert.equal(board.currentPlan(),'defense');
  api.setReadOnly(true);get('#prepOpen').click();assert(names.readOnly);assert(get('#prepDuplicate').disabled);get('#prepClose').click();
  choose('attack');assert.equal(board.currentPlan(),'defense');
  api.setReadOnly(false);
 }
 {
  // Restore a local draft without silently publishing it to the room.
  const names=get('#prepNames'),open=get('#prepOpen'),copy=get('#prepCopy'),team=get('#prepTeam');
  let routeCalls=0;const original=w.Tactics;
  w.Tactics={analyze(args){routeCalls++;return original.analyze(args)}};
  open.click();
  const atOpen=routeCalls;
  for(const line of ['A队','A队 红','A队 红\nB队 蓝']){names.value=line;names.oninput()}
  team.value='A';team.onchange();assert(copy.disabled);
  assert.equal(routeCalls,atOpen,'typing and team selection should reuse current routes');
  w.Tactics=original;
  get('#prepClose').click();open.click();assert.equal(names.value,'A队 红\nB队 蓝');
  get('#prepSave').click();assert(!copy.disabled);
  const a={id:'call1',squad:'A队',task:'守B1',relief:'C队',scope:{mode:'king',plan:'defense',stage:2}};
  const b={id:'call2',squad:'B队',task:'接防',scope:{mode:'king',plan:'defense',stage:2}};
  board.project().squads.pc=[a,b];get('#prepClose').click();open.click();
  // Two simultaneous handoffs can be checked individually, even as an observer.
  const before=JSON.stringify(board.project());
  const pin={...a,signal:'接防',objective:'B1',point:{x:600,y:600}};
  board.project().squads.pc=[pin,{...pin,id:'own',squad:'C队',relief:'',objective:'B2',point:{x:620,y:710}}];
  board.refreshPrep();
  const mixed=get('#prepIssues').children.find(x=>x.textContent.includes('还要接替'));
  assert.equal(mixed.children.map(x=>x.textContent).join(','),'定位 B2,定位 B1');
  board.project().squads.pc=[pin,{...pin,id:'call3',squad:'B队',objective:'B2',point:{x:620,y:710}}];
  board.refreshPrep();
  const conflict=()=>get('#prepIssues').children.find(x=>x.textContent.includes('同时负责接替'));
  assert.equal(conflict().children.map(x=>x.textContent).join(','),'定位 B1,定位 B2');
  const spot=get('#focusSpot');spot.hidden=true;
  w.DeltaMapAPI?.setReadOnly(true);
  if(!get('#prepSheet').open)open.click();
  conflict().children[1].click();
  assert.equal(spot.hidden,false);assert(!get('#prepSheet').open);
  const tab=get('.side-tabs .active');
  tab.dataset.panelTab='plan';get('#reviewPlan').click();
  const pins=get('#planRows').children.flatMap(card=>card.children).find(x=>x.className==='plan-locations');
  assert.equal(pins.children.map(x=>x.textContent).join(','),'定位 B1,定位 B2');
  spot.hidden=true;pins.children[0].click();assert.equal(spot.hidden,false);
  delete tab.dataset.panelTab;
  w.DeltaMapAPI?.setReadOnly(false);
  board.project().squads.pc=[a,b];assert.equal(JSON.stringify(board.project()),before);open.click();
  let clip='';w.navigator.clipboard={writeText:async t=>{clip=t}};
  await copy.onclick();assert(clip.includes('守B1')&&clip.includes('接防'));
  a.relief='D队';get('#prepClose').click();open.click();
  const changes=get('#prepChanges');
  assert.match(changes.textContent,/A队改了口令/);assert(!changes.textContent.includes('B队'));
  team.value='A';team.onchange();
  assert(get('#prepPreview').textContent.includes('D队'));
  w.navigator.clipboard.writeText=async()=>{throw Error('unavailable')};
  await copy.onclick();assert(!get('#prepBrief').hidden);
  b.task='楼梯接防';board.refreshPrep();
  assert(!get('#prepBrief').hidden,'unrelated room edits must preserve the manual copy selection');
  a.relief='E队';board.refreshPrep();assert(get('#prepBrief').hidden);
  assert.match(changes.textContent,/A队改了口令/);
  w.navigator.clipboard.writeText=async t=>{clip=t};
  await copy.onclick();assert(!clip.includes('接防')&&!clip.includes('蓝'));
  assert(!changes.textContent.includes('A队改了'));assert.match(changes.textContent,/B队改了口令/);
  const receipts=new Map(),ack=get('#prepAcknowledge');
  w.DeltaReceipts={room:()=>'TEST',canSend:()=>true,
    list:(...args)=>receipts.get(JSON.stringify(args))||[],
    send:(...args)=>{receipts.set(JSON.stringify(args),['甲']);return true}};
  get('#prepClose').click();open.click();team.value='A';team.onchange();assert(!ack.disabled);
  await copy.onclick();assert.equal(receipts.size,0);ack.click();assert.equal(receipts.size,1);
  team.onchange();assert.match(get('#prepReceived').textContent,/甲/);
  a.signal='信号2';team.onchange();assert(!get('#prepReceived').textContent.includes('甲'));
  // The receiver can copy and acknowledge a handoff without a separate task card.
  a.objective='B1';a.relief='@E队 顶北门';board.refreshPrep();
  team.value='E';team.onchange();assert(!ack.disabled);
  assert.match(get('#prepPreview').textContent,/接替 A队.*B1.*信号2.*顶北门/);
  await copy.onclick();
  assert.equal(clip,get('#prepPreview').textContent);
  assert(!clip.includes('守B1')&&!clip.includes('楼梯接防'));
  ack.click();team.onchange();assert.match(get('#prepReceived').textContent,/甲/);
  a.signal='再等一下';board.refreshPrep();
  assert(!get('#prepReceived').textContent.includes('甲'));
  assert.match(changes.textContent,/E队改了口令/);
  a.relief='@B队 顶北门';board.refreshPrep();
  assert.match(changes.textContent,/E 队有接替任务已撤下/);
  assert(copy.disabled&&ack.disabled);
  // The old recipient is no longer in the team selector. A separate notice
  // must still be available without impersonating a live brief or a receipt.
  const withdraw=get('#prepWithdraw'),cancelCopy=get('#prepWithdrawCopy'),done=get('#prepWithdrawDone');
  const message=get('#prepWithdrawText'),priorReceipts=receipts.size;
  assert(!withdraw.hidden);assert.equal(get('#prepWithdrawPick').value,'E');
  assert.match(message.value,/E队\n\[S2\] 撤下接替 A队 B1/);
  assert.doesNotMatch(message.value,/蓝|红|B队|顶北门|楼梯接防/);
  team.value='';team.onchange();await copy.onclick();
  assert(!withdraw.hidden,'copying all updated tasks is not a cancellation');
  names.value+=' 临时';names.oninput();assert(cancelCopy.disabled&&done.disabled);
  get('#prepDiscard').click();assert(!cancelCopy.disabled);
  w.navigator.clipboard.writeText=async()=>{throw Error('unavailable')};
  await cancelCopy.onclick();assert.match(get('#prepNotice').textContent,/手动复制/);
  assert.equal(receipts.size,priorReceipts);assert(!withdraw.hidden);
  w.navigator.clipboard.writeText=async t=>{clip=t};
  await cancelCopy.onclick();assert.equal(clip,message.value);assert(!withdraw.hidden);
  assert.match(get('#prepNotice').textContent,/另行发送/);
  a.relief='E队';done.click();
  assert.equal(get('#prepWithdrawPick').value,'B','only the replacement now needs a notice');
  assert.match(message.value,/B队\n\[S2\]/);
  assert.doesNotMatch(message.value,/E队/);
  a.relief='@B队 顶北门';board.refreshPrep();assert(!withdraw.hidden);
  done.click();assert(withdraw.hidden);assert.equal(receipts.size,priorReceipts);
  team.value='B';team.onchange();
  assert.match(get('#prepPreview').textContent,/顶北门/);
  assert.match(get('#prepPreview').textContent,/楼梯接防/);
  w.DeltaReceipts.canSend=()=>false;team.onchange();assert(ack.hidden&&ack.disabled);
  let jump;
  w.Veto.attach=(root,api)=>{jump=api.open};
  const details=get('#prepVeto');details.open=true;details.ontoggle();
  names.value='A队 其他人';names.oninput();jump('hdz','attack');assert.equal(board.project().currentMap,'pc');
  get('#prepDiscard').click();jump('hdz','attack');
  assert.equal(board.project().currentMap,'hdz');assert.equal(board.currentPlan(),'attack');
  assert.equal(board.project().mode,'king');assert.equal(board.project().squads.pc.length,2);
  arrow();assert.equal(board.objects().length,1);
  open.click();jump('hdz','attack');board.restore(0);
  assert.equal(board.objects().length,0,'opening the active main plan must preserve undo');
  assert.equal(board.project().lineup.text,'A队 红\nB队 蓝');
  open.click();
  names.value='A队 红\nB队 蓝\n替补 黄';names.oninput();get('#prepSave').click();
  const roll=get('#prepRoll'),rollList=get('#prepRollList'),rollTitle=get('#prepRollSummary');
  const checkIn=nick=>rollList.children.flatMap(row=>row.children.slice(1)).find(b=>b.textContent===nick);
  const clearRoll=get('#prepRollClear');
  roll.open=true;roll.ontoggle();
  assert.match(get('#prepTotal').textContent,/缺 18 人/);
  assert.equal(rollList.children.length,2);assert.equal(checkIn('黄'),undefined);
  const benchList=get('#prepBenchList');
  const benchIn=nick=>benchList.children.flatMap(row=>row.children.slice(1)).find(b=>b.textContent===nick);
  const unchanged=JSON.stringify(board.project());
  const early=benchIn('黄');
  early.click();assert.match(rollTitle.textContent,/已到 0\/2 · 待核 2 · 替补到场 1\/1/);
  assert.equal(checkIn('黄'),undefined);
  checkIn('红').click();checkIn('蓝').click();
  assert.match(rollTitle.textContent,/已到 2\/2 · 待核 0/);
  clearRoll.click();assert.match(rollTitle.textContent,/已到 0\/2.*替补到场 0\/1/);
  clearRoll.click();assert.match(rollTitle.textContent,/已到 2\/2.*替补到场 1\/1/);
  early.click();assert.match(rollTitle.textContent,/替补到场 1\/1/);
  assert.equal(JSON.stringify(board.project()),unchanged,'manual check-in stays local');
  get('#prepClose').click();open.click();
  assert.match(rollTitle.textContent,/已到 2\/2/);
  names.value='A队 红 红\nB队 蓝\n教练 教练甲\n替补 黄';names.oninput();
  assert.match(get('#prepTotal').textContent,/缺 18 人/);
  assert(clearRoll.disabled&&!rollList.children.length&&!benchList.children.length);
  names.value='A队 '+Array.from({length:20},(_,i)=>'p'+i).join(' ');names.oninput();
  assert.match(get('#prepTotal').textContent,/已满 20 人/);
  names.value+=' 其他';names.oninput();
  assert.match(get('#prepTotal').textContent,/超 1 人/);
  get('#prepDiscard').click();assert.match(rollTitle.textContent,/已到 2\/2/);
  const sw=get('#prepSwap'),down=get('#prepSwapOut'),up=get('#prepSwapIn'),apply=get('#prepSwapApply');
  function pickSwap(){
    assert(!sw.hidden);sw.open=true;sw.ontoggle();down.value='红';up.value='黄';up.onchange();
    assert(!apply.disabled);assert.match(get('#prepSwapImpact').textContent,/A队.*红.*黄/);
  }
  pickSwap();assert.match(up.options[1].text,/已到.*黄/);
  sw.open=false;sw.ontoggle();benchIn('黄').click();sw.open=true;sw.ontoggle();
  assert.match(up.options[1].text,/待核.*黄/);
  benchIn('黄').click();pickSwap();
  benchIn('黄').click();
  assert.equal(up.value,'黄');assert.equal(down.value,'红');
  assert.match(up.options[1].text,/待核.*黄/);assert(!apply.disabled);
  benchIn('黄').click();assert.match(up.options[1].text,/已到.*黄/);
  apply.click();
  assert.equal(names.value,'A队 黄\nB队 蓝\n替补 红');
  assert.equal(board.project().lineup.text,'A队 红\nB队 蓝\n替补 黄');
  get('#prepDiscard').click();assert.equal(names.value,board.project().lineup.text);
  assert.match(rollTitle.textContent,/已到 2\/2/);
  pickSwap();apply.click();get('#prepSave').click();
  assert.match(rollTitle.textContent,/已到 1\/2 · 待核 1/);
  assert(!checkIn('红'));assert(checkIn('黄'));
  assert.match(rollTitle.textContent,/替补到场 0\/1/);
  assert(benchIn('红'));assert(!benchIn('黄'));
  benchIn('红').click();assert.match(rollTitle.textContent,/替补到场 1\/1/);
  checkIn('黄').click();assert.match(rollTitle.textContent,/已到 2\/2/);
  w.DeltaReceipts.room=()=> 'TEST2';
  get('#prepClose').click();open.click();
  assert.match(rollTitle.textContent,/已到 0\/2.*替补到场 0\/1/);
  roll.open=true;roll.ontoggle();checkIn('蓝').click();
  assert.equal(board.project().lineup.text,'A队 黄\nB队 蓝\n替补 红');
  if(w.DeltaMapAPI){
    w.DeltaMapAPI.setReadOnly(true);board.refreshPrep();assert(sw.hidden);
    w.DeltaMapAPI.setReadOnly(false);board.refreshPrep();
    sw.open=true;sw.ontoggle();down.value='黄';up.value='红';up.onchange();
    board.project().lineup.text='A队 绿\n替补 红';apply.click();
    assert.equal(board.project().lineup.text,'A队 绿\n替补 红');
    assert.equal(names.value,board.project().lineup.text);
  }
  const rounds=get('#prepRounds'),record=get('#prepRecord'),flip=get('#prepFlip');
  const result=get('#prepOutcome'),note=get('#prepNote'),log=get('#prepRoundList');
  const roundKey='deltamap-rounds-v1',vetoKey='deltamap-veto-v1';
  db.set(vetoKey,'{"rows":[]}');
  const beforeLog=JSON.stringify(board.project()),finished=[];
  const clearTimers=board.timerPanel.resetTimers;
  board.timerPanel.resetTimers=id=>{finished.push(id);clearTimers(id)};
  rounds.open=true;rounds.ontoggle();
  assert.match(flip.textContent,/防守主案.*空方案/);
  const preview=get('#prepFlipDetails'),previewText=get('#prepFlipText');
  assert(!preview.hidden);assert.equal(previewText.textContent,'');
  preview.open=true;preview.ontoggle();
  assert.match(previewText.textContent,/风暴眼.*进攻主案.*防守主案/);
  assert.match(previewText.textContent,/目标方案为空/);
  assert.equal(JSON.stringify(board.project()),beforeLog);
  const savedSquads=board.project().squads.hdz;
  const current={squad:'A队',id:'a',task:'旧令',objective:'D1',relief:'C队',scope:{mode:'king',plan:'attack',stage:4}};
  const next={...current,id:'b',task:'新令',relief:'@D队 路口',scope:{...current.scope,plan:'defense'}};
  board.project().squads.hdz=[current,next];
  const currentTeam=team.value,history=changes.textContent,seenCount=receipts.size;
  const intact=JSON.stringify(board.project());
  board.refreshPrep();
  assert.match(previewText.textContent,/仅当前.*旧令/);
  assert.match(previewText.textContent,/换边后.*新令/);
  assert.match(previewText.textContent,/C队\n  仅当前.*接替 A队/);
  assert.match(previewText.textContent,/D队\n  换边后.*接替 A队/);
  assert.equal(JSON.stringify(board.project()),intact);
  assert.equal(board.currentPlan(),'attack');assert(!db.has(roundKey));assert(!finished.length);
  assert.equal(receipts.size,seenCount);assert.equal(team.value,currentTeam);
  assert(!previewText.textContent.includes('替补'));
  previewText.scrollTop=25;board.refreshPrep();assert.equal(previewText.scrollTop,25);
  if(w.DeltaMapAPI){
    w.DeltaMapAPI.setReadOnly(true);
    assert(flip.disabled);assert(preview.open&&!preview.hidden);
    w.DeltaMapAPI.applyOperation({type:'squad.upsert',payload:{mapId:'hdz',squad:{...next,task:'房主修改'}}});
    assert.match(previewText.textContent,/房主修改/);assert.doesNotMatch(previewText.textContent,/新令/);
    flip.click();assert.equal(board.currentPlan(),'attack');
    assert(get('#prepSheet').open);
    w.DeltaMapAPI.setReadOnly(false);
  }
  preview.open=false;preview.ontoggle();assert.equal(previewText.textContent,'');
  if(savedSquads===undefined)delete board.project().squads.hdz;else board.project().squads.hdz=savedSquads;
  board.refreshPrep();
  assert.equal(changes.textContent,history);assert.equal(receipts.size,seenCount);
  assert.equal(JSON.stringify(board.project()),beforeLog);
  record.click();assert(!db.has(roundKey));
  result.value='win';note.value='守 B2';
  flip.click();assert.equal(board.currentPlan(),'attack','draft must not be discarded');
  record.click();record.click();
  assert.equal(JSON.parse(db.get(roundKey)).length,1,'double click cannot repeat a result');
  assert.deepEqual(finished,['hdz'],'only successful record ends local timers');
  assert.match(log.textContent,/风暴眼.*进攻主案.*胜.*守 B2/);
  assert.equal(JSON.stringify(board.project()),beforeLog);
  assert.equal(db.get(vetoKey),'{"rows":[]}');
  assert(!db.get(roundKey).includes('lineup'));
  names.value+='x';names.oninput();flip.click();assert.equal(board.currentPlan(),'attack');
  get('#prepDiscard').click();
  if(w.DeltaMapAPI){
    w.DeltaMapAPI.setReadOnly(true);board.refreshPrep();assert(flip.disabled);
    flip.click();assert.equal(board.currentPlan(),'attack');
    w.DeltaMapAPI.setReadOnly(false);board.refreshPrep();
  }
  flip.click();assert.equal(board.currentPlan(),'defense');
  assert.equal(JSON.parse(db.get(roundKey)).length,1);
  open.click();assert.match(rollTitle.textContent,/已到 1\/2/);result.value='loss';record.click();
  const saved=db.get(roundKey);
  assert.equal(JSON.parse(saved).length,2);
  const copyRounds=get('#prepCopyRounds'),newMatch=get('#prepNewMatch');
  await copyRounds.onclick();assert.match(clip,/第2局.*防守主案.*负/);
  newMatch.click();assert.equal(db.get(roundKey),'[]');
  newMatch.click();assert.equal(db.get(roundKey),saved);
  get('#prepUndoRound').click();assert.equal(JSON.parse(db.get(roundKey)).length,1);
  db.set(roundKey,saved);result.value='draw';record.click();
  assert.equal(db.get(roundKey),saved,'other window wins a conflicting write');
  assert.deepEqual(finished,['hdz','hdz','hdz'],'two records and one explicit side flip');
  board.timerPanel.resetTimers=clearTimers;
  assert.match(get('#prepRoundMessage').textContent,/其他页面/);
  db.set(roundKey,'broken');rounds.ontoggle();
  assert(record.disabled);assert.equal(db.get(roundKey),'broken');
  db.set(roundKey,saved);rounds.ontoggle();
  const write=w.localStorage.setItem,clipboard=w.navigator.clipboard;
  try{
    w.localStorage.setItem=()=>{throw Error('quota')};
    w.navigator.clipboard=undefined;
    result.value='draw';record.click();
    assert.match(log.textContent,/第3局.*平/);
    assert.match(get('#prepRoundMessage').textContent,/复制留存/);
    await copyRounds.onclick();
    assert.match(get('#prepRoundText').value,/第3局.*平/);
    board.refreshPrep();
    assert(!get('#prepRoundText').hidden,'unrelated updates keep manual copy available');
    assert.equal(db.get(roundKey),saved);
  }finally{w.localStorage.setItem=write;w.navigator.clipboard=clipboard}
  assert.equal(db.get(vetoKey),'{"rows":[]}');
  get('#prepClose').click();
 }
 {
  // Review a previously saved event after changing stages, maps and sides.
  const key='deltamap-rounds-v1',open=get('#prepOpen'),rounds=get('#prepRounds');
  const result=get('#prepOutcome'),note=get('#prepNote'),record=get('#prepRecord');
  const picker=get('#prepReviewPick'),review=get('#prepReviewOpen'),msg=get('#prepRoundMessage');
  const legacy={id:'hdz',plan:'attack',result:'win',note:''};
  db.set(key,JSON.stringify([legacy]));
  const roomEvents=[];
  w.addEventListener=(type,fn)=>{if(type==='deltamap:receipts')roomEvents.push(fn)};
  board=start();board.switchMode('king');
  let jump;w.Veto.attach=(root,api)=>{jump=api.open};
  open.click();rounds.open=true;rounds.ontoggle();
  assert(review.disabled);assert.match(get('#prepReviewHint').textContent,/旧记录/);
  get('#prepVeto').open=true;get('#prepVeto').ontoggle();jump('pc','defense');
  choose('defenseAlt');
  get('#showCommon').checked=false;
  board.selectScene({floor:'ascent-d2-interior',event:'after'});
  assert.match(board.scopeDescription(),/胜者为王.*防守备选.*S5.*尖塔坍塌后.*D2.*隐藏公共标注/);
  open.click();rounds.ontoggle();
  note.value='06:32 接防';note.oninput();
  board.selectScene({floor:'',event:'before'});board.refreshPrep();
  assert.match(get('#prepRoundTitle').textContent,/保留开始填写/);
  result.value='loss';result.onchange();record.click();
  const stored=db.get(key),[old,row]=JSON.parse(stored);
  assert.deepEqual(old,legacy);assert.equal(row.at.stage,5);assert.equal(row.at.shared,false);
  assert.equal(row.at.event,'after');assert.equal(row.at.floor,'ascent-d2-interior');
  assert.match(get('#prepRoundList').textContent,/S5.*06:32 接防/);
  get('#prepClose').click();arrow();
  const drawings=JSON.stringify(board.project().drawings);
  get('#showCommon').checked=true;open.click();jump('hdz','attack');open.click();
  assert.equal(picker.value,'1');assert(!review.disabled);
  if(w.DeltaMapAPI){
    w.DeltaMapAPI.setReadOnly(true);board.refreshPrep();
    assert(review.disabled);review.click();assert.equal(board.project().currentMap,'hdz');
    w.DeltaMapAPI.setReadOnly(false);board.refreshPrep();
    assert.match(review.textContent,/房间/);
  }
  note.value='未记局';note.oninput();review.click();
  assert.equal(board.project().currentMap,'hdz');assert.match(msg.textContent,/请先记本局/);
  note.value='';note.oninput();
  db.set(key,JSON.stringify([legacy]));
  review.click();assert.equal(board.project().currentMap,'hdz');assert.match(msg.textContent,/重新选择/);
  db.set(key,JSON.stringify([legacy,{...row,at:{...row.at,floor:'missing-floor'}}]));
  rounds.ontoggle();assert(review.disabled);assert.match(get('#prepReviewHint').textContent,/资料已变/);
  db.set(key,stored);rounds.ontoggle();picker.value='0';picker.onchange();assert(review.disabled);
  picker.value='1';picker.onchange();review.click();
  assert(!get('#prepSheet').open);assert.equal(board.project().currentMap,'pc');
  assert.equal(board.currentPlan(),'defenseAlt');assert.equal(get('#showCommon').checked,false);
  assert.equal(board.project().stages['pc:king'],5);
  assert.equal(board.project().scenes['pc:king'].floor,'ascent-d2-interior');
  assert.equal(board.project().scenes['pc:king'].event,'after');
  assert.equal(JSON.stringify(board.project().drawings),drawings);
  assert.equal(db.get(key),stored);
  open.click();note.value='迟到的换边复盘';note.oninput();
  get('#prepClose').click();choose('attack');open.click();
  assert.equal(note.value,'迟到的换边复盘');
  assert.equal(record.textContent,'记原局');
  assert.match(get('#prepRoundTitle').textContent,/攀升.*防守备选.*S5/);
  result.value='win';result.onchange();record.click();
  assert.equal(JSON.parse(db.get(key))[2].plan,'defenseAlt');
  assert.equal(board.currentPlan(),'attack');
  assert.equal(record.textContent,'记本局');
  note.value='不可带去另一个房间';note.oninput();
  get('#prepClose').click();
  const oldRoom=w.DeltaReceipts.room;
  w.DeltaReceipts.room=()=> 'OTHER';
  roomEvents.forEach(fn=>fn());
  w.DeltaReceipts.room=oldRoom;
  open.click();
  assert.equal(note.value,'');
  get('#prepClose').click();
 }
 console.log('board smoke passed',w.DeltaMapAPI?'Pro':'Public');
});

test('Bench attendance lists available substitutes first without selecting or sharing them',()=>{
 const board=start(),names=get('#prepNames'),sheet=get('#prepSheet'),roll=get('#prepRoll');
 const swap=get('#prepSwap'),down=get('#prepSwapOut'),up=get('#prepSwapIn'),title=get('#prepRollSummary');
 get('#prepOpen').click();assert(sheet.open);
 names.value='A队 甲\n替补 乙 丙 丁 丙 甲\n教练 戊';names.oninput();get('#prepSave').click();
 roll.open=true;roll.ontoggle();
 const row=get('#prepBenchList').children[0];
 assert.deepEqual(row.children.slice(1).map(b=>b.textContent),['乙','丙','丁']);
 assert.match(title.textContent,/替补到场 0\/3/);
 const current=JSON.stringify(board.project());
 swap.open=true;swap.ontoggle();down.value='甲';up.value='乙';
 row.children[2].click();row.children[3].click();
 assert.deepEqual(up.options.slice(1).map(o=>o.value),['丙','丁','乙','甲']);
 assert.equal(up.value,'乙');assert.equal(down.value,'甲');
 assert.match(title.textContent,/已到 0\/1.*替补到场 2\/3/);
 assert.equal(JSON.stringify(board.project()),current);
 get('#prepClose').click();
});

test('Local radio checks follow the team and the named starter without marking attendance',async()=>{
 const board=start(),at=id=>get('#prep'+id),box=at('Comms'),title=at('CommsTitle');
 const names=at('Names'),rows=at('CommsList'),retry=at('CommsRetry');
 const change=text=>{names.value=text;names.oninput()};
 const save=text=>{change(text);at('Save').click()};
 const expand=()=>{box.open=true;box.ontoggle()};
 const line=(team,i)=>rows.children.find(r=>r.children[0].textContent.startsWith(team)).children[i+1].children;
 const choose=(row,nick)=>{row[1].value=nick;row[1].onchange()};
 at('Open').click();
 const original='A队 红 蓝 白\nB队 黑\n替补 黄\n教练 绿';
 save(original);
 assert(!box.hidden);assert.equal(rows.children.length,0);
 const state=JSON.stringify(board.project());
 expand();assert.equal(rows.children.length,2);assert.equal(rows.children[1].children.length,2);
 assert.match(title.textContent,/主 0\/2 · 备 0\/1/);
 const a=line('A',0),b=line('A',1),one=line('B',0);
 assert.deepEqual(a[1].options.map(o=>o.value),['','红','蓝','白']);
 assert(a[2].disabled);choose(a,'红');a[2].click();
 assert.equal(a[2].textContent,'已互通');
 assert(b[1].options.find(o=>o.value==='红').disabled);
 choose(b,'红');assert.equal(b[1].value,'');assert(b[2].disabled);
 choose(b,'蓝');b[2].click();choose(one,'黑');one[2].click();
 assert.match(title.textContent,/主 2\/2 · 备 1\/1/);
 assert.match(at('RollSummary').textContent,/已到 0\/4/);
 assert.equal(JSON.stringify(board.project()),state);
 choose(a,'白');assert.match(title.textContent,/主 1\/2 · 备 1\/1/);
 a[2].click();change(original+' 临时');
 assert(retry.disabled);assert.equal(rows.children.length,0);
 b[2].click();choose(a,'蓝');at('Discard').click();
 assert.match(title.textContent,/主 2\/2 · 备 1\/1/);
 save('B队 黑\nA小队 白 红 蓝\n替补 黄');
 assert.match(title.textContent,/主 2\/2 · 备 1\/1/);
 save('A队 红 蓝 黄\nB队 黑 白');
 assert.match(title.textContent,/主 1\/2 · 备 1\/2/);
 assert.equal(line('A',0)[1].value,'');assert.equal(line('B',1)[1].value,'');
 save(original);assert.equal(line('A',0)[1].value,'');
 assert.equal(line('A',1)[2].textContent,'已互通');
 retry.click();assert.match(title.textContent,/主 0\/2 · 备 0\/1/);
 assert.equal(line('A',1)[1].value,'蓝');assert(retry.disabled);
 line('A',1)[2].click();
 const data=JSON.stringify(board.project());
 at('Close').click();at('Open').click();assert.match(title.textContent,/备 1\/1/);
 at('Close').click();await board.importFile({text:async()=>data});at('Open').click();
 assert.match(title.textContent,/主 0\/2 · 备 0\/1/);
 expand();assert.equal(line('A',1)[1].value,'');
 at('Close').click();
});

test('Export refuses missing tiles and manual retry only reloads visible failures or stalls',async()=>{
 const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,new Elem());return nodes.get(id)};
 const retry=el('#retryMap'),frames=[],timers=new Map(),log=[],downloads=[],requests=[],listeners=[];
 let now=0,sequence=0,rect={width:1140,height:880};
 el('#loadingState').lastElementChild=new Elem();
 el('#canvasWrap').getBoundingClientRect=()=>rect;
 const env={...w,document:{...w.document,hidden:false,querySelector:el,getElementById:s=>el('#'+s),
   createElement:()=>Object.assign(new Elem(),{toBlob:done=>done('png')}),
   addEventListener:(key,fn)=>{if(key==='visibilitychange')listeners.push(fn)}},
   Image:class{constructor(){requests.push(this)}},Date:class extends Date{static now(){return now}},
   setTimeout(fn,ms){timers.set(++sequence,{fn,at:now+ms});return sequence},
   clearTimeout:id=>timers.delete(id),requestAnimationFrame:fn=>frames.push(fn)};
 env.window=env;
 const src=load('app.js').replace('}init();',`}
current='pc';mode='king';view={x:0,y:0,scale:3,fit:1};
download=()=>downloads.push('ok');draw=()=>{};toast=s=>log.push(s);
floorImage=()=>null;currentPois=()=>[];objects=()=>[];scopeDescription=()=>'S1';
window.probe={png,renderMap,retryMap,range,updateFloorRetry,
 tile:(x,y)=>tile(MAPS.find(m=>m.id===current),x,y),move:x=>view.x=x,
 snapshot:()=>JSON.stringify([view,project])};
`);
 Object.assign(env,{log,downloads});vm.runInNewContext(src,env,{filename:'app.js'});
 const p=env.probe;
 function flush(){
   assert.equal(frames.length,1);frames.shift()();
 }
 function advance(ms){
   now+=ms;
   for(const [id,t] of [...timers])if(t.at<=now){timers.delete(id);t.fn()}
 }
 const initial=p.snapshot();
 p.renderMap();assert.equal(requests.length,4);assert.equal(timers.size,1);
 const failed=p.tile(1,1),untouched=p.tile(0,0),exporting=p.png();
 for(let i=0;i<3;i++)requests[i].onload();
 failed.image.onerror();flush();await exporting;
 assert.equal(downloads.length,0);assert.match(log.at(-1),/底图不完整/);
 assert(!retry.hidden);assert.match(retry.textContent,/缺 1 块/);assert.equal(timers.size,0);
 const outside=p.tile(5,0);outside.image.onerror();
 p.retryMap();flush();
 assert.equal(requests.length,6);assert.equal(p.tile(0,0),untouched);
 assert.equal(p.tile(5,0),outside);assert.notEqual(p.tile(1,1),failed);
 assert.match(p.tile(1,1).image.src,/\.jpg\?retry=/);assert(!untouched.image.src.includes('?'));
 p.tile(1,1).image.onload();flush();assert(retry.hidden);
 await p.png();assert.equal(downloads.length,1);assert.equal(timers.size,0);
 assert.equal(requests.length,6);assert.equal(p.snapshot(),initial);

 // A tile just touching the right or bottom edge is not part of a PNG.
 rect={width:768,height:768};
 assert.equal(p.range(768,768).maxX,0);assert.equal(p.range(768,768).maxY,0);
 p.move(-2*768);p.renderMap();assert.equal(requests.length,7);
 const stalled=p.tile(2,0),late=stalled.image.onload,waiting=p.png();
 env.document.hidden=true;advance(12000);await waiting;
 assert.equal(downloads.length,1);assert.equal(frames.length,0);
 env.document.hidden=false;listeners.forEach(fn=>fn());flush();
 assert(!retry.hidden);assert.equal(timers.size,0);
 await p.png();assert.equal(timers.size,0);assert.equal(downloads.length,1);
 advance(60000);assert.equal(frames.length,0);assert.equal(requests.length,7);
 p.retryMap();flush();assert.equal(requests.length,8);
 late();assert.equal(frames.length,0);assert.equal((await stalled.promise).state,'error');
 const next=p.tile(2,0);assert.equal(next.state,'loading');
 const active=p.png();p.move(0);next.image.onload();flush();await active;
 assert.match(log.at(-1),/视图已切换/);assert.equal(downloads.length,1);
 await p.png();assert.equal(downloads.length,2);assert.equal(requests.length,8);
 const floor={status:'loading'};p.updateFloorRetry(floor);p.updateFloorRetry(floor);
 assert.equal(timers.size,1);advance(12000);assert(!el('#retryFloor').hidden);
 floor.status='ready';p.updateFloorRetry(floor);assert(el('#retryFloor').hidden);
 p.updateFloorRetry({status:'error'});assert(!el('#retryFloor').hidden);
 p.updateFloorRetry(null);assert(el('#retryFloor').hidden);assert.equal(timers.size,0);
});

test('Late tiles settle without repainting old views or annotations',async()=>{
 const frames=[],loading=new Elem();
 loading.lastElementChild=new Elem();
 const env={...w,document:{...w.document,querySelector:s=>s==='#loadingState'?loading:get(s)},
   requestAnimationFrame:f=>frames.push(f)};
 env.window=env;
 const src=load('app.js').replace('}init();',`}
// Drive one visible tile at a time. Exports use a separate context.
current="pc";mode="king";view={scale:8,x:0,y:0,fit:1};
let draws=0,bases=0;
draw=()=>draws++;
const base=renderMap;
renderMap=()=>{bases++;base()};
window.probe={at:(id,x)=>{current=id;view.x=-x*TILE*view.scale;queue()},
  tile:(id,x)=>tile(MAPS.find(m=>m.id===id),x,0),exportTo:c=>base(c,1140,880),
  requestPaint,counts:()=>[bases,draws].join('/')};`);
 vm.runInNewContext(src,env,{filename:'app.js'});
 const p=env.probe;
 function flush(counts){
  assert.equal(frames.length,1,'one animation frame per batch');
  frames.shift()();
  assert.equal(p.counts(),counts,'base/annotation render counts');
 }
 p.at('pc',0);flush('1/1');
 const first=p.tile('pc',0);
 p.at('ljd',0);flush('2/2');
 const old=p.tile('ljd',0);
 p.at('ljd',1);flush('3/3');
 const live=p.tile('ljd',1),offscreen=p.tile('ljd',2);
 p.exportTo(Object.create(ctx));
 first.image.onload();old.image.onerror();offscreen.image.onload();
 assert.equal((await first.promise).state,'ready');
 assert.equal((await old.promise).state,'error');
 assert.equal((await offscreen.promise).state,'ready');
 assert.equal(frames.length,0,'old map, panned and export-only tiles stay quiet');
 live.image.onload();flush('4/3');
 assert.equal((await live.promise).state,'ready');
 p.at('pc',0);flush('5/4');
 assert.equal(p.tile('pc',0),first,'revisit uses cached bitmap');
 p.at('pc',1);flush('6/5');
 p.tile('pc',1).image.onerror();flush('7/5');
 assert.match(loading.lastElementChild.textContent,/无法读取底图/);
 p.at('pc',2);flush('8/6');
 p.requestPaint();p.tile('pc',2).image.onload();p.requestPaint();flush('9/7');
 p.requestPaint();p.requestPaint();flush('9/8');
 p.requestPaint();p.at('ljd',1);flush('10/9');
 assert.equal(frames.length,0);
});

test('Hidden boards defer live canvas work, keep the latest state and allow explicit exports',()=>{
 const frames=[],listeners=[];
 const context=()=>{
   const c=Object.create(ctx);
   let paints=0;
   c.clearRect=()=>paints++;
   c.count=()=>paints;
   return c;
 };
 const map=context(),ink=context(),out=context();
 const elements=new Map(),el=s=>{
   if(!elements.has(s))elements.set(s,new Elem());
   return elements.get(s);
 };
 el('#loadingState').lastElementChild=new Elem();
 el('#mapCanvas').getContext=()=>map;
 el('#drawCanvas').getContext=()=>ink;
 const env={...w,document:{...w.document,hidden:false,querySelector:el,getElementById:s=>el('#'+s),
    addEventListener:(key,fn)=>{if(key==='visibilitychange')listeners.push(fn)}},
    localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},
    requestAnimationFrame:fn=>frames.push(fn)};
 env.window=env;
 const src=load('app.js').replace('}init();',`}
current=project.currentMap='pc';mode=project.mode='king';
view={scale:8,x:0,y:0,fit:1};
window.probe={queue,draw,requestPaint,total:()=>project.drawings.pc.length,
 load:()=>loadPois(current),tile:x=>tile(MAPS[0],x,0),exportTo:c=>{renderMap(c,1140,880);draw(c,1140,880)}};
`);
 vm.runInNewContext(src,env,{filename:'app.js'});
 const p=env.probe;
 const hide=hidden=>{env.document.hidden=hidden;listeners.forEach(fn=>fn())};
 function flush(){
   assert.equal(frames.length,1,'one frame for all deferred work');
   frames.shift()();
 }
 p.queue();hide(true);flush();
 for(let i=0;i<20;i++){p.requestPaint();p.draw();p.queue()}
 p.tile(0).image.onload();p.load();
 if(env.DeltaMapAPI){
   for(let i=0;i<10;i++)env.DeltaMapAPI.applyOperation({type:'object.upsert',payload:{
     mapId:'pc',object:{id:'remote-'+i,type:'arrow',color:'#ddd',width:3,points:[{x:1,y:2},{x:30,y:40}]}
   }});
   assert.equal(p.total(),10,'hidden clients still accept operations');
 }
 const before=[map.count(),ink.count(),frames.length];
 p.exportTo(out);
 assert.equal(out.count(),2,'exports can finish while the page is hidden');
 assert.deepEqual(before,[0,0,0],'no live base or overlay paints while hidden');
 hide(false);flush();
 assert.deepEqual([map.count(),ink.count()],[1,1]);
 hide(true);hide(false);assert.equal(frames.length,0,'a clean board remains idle');
 hide(true);p.draw();p.requestPaint();hide(false);flush();
 assert.deepEqual([map.count(),ink.count()],[1,2],'annotation-only update skips the base');
 if(env.DeltaMapAPI){
   for(let i=0;i<10;i++)env.DeltaMapAPI.applyOperation({type:'object.delete',payload:{mapId:'pc',id:'remote-'+i}});
   assert.equal(p.total(),0);
   assert.equal(ink.count(),2,'a burst of edits waits for the next paint');
   flush();assert.deepEqual([map.count(),ink.count()],[1,3]);
 }
});
