'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const win={};win.window=win;
const lib=['field-scenes.js','squads.js','assets/prep.js','tactics.js'];
for(const file of lib)vm.runInNewContext(read(file),win,{filename:file});
const {Prep:P,Squads:S,FieldScenes:F,Tactics:T}=win;
const base=()=>({drawings:{dc:[{points:[{x:1,y:2}]}]},callouts:{dc:[{name:'北口'}]},squads:{dc:[{id:'old',scope:{mode:'king',stage:2,floor:'dc-b1'},squad:'A队',status:'done'}]}});
test('Old files stay on the common board and import only valid per-map selections',()=>{
  const p=base();P.hydrate(p);
  assert.equal(Object.keys(p.playbooks).length,0);
  P.hydrate(p,{playbooks:{'dc:king':'attack','dc:attack':'unknown','xyz:king':'defense','dc:occupy:bad':'attack'},lineup:{text:'A队 小王'}});
  assert.equal(JSON.stringify(p.playbooks),'{"dc:king":"attack"}');
  assert.equal(p.lineup.text,'A队 小王');
  assert(F.visible(p.drawings.dc[0],{mode:'king'}));
  assert(!F.visible(p.drawings.dc[0],{mode:'king',plan:'attack'}));
  assert(!F.visible({scope:{plan:'attack',mode:'king',stage:2}},{mode:'king',plan:'attack',stage:1}));
  assert.notEqual(S.scopeOf({plan:'attack'}),S.scopeOf({plan:'attackAlt'}));
});
test('Copy one plan across floors with fresh IDs, protect filled slots and reset orders',()=>{
  const p=base();P.hydrate(p);
  const other={scope:{mode:'attack',stage:1}};
  p.drawings.dc.push(other);
  let n=0;const uid=()=>String(++n);
  assert.equal(P.duplicate(p,'dc','king','','attack',uid),3);
  assert.equal(P.duplicate(p,'dc','king','','attack',uid),0);
  assert.equal(P.duplicate(p,'dc','king','attack','defenseAlt',uid),3);
  const o=p.drawings.dc.at(-1);
  assert.equal(o.id,'4');
  o.points[0].x=20;
  assert.equal(p.drawings.dc[0].points[0].x,1);
  assert(!F.visible(o,{mode:'king',plan:'attack'},true));
  assert(!F.visible(o,{mode:'attack',plan:'defenseAlt'}));
  const card=p.squads.dc.at(-1);
  assert.equal(card.status,'todo');assert.equal(p.squads.dc[0].status,'done');
  assert(F.visible(card,{mode:'king',plan:'defenseAlt',stage:2,floor:'dc-b1'}));
  assert.equal(P.duplicate(p,'dc','king','defense','',uid),0);
});
test('Parse flexible squads and distinguish substitutes, staff, duplicates and overflows',()=>{
  const r=P.roster('A队 小李，Tom、山竹\nB队：tom  小陈\n教练 小王\n替补 老周、小李\n坏行');
  assert.equal(r.players.size,4);assert.equal(r.bench.length,2);assert.equal(r.staff.length,1);
  assert.equal(r.issues.length,3);
  assert(P.roster('A队 '+Array.from({length:21},(_,i)=>'P'+i).join(' ')).issues[0].includes('20'));
  assert.equal(P.roster(' \n:，').issues.length,1);
});
function flipFixture(){
  const stage=2,mode='king',id='dc',cards=[];
  const s={stage,mode,id,plan:'attackAlt',floor:'dc-b1',event:'before',shared:true,
    project:{squads:{dc:cards},drawings:{dc:[]},callouts:{dc:[]}}};
  function add(plan,team,overrides={},scope={}){
    const c={id:String(cards.length),squad:team,task:'守北口',objective:'B1',
      ...overrides,scope:{mode,stage,plan,...scope}};
    cards.push(c);return c;
  }
  return {s,add};
}

test('Flip preview compares signals and both ends of a handoff, independent of card ids',()=>{
  const {s,add}=flipFixture();
  add('attackAlt','A队',{signal:'桥通',relief:'@C队 接北门'});
  add('defense','A队',{signal:'北门开',relief:'@D队 接北门'});
  add('attackAlt','B队',{objective:'B2'});add('defense','B队',{objective:'B2'});
  const frozen=JSON.stringify(s);
  const result=P.flipPreview(s);
  assert.equal(result.target,'defense');assert.equal(result.count,2);
  assert.deepEqual([...result.changes].map(c=>c.team),['A','C','D']);
  const [owner,old,next]=result.changes;
  assert.match(owner.before.join(),/桥通.*C队/);assert.match(owner.after.join(),/北门开.*D队/);
  assert.match(old.before.join(),/接替 A队.*B1.*桥通/);assert(!old.after.length);
  assert.match(next.after.join(),/接替 A队.*B1.*北门开/);assert(!next.before.length);
  assert.equal(JSON.stringify(s),frozen);
  assert.equal(P.flipPreview({...s,plan:'defenseAlt'}).target,'attack');
  assert.equal(P.flipPreview({...s,plan:''}),null);
  assert.equal(P.flipPreview({...s,mode:'occupy'}),null);
});

test('Flip preview compares only current visible orders and never assumes an empty view cancels a squad',()=>{
  const {s,add}=flipFixture();
  add(s.plan,'A队');
  assert.equal(P.flipPreview(s).reason,'empty');
  s.project.drawings.dc.push({scope:{mode:'king',plan:'defense'}});
  assert.equal(P.flipPreview(s).reason,'noTasks');
  add('defenseAlt','E队');
  add('defense','B队',{status:'done'});
  add('defense','B队',{},{stage:3});
  add('defense','B队',{},{event:'after'});
  add('defense','B队',{},{floor:'dc-b2'});
  add('defense','B队',{},{mode:'attack'});
  s.project.squads.pc=[{squad:'B队',scope:{mode:'king',plan:'defense'}}];
  const noOrders=P.flipPreview(s);
  assert.equal(noOrders.reason,'outOfView');assert.equal(noOrders.count,0);
  assert.equal(noOrders.changes.length,0);
  add('defense','',{task:'待分配'});
  assert.equal(P.flipPreview(s).reason,'unassigned');
  assert.equal(P.flipPreview(s).unassigned,1);
  add('defense','D队',{},{floor:'dc-b1',event:'before'});
  s.shared=false;
  const scoped=P.flipPreview(s);
  assert.equal(scoped.count,1);assert.equal(scoped.unassigned,0);
  assert.deepEqual([...scoped.changes].map(c=>c.team),['D']);
});

test('Flip preview ignores order and ids, keeps multiplicity, and labels mixed stages',()=>{
  const {s,add}=flipFixture();
  s.stage=0;
  add(s.plan,'A队');add(s.plan,'A队',{objective:'B2'});add(s.plan,'A队',{objective:'B2'});
  add('defense','A队',{objective:'B2'});add('defense','A队');
  const [diff]=P.flipPreview(s).changes;
  assert.equal(diff.before.length,1);assert.equal(diff.after.length,0);
  assert.match(diff.before[0],/\[S2\].*B2/);
  const c=add('defense','A队',{objective:'B2'});
  assert.equal(P.flipPreview(s).changes.length,0);
  c.scope.stage=3;
  const [moved]=P.flipPreview(s).changes;
  assert.match(moved.before[0],/\[S2\].*B2/);assert.match(moved.after[0],/\[S3\].*B2/);
});

test('Stage orders distinguish assigned squads, relief and deliberately empty objectives',()=>{
  const goals=[{name:'据点 B1'},{name:'据点B2'}];
  const a={squad:'A队',task:'守楼梯',objective:'b1',signal:'收到蓝灯',relief:'@C队 西门'};
  const s={mode:'king',stage:2,goals,cards:[a,{...a,squad:'a小队',role:'支援',relief:'主动放点'},
    {...a,objective:'B2',squad:'B队',status:'done'},{...a,squad:'D队',objective:'机动'}]};
  const orig=JSON.stringify(s);
  const first=P.pointOrders(s);
  assert.equal(first.summary,'本阶段分工 · B1 A队 / B2 未列队');
  assert.match(first.text,/守楼梯 · 转点口令 收到蓝灯 · 接替 C队 西门/);
  assert.match(first.text,/支援.*主动放点/);
  assert.match(first.text,/B2\n当前范围无未完成任务/);
  assert(!first.text.includes('D队'));assert.equal(JSON.stringify(s),orig);
  s.cards.push({objective:'B2',task:'查侧门',squad:''});
  assert.match(P.pointOrders(s).text,/B2\n未分队 · 查侧门/);
  assert.equal(P.pointOrders(s).summary,first.summary);
  s.cards.push({objective:'B2',squad:'C队',task:'封门'});
  assert.equal(P.pointOrders(s).summary,'本阶段分工 · B1 A队 / B2 C队');
  s.goals.push({name:'据点 B3'});
  assert.match(P.pointOrders(s).summary,/B3 未列队$/);
  assert.equal(P.pointOrders({...s,stage:0}),null);
  assert.equal(P.pointOrders({...s,mode:'attack'}),null);
  assert.equal(P.pointOrders({...s,mode:'occupy'}),null);
  assert.equal(P.pointOrders({...s,goals:[goals[0]]}),null);
  assert.equal(P.pointOrders({...s,goals:[...goals,goals[0]]}),null);
  assert.equal(P.pointOrders({...s,goals:[{name:''},goals[0]]}),null);
});

test('Stage orders match the bundled King stages without assuming a two-point limit',()=>{
  const maps={};
  vm.runInNewContext(read('assets/data/king-maps.js'),{window:maps});
  let single=0,double=0,triple=0;
  for(const [name,stages] of Object.entries(maps.KingMaps)){
    for(const [i,data] of stages.entries()){
      const goals=data.objectives,info=P.pointOrders({mode:'king',stage:i+1,goals});
      if(goals.length===1){single++;assert.equal(info,null);continue}
      if(goals.length===2)double++;
      if(goals.length===3)triple++;
      assert(info,name+' S'+(i+1));
      for(const p of goals)assert(info.summary.includes(p.name.replace(/^据点\s*/,'')+' 未列队'));
    }
  }
  assert(single&&double&&triple);
});

test('Scoped roles and friendly arrows inform checks, enemies and completed tasks do not count',()=>{
  const goals=[{x:300,y:100,name:'据点B1',category:'objective'},{x:800,y:500,name:'据点B2',category:'objective'}];
  const arrows=goals.map((p,i)=>({team:i?'friendly':'enemy',type:'arrow',points:[{x:1,y:1},p]}));
  const analyze=items=>T.analyze({mode:'king',stage:2,meters:[1100,1150],pois:items,objects:arrows}).targets;
  const targets=analyze(goals);
  assert.equal(targets.join(','),'据点B2');
  assert.equal(analyze([goals[1]]).join(','),'据点B2');
  assert.equal(analyze([goals[0]]).length,0);
  const c={objective:'B2',squad:'A小队',signal:'B1 已接防',role:'留守',status:'todo'};
  const options={targets,stage:2,goals,cards:[{...c,status:'done'}],text:'A队 小周'};
  assert(P.checks(options)[0].title.includes('待分配'));
  options.cards.push(c);assert(P.checks(options)[0].title.includes('接替'));
  c.relief='C队补';assert.equal(P.checks(options).length,0);
  options.cards.push({...c,objective:'B1',squad:'A队'});assert(P.checks(options)[0].title.includes('顺序'));
  assert.equal(P.checks({...options,stage:0}).length,0);
  assert.equal(P.checks({...options,text:'B队 小周'}).filter(x=>x.title.includes('首发')).length,1);
  assert(P.brief({title:'断层',cards:[{...c,task:'推进'},{...c,task:'已做',status:'done'}]},'A队 小周').includes('推进'));
});
test('Squad briefs keep signals and relief, excluding other members and closed orders',()=>{
  const cards=[{squad:'A小队',task:'守 B1',signal:'到位',relief:'C队'},{squad:'B队',task:'去 B2'},{squad:'A队',task:'结束',status:'done'}];
  const names='A队 阿青\nB队 老张\n教练 小林\n替补 小许';
  const brief=P.brief({title:'攀升',cards},names,'A');
  for(const term of ['阿青','守 B1','到位','C队'])assert(brief.includes(term));
  for(const term of ['老张','小林','小许','去 B2','结束'])assert(!brief.includes(term));
  assert(P.brief({title:'攀升',cards},names).includes('小许'));
});
test('Only named relief teams see the handoff, without copying the original task or roster',()=>{
  const text='A队 小王\nB队 蓝\nC队 阿青\nD队 黄\n替补 小朱\n教练 七';
  const a={id:'a',squad:'A队',task:'转向B2西侧',objective:'B1',signal:'等桥头到位',relief:'@C队 接住北门'};
  const b={id:'b',squad:'B队',task:'侦查'};
  const s={title:'攀升',cards:[a,b]},before=JSON.stringify(s);
  const rows=P.teamBriefs(s,text),incoming=P.brief(s,text,'C');
  assert.equal(incoming,rows.get('C').text);
  for(const part of ['阿青','接替 A队','B1','等桥头到位','接住北门'])assert(incoming.includes(part),part);
  for(const part of ['小王','B2','侦查','小朱','教练','没有未完成任务'])assert(!incoming.includes(part),part);
  assert.equal(P.brief(s,text).split('等桥头到位').length,2,'full briefing lists the task once');
  assert(!P.brief(s,text,'B').includes('接替'));
  assert(!P.checks({...s,text}).length);
  assert.equal(JSON.stringify(s),before);
  const swap=P.substitution(text,'阿青','小朱',{squads:{pc:[a,b]}});
  assert.equal(swap.count,1);
  const log=P.copyLog();log.remember('k',rows);
  a.relief='@D队 接住北门';
  const after=P.teamBriefs(s,text);
  for(const id of ['A','C','D'])assert.equal(log.compare('k',after).get(id),'口令');
  assert.equal(log.compare('k',after).get('B'),'');
  assert.equal([...log.withdrawals('k',after).keys()].join(','),'C');
  assert.equal(log.withdrawals('elsewhere',after).size,0);
  assert.notEqual(rows.get('C').version,after.get('C').version);
  assert.match(after.get('C').text,/没有未完成任务/);
  log.remember('k',after,'D');
  assert.equal([...log.withdrawals('k',after).keys()].join(','),'C');
  log.remember('k',after,'C');
  const removed=log.withdrawals('k',after).get('C');
  assert.equal(removed.length,1,'copying the updated C brief alone is not delivery');
  log.notified('k','C',removed);
  assert.equal(log.withdrawals('k',after).size,0);
  a.status='done';
  assert.equal(P.teamBriefs(s,text).get('D').orders.length,0);
  assert.equal([...log.withdrawals('k',P.teamBriefs(s,text)).keys()].join(','),'D');
});
test('Handoff checks flag missing roster, self assignment and conflicting locations',()=>{
  const text='A队 红\nB队 蓝',a={squad:'A队',objective:'据点B1',relief:'C 小队',signal:'到位'};
  const messages=(...cards)=>P.checks({text,cards}).map(w=>w.evidence).join('\n');
  assert.match(messages(a),/C队.*首发/);
  assert.match(messages({...a,relief:'A队'}),/自己接替/);
  assert.match(messages({...a,relief:'@B队',signal:''}),/转点口令/);
  assert.match(messages({...a,relief:'@B队 @C队'}),/未分发/);
  assert.match(messages(a,{...a,objective:'B2'}),/B1、B2/);
  assert(!messages(a,{...a,objective:'B1'}).includes('先后顺序'));
  assert(!messages(a,{...a,objective:'B2',status:'done'}).includes('先后顺序'));
  assert.equal(P.teamBriefs({title:'断层',cards:[a]},text).get('C').orders.length,1);
  assert.equal(P.teamBriefs({title:'断层',cards:[{...a,relief:'A队'}]},text).get('A').orders.length,1);
});
test('Cross-check own and relief tasks only when their stages overlap',()=>{
  const goals=[{name:'据点B2',x:9,y:10},{name:'据点B1',x:91,y:73}];
  const a={squad:'A队',objective:'据点 B1',signal:'换人',relief:'@C队 西门',scope:{stage:2}};
  const c={squad:'c 小队',objective:'B2',point:{x:0,y:22},scope:{stage:2}};
  const b={...a,squad:'B队',objective:'C1',scope:{stage:3}};
  const check=(cards,stage=0)=>P.checks({mode:'king',goals,cards,stage});
  const before=JSON.stringify([a,b,c]);
  assert.equal(check([a,b]).length,0);
  assert.equal(check([c,b]).length,0);
  assert.equal(check([c,b],2).length,0);
  assert.equal(check([a,c],3).length,0);
  const warnings=check([a,b,c]);assert.equal(warnings.length,1);
  assert.match(warnings[0].evidence,/^\[S2\] C 队.*B2.*接替 B1/);
  assert.equal(warnings[0].pins.map(p=>[p.name,p.point.x,p.point.y].join('/')).join(','),'B2/0/22,B1/91/73');
  const [live]=check([c,a],2);assert(live&&!live.evidence.includes('[S2]'));
  assert.equal(check([a,{...c,objective:'b1'}]).length,0);
  assert.equal(check([a,{...c,status:'done'}]).length,0);
  assert.equal(check([{...a,relief:'主动放点'},c]).length,0);
  assert.equal(check([{...a,relief:'C队到位后接防'},c]).length,0);
  assert.equal(check([a,b,{...c,scope:{stage:0}}]).length,2);
  assert.equal(check([{...c,scope:{}},a,b]).length,2);
  assert.equal(check([a,c,{...a,squad:'B队',objective:'B3'}]).length,1,'one warning per team and phase');
  assert.equal(check([a,{...a,squad:'B队',objective:'B2'}])[0].title,'核对多处接替');
  assert.equal(JSON.stringify([a,b,c]),before);
});

test('Last copied version is scoped, per squad and distinct from receipt state',()=>{
  const a={squad:'A队',role:'侦查',task:'守点',signal:'看旗',relief:'C队'};
  const b={squad:'B队',task:'推进'};
  const s={id:'dc',mode:'king',plan:'attack',stage:2,floor:'dc-b1',event:'',shared:true,title:'断层 · 进攻主案',cards:[a,b]};
  const text='A小队 阿青\nB队 阿红\n教练 海风',first=P.teamBriefs(s,text),log=P.copyLog(),key=P.scopeKey(s);
  for(const [id,row] of first){
    assert.equal(row.text,P.brief(s,text,id));
    assert.match(row.version,/^[a-zA-Z0-9-]{1,48}$/);
    assert(!row.text.includes('海风'));
  }
  log.remember(key,first,'A');
  assert.equal(log.compare(key,first).get('A'),'');
  assert.equal(log.compare(key,first).get('B'),'未复制');
  log.remember(key,first);
  a.relief='D队';
  const second=P.teamBriefs(s,text);
  assert.notEqual(second.get('A').version,first.get('A').version);
  assert.equal(second.get('B').version,first.get('B').version);
  assert.equal(log.compare(key,second).get('A'),'口令');
  assert.equal(log.compare(key,second).get('B'),'');
  const changed=log.compare(key,P.teamBriefs(s,text.replace('阿红','小周')));
  assert.equal(changed.get('B'),'名单');
  for(const param of [{id:'yz'},{mode:'attack'},{plan:'attackAlt'},{stage:3},{floor:''},{event:'after'},{shared:false}]){
    assert.equal(log.compare(P.scopeKey({...s,...param}),second).get('A'),'未复制');
  }
  a.status='done';
  assert.equal(log.compare(key,P.teamBriefs(s,text)).get('A'),'口令');
  assert.equal(log.compare(key,P.teamBriefs(s,'B队 阿红')).get('A'),'移除');
  log.remember(key,second,'A');
  assert.equal(log.compare(key,second).get('A'),'');
  for(let i=0;i<40;i++)log.remember('other'+i,first);
  assert.equal(log.compare(key,first).get('A'),'未复制');
});
test('Substitutions preserve separators and shared coaching duties, and flag written orders on any map',()=>{
  const text='A队：小林， 老王\r\n  B队\tAlex\n教练 小林\n替补 小马、Lee';
  const project={squads:{dc:[
    {squad:'A队',task:'小林开车',scope:{plan:'attack',stage:1}},
    {squad:'A小队',signal:'小林已到',status:'done'}],
    hdz:[{squad:'B队',relief:'先看地图'.repeat(16)+'小林接替',scope:{mode:'king',plan:'defense',stage:3}}]}};
  const initial=JSON.stringify(project);
  const swap=P.substitution(text,'小林','Lee',project,[{id:'dc',name:'断层'},{id:'hdz',name:'风暴眼'}]);
  assert.equal(swap.text,'A队：Lee， 老王\r\n  B队\tAlex\n教练 小林\n替补 小马、小林');
  assert.equal(swap.count,1);assert.equal(swap.mentions.length,2);
  assert.match(swap.mentions[1],/风暴眼.*胜者为王.*防守主案.*小林/);
  assert.equal(JSON.stringify(project),initial);
  assert.equal(P.roster(swap.text).players.size,3);
  assert(P.substitution('A队 abc\n替补 DEF def','abc','DEF').error);
  assert(P.substitution(text,'老王','不存在').error);
  assert(P.substitution(text+'\nC队 alex','小林','Lee').error);
  assert(P.substitution(text,'A队','小马').error);
});
test('Round journal keeps both sides on the same map and never infers a series winner',()=>{
  const maps=[{id:'dc',name:'断层'},{id:'ljd',name:'临界点'}];
  const rows=[
    ['dc','attack','win'],['dc','defense','win'],
    ['ljd','attackAlt','loss'],['ljd','defense','win']
  ].map(([id,plan,result],i)=>P.roundEntry({mode:'king',id,plan},result,i===2?'  B区\n 回拉  ':''));
  const restored=P.readRounds(JSON.stringify(rows),maps);
  assert.equal(P.formatRounds(restored,maps),[
    '第1局 · 断层 · 进攻主案 · 胜','第2局 · 断层 · 防守主案 · 胜',
    '第3局 · 临界点 · 进攻备选 · 负 · B区 回拉','第4局 · 临界点 · 防守主案 · 胜'
  ].join('\n'));
  assert.equal(P.roundEntry({mode:'occupy',id:'dc',plan:'attack'},'win'),null);
  assert.equal(P.roundEntry({mode:'king',id:'dc',plan:''},'loss'),null);
  const current={mode:'king',id:'dc',plan:'defenseAlt'};
  assert.equal(P.roundEntry(current,'constructor'),null);
  assert.equal(P.roundEntry(current,'pending','x'.repeat(200)).note.length,120);
  for(const raw of ['?','{}','[null]',JSON.stringify([{...rows[0],id:'removed'}]),JSON.stringify(Array(41).fill(rows[0]))]){
    assert.throws(()=>P.readRounds(raw,maps));
  }
});
test('HTML and launcher load the same offline scripts in dependency order',()=>{
  const html=read('index.html'),launcher=read(fs.existsSync(path.join(root,'launcher/Program.Pro.cs'))?'launcher/Program.Pro.cs':'launcher/Program.cs');
  for(const f of ['assets/prep.css','assets/prep.js','assets/veto.js','assets/veto.css']){
    assert(html.includes('"'+f+'"'));assert(launcher.includes('"'+f+'"'));
  }
  assert(html.indexOf('"assets/prep.js"')<html.indexOf('"app.js"'));
  for(const [,id] of read('assets/prep.js').matchAll(/get\('(prep\w+|playbook)'\)/g)){
    assert.equal(html.split('id="'+id+'"').length,2,id);
  }
});
test('Issue map links use live card positions or an unambiguous objective in the current view',()=>{
  const goals=[{name:'据点B1',x:71,y:20},{name:'B2',x:33,y:41}];
  const card={squad:'A队',objective:'B1',point:{x:0,y:60},relief:'C队',signal:'接防'};
  const cards=[card,{...card,objective:'据点 B2',point:{x:Infinity,y:0}},{...card,objective:'C1',status:'done'}];
  const checks=()=>P.checks({stage:1,cards,goals});
  assert.equal(checks().length,2);
  for(const warning of checks()){
    assert.equal(warning.pins.map(p=>[p.name,p.point.x,p.point.y].join('/')).join(','),'B1/0/60,B2/33/41');
  }
  goals.push({name:'据点B2',x:42,y:17});
  for(const warning of checks())assert.equal(warning.pins.map(pin=>pin.name).join(','),'B1');
  const [route]=P.checks({stage:1,goals,targets:['B2']});
  assert.match(route.title,/待分配/);assert.equal(route.point,null);
  assert(P.checks({text:'A队 小王\nB队 小王'})[0].editRoster);
});

test('Round review keeps the original scope without copying names or drawings, even beside legacy results',()=>{
  const maps=[{id:'pc',name:'攀升'}];
  const at={stage:5,floor:'ascent-d2-interior',event:'after',shared:false,viewLabel:'S5 · 尖塔坍塌后 · D2 · 仅当前层'};
  const row=P.roundEntry({mode:'king',id:'pc',plan:'defenseAlt',...at,
    text:'A队 不分享',project:{drawings:{pc:['private']}}},'loss','06:32 回到 D2');
  const legacy={id:'pc',plan:'attack',result:'win',note:''};
  const stored=JSON.stringify([legacy,row]);
  assert(!stored.includes('不分享')&&!stored.includes('private'));
  const rows=P.readRounds(stored,maps);
  assert(!Object.hasOwn(rows[0],'at'));
  assert.deepEqual({...rows[1].at},at);
  assert.match(P.formatRounds(rows,maps),/第2局 · 攀升 · 防守备选 · 负 · 记局视图 S5.*尖塔坍塌后.*06:32 回到 D2/);
  for(const invalid of [null,{stage:-1},{stage:2.5},{stage:Infinity},{event:'none'},{floor:'../x'},{shared:0},{viewLabel:'多行\n文本'}]){
    const json=JSON.stringify([{...row,at:invalid&&{...at,...invalid}}]);
    assert.throws(()=>P.readRounds(json,maps));
  }
});

test('All-stage briefings show each order phase, including a receiving squad and a shared card',()=>{
  const order={squad:'A队',task:'守桥',objective:'B1',relief:'@C队 北门',signal:'见烟',scope:{stage:2}};
  const team='A队 红\nC队 蓝';
  const s={title:'断层 · 全部阶段',stage:0,cards:[{squad:'C队',task:'待命'},order]};
  assert.match(P.brief(s,team),/\[S2\] A队/);
  assert.match(P.brief(s,team,'A'),/\[S2\] A队/);
  const before=P.teamBriefs(s,team).get('C');
  assert.match(before.text,/\[S2\] 接替 A队/);
  assert(!before.text.includes('[S0]'));
  order.scope.stage=3;
  assert.notEqual(P.teamBriefs(s,team).get('C').version,before.version);
  assert(!P.brief({...s,stage:3},team,'C').includes('[S3]'));
});

test('A cancellation only names the withdrawn order, survives recopy, and stays in its local scope',()=>{
  const a={id:'one',squad:'A队',objective:'据点B1',task:'另守东门',signal:'内部口令',relief:'@C队 北门',scope:{stage:2}};
  const b={...a,id:'two',objective:'B2'},s={title:'断层 · 进攻主案',stage:0,cards:[a,b]};
  const text='A队 张三\nC队 甲\nD队 乙',log=P.copyLog(),at=()=>P.teamBriefs(s,text);
  const pending=()=>log.withdrawals('local',at());
  log.remember('local',at(),'A');
  a.relief='D队';assert.equal(pending().size,0,'not copied to C yet');
  a.relief='C队';log.remember('local',at(),'C');
  a.id='new';a.signal='换个转点信号';
  assert.equal(pending().size,0,'same handoff still applies');
  a.scope={stage:0};assert.equal(pending().size,0,'a broader order still covers S2');
  a.scope={stage:2};
  a.relief='D队';log.remember('local',at());
  const items=pending().get('C'),line=P.withdrawalText(s.title,'C',items);
  assert.equal(items.length,1);assert.match(line,/断层.*进攻主案.*C队\n\[S2\] 撤下接替 A队 B1/);
  assert.doesNotMatch(line,/张三|甲|乙|D队|另守东门|转点信号|B2|北门/);
  assert.equal(log.withdrawals('another',at()).size,0);
  b.status='done';log.notified('local','C',items);
  assert.equal(pending().get('C')[0].place,'B2','do not dismiss a later cancellation');
  b.status='todo';assert.equal(pending().size,0,'reinstatement hides the notice');
  b.status='done';assert.equal(pending().size,1);
  for(let i=0;i<40;i++)log.remember('s'+i,at());
  assert.equal(pending().size,0,'same bounded scope history as brief comparison');
});

test('Unassigned legacy orders are visible for review without assigning a phantom squad',()=>{
  const s={title:'断层',cards:[{id:'blank',squad:'',task:'接防',objective:'B2',point:{x:1,y:2}}]};
  const [issue]=P.checks(s);
  assert.equal(issue.title,'任务未分队');assert.equal(issue.point.y,2);
  assert.match(P.brief(s,''),/未分队.*B2.*接防/);
  assert.equal(P.teamBriefs(s,'').size,0);
  s.cards[0].status='done';assert.equal(P.checks(s).length,0);
});
