// A plan is a scope on existing objects. Switching never duplicates the whole project.
(() => {
  'use strict';
  const names={attack:'进攻主案',attackAlt:'进攻备选',defense:'防守主案',defenseAlt:'防守备选'};
  const label=id=>Object.hasOwn(names,id)?names[id]:'通用画板';
  const side=id=>id?.startsWith('attack')?'attack':id?.startsWith('defense')?'defense':'';
  function hydrate(target,source=target){
    const books={};
    for(const [key,value] of Object.entries(source.playbooks||{})){
      const [id,mode,...extra]=key.split(':');
      if(!extra.length&&Object.hasOwn(target.drawings,id)&&['occupy','attack','king'].includes(mode)&&
        typeof value==='string'&&Object.hasOwn(names,value))books[key]=value;
    }
    target.playbooks=books;
    target.lineup=typeof source.lineup?.text==='string'&&source.lineup.text.trim()?
      {text:source.lineup.text.slice(0,2000)}:{};
  }
  function inPlan(o,mode,id){
    const scope=o?.scope;
    return (scope?.plan||'')===id&&(!scope?.mode||scope.mode===mode);
  }
  const buckets=['drawings','callouts','squads'];
  function totals(project,map,mode,id){
    return buckets.map(k=>(project[k]?.[map]||[]).filter(o=>inPlan(o,mode,id)).length);
  }
  function duplicate(project,map,mode,from,to,makeId){
    if(!Object.hasOwn(names,to)||from===to||totals(project,map,mode,to).some(Boolean))return 0;
    const additions=buckets.map(k=>(project[k]?.[map]||[]).filter(o=>inPlan(o,mode,from)).map(item=>{
      const copy=JSON.parse(JSON.stringify(item));
      copy.id=makeId();
      copy.scope={...copy.scope,mode,plan:to};
      if(k==='squads')copy.status='todo';
      return copy;
    }));
    const count=additions.reduce((n,a)=>n+a.length,0);
    if(!count)return 0;
    buckets.forEach((k,i)=>{
      if(additions[i].length)(project[k][map]??=[]).push(...additions[i]);
    });
    return count;
  }

  const teamKey=s=>s.trim().replace(/\s*(?:小队|队)$/,'').toUpperCase();
  const pointName=s=>String(s||'').trim().replace(/^据点\s*/,'').toUpperCase();
  // Format: team, then nicknames. Never silently truncate the list to 20.
  function roster(text=''){
    const players=new Map(),squads=new Map(),bench=[],benchIds=new Set(),staff=[],issues=[];
    for(const row of text.split(/\r?\n/)){
      if(!row.trim())continue;
      const [team,...members]=row.trim().split(/[\s,，、:：;；]+/).filter(Boolean);
      const code=team&&teamKey(team);
      if(!code||!members.length){issues.push('缺少队名或成员 · '+row.trim().slice(0,30));continue}
      if(code==='教练'){staff.push(...members);continue}
      if(code==='替补'){
        for(const member of members){
          const id=member.toUpperCase();
          if(benchIds.has(id))issues.push(member+' 重复列为替补');
          else{benchIds.add(id);bench.push(member)}
        }
        continue;
      }
      if(!squads.has(code))squads.set(code,{team,members:[]});
      for(const nick of members){
        const id=nick.toUpperCase();
        if(players.has(id)){
          issues.push(nick+' 重复报名 · '+players.get(id)+' / '+team);continue;
        }
        players.set(id,team);
        squads.get(code).members.push(nick);
      }
    }
    for(const nick of bench)if(players.has(nick.toUpperCase()))issues.push(nick+' 同时列在首发和替补');
    if(players.size>20)issues.push('首发超过 20 人，请调整 '+(players.size-20)+' 个位置');
    return {players,squads,bench,staff,issues};
  }
  // Preserve formatting and never replace a matching nickname in a task, coach or team name.
  function substitution(text,outgoing,incoming,project={},maps=[]){
    const list=roster(text),team=list.players.get(outgoing.toUpperCase());
    if(!team||!list.bench.includes(incoming))return {error:'请选择一名首发和一名替补。'};
    if(list.issues.length)return {error:'请先解决名单中的重复、超员或缺项。'};
    const groupId=teamKey(team),needle=outgoing.toUpperCase();
    let starters=0,subs=0;
    const result=text.replace(/[^\r\n]+/g,row=>{
      let group;
      return row.replace(/[^\s,，、:：;；]+/g,word=>{
        if(group===undefined){group=teamKey(word);return word}
        if(group==='替补'&&word===incoming){subs++;return outgoing}
        if(group===groupId&&word===outgoing){starters++;return incoming}
        return word;
      });
    });
    if(starters!==1||subs!==1)return {error:'名单已变动，请重新选择。'};
    const mentions=[],titles=new Map(maps.map(m=>[m.id,m.name]));
    let count=0;
    for(const [map,cards] of Object.entries(project.squads||{})){
      if(!Array.isArray(cards))continue;
      for(const c of cards){
        if(!c||c.status==='done')continue;
        const scope=c.scope||{};
        if(teamKey(c.squad||'')===groupId||Squads.handoff(c)?.id===groupId)count++;
        const field=['alias','role','task','signal','relief'].find(k=>
          String(c[k]||'').toUpperCase().includes(needle));
        if(!field)continue;
        const line=String(c[field]),start=Math.max(0,line.toUpperCase().indexOf(needle)-20);
        const excerpt=(start?'…':'')+line.slice(start,start+60)+(line.length>start+60?'…':'');
        const mode={attack:'攻防',king:'胜者为王',occupy:'占领'}[scope.mode];
        mentions.push([titles.get(map)||map,mode,label(scope.plan),scope.stage?'S'+scope.stage:'',
          c.squad,c.objective,excerpt].filter(Boolean).join(' · '));
      }
    }
    return {text:result,team,count,mentions};
  }
  // Render only the current stage's visible orders. A marker or route never assigns a team.
  function pointOrders({mode,stage,goals=[],cards=[]}){
    if(mode!=='king'||!(stage>0))return null;
    const rows=new Map();
    for(const goal of goals){
      const name=pointName(goal.name);
      if(!/^[A-Z]\d*$/.test(name)||rows.has(name))return null;
      rows.set(name,{teams:new Map(),lines:[]});
    }
    if(rows.size<2)return null;
    for(const card of cards){
      if(card.status==='done')continue;
      const row=rows.get(pointName(card.objective));
      if(!row)continue;
      const key=teamKey(card.squad||'');
      if(key&&!row.teams.has(key))row.teams.set(key,card.squad.trim());
      const link=key&&Squads.handoff(card);
      const relief=link&&link.owner!==link.id?
        ['接替 '+link.id+'队',link.note].filter(Boolean).join(' '):
        card.relief&&'接替安排 '+card.relief;
      row.lines.push([key?row.teams.get(key):'未分队',card.role,card.task,
        card.signal&&'转点口令 '+card.signal,relief].filter(Boolean).join(' · '));
    }
    const labels=[],sections=[];
    for(const [name,row] of rows){
      const teams=[...row.teams.values()];
      labels.push(name+' '+(teams.length?teams.join('、'):'未列队'));
      sections.push([name,...(row.lines.length?row.lines:['当前范围无未完成任务'])].join('\n'));
    }
    return {summary:'本阶段分工 · '+labels.join(' / '),text:sections.join('\n\n')};
  }
  function showPointOrders(s){
    const box=document.getElementById('prepPoints'),summary=document.getElementById('prepPointsLabel');
    const body=document.getElementById('prepPointsText'),data=pointOrders(s);
    box.hidden=!data;
    if(!data)box.open=false;
    if(summary.textContent!==(data?.summary||''))summary.textContent=data?.summary||'';
    if(body.textContent!==(data?.text||''))body.textContent=data?.text||'';
  }
  function checks({text='',cards=[],goals=[],stage=0,targets=[]},team=roster(text)){
    const assigned=new Set(),areas=new Set(),duties=new Map(),warnings=[];
    const coords=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)?{x:p.x,y:p.y}:null;
    // Only use a named objective when the current view has a unique match.
    const byArea=new Map();
    for(const goal of goals){
      const name=pointName(goal.name);
      if(name)byArea.set(name,byArea.has(name)?null:coords(goal));
    }
    function locate(map,area,point){
      if(!map.get(area))map.set(area,point);
    }
    function duty(id,at){
      if(!duties.has(id))duties.set(id,new Map());
      const stages=duties.get(id);
      if(!stages.has(at))stages.set(at,{own:new Map(),relief:new Map()});
      return stages.get(at);
    }
    function add(title,evidence,action,point,places){
      const pins=[];
      if(places)for(const [name,p] of places)if(p)pins.push({name,point:p});
      warnings.push({title,evidence,action,point:point||null,pins});
    }
    for(const issue of team.issues)warnings.push({title:'核对首发名单',evidence:issue,
      action:'打开「备赛」调整队伍或替补。',editRoster:true,point:null,pins:[]});
    for(const card of cards){
      if(card.status==='done')continue;
      const at=Number.isSafeInteger(card.scope?.stage)&&card.scope.stage>0?card.scope.stage:0;
      if(stage&&at&&stage!==at)continue;
      const key=teamKey(card.squad||''),area=pointName(card.objective);
      const point=coords(card.point)||byArea.get(area);
      if(!key){
        add('任务未分队',(area||'这张任务卡')+' 未指定执行队。','在「小队」补上队名。',point);
        continue;
      }
      if(!assigned.has(key)){
        assigned.add(key);
        if(team.squads.size&&!team.squads.get(key)?.members.length)
          add('任务缺少首发队员',card.squad+' 有任务，首发名单中没有对应队员。','核对小队名称，或在「备赛」补齐名单。',point);
      }
      if(area){
        locate(duty(key,stage||at).own,area,point);
        areas.add(area);
      }
      const link=Squads.handoff(card);
      if(link){
        const id=link.id,who=id+'队',where=area?' 在 '+area:'';
        if(link.owner===id){
          add('核对接替小队',card.squad+where+' 指定自己接替，请核对。','检查接替安排。',point);
        }else{
          if(team.squads.size&&!team.squads.get(id)?.members.length)
            add('接替队缺少首发队员',card.squad+where+' 交给 '+who+'，首发名单中没有该队。','核对接替代号。',point);
          if(!card.signal?.trim()||!area)
            add('核对交接条件',card.squad+' 交给 '+who+'，请补齐地点和转点口令。','在原队任务中填写。',point);
          if(area)locate(duty(id,stage||at).relief,area,point);
        }
      }else if(/^[@＠]/.test(card.relief?.trim()||'')){
        add('接替队未识别',card.squad+' 的接替安排未分发，请用 @C队 加空格和说明，只指定一队。','核对队名和格式。',point);
      }
      if(card.signal&&!card.relief&&/留守|驻守|接防|守点/.test(card.role+' '+card.task))
        add('确认离点后谁接替',card.squad+' 有转点信号，未填写接替安排。','在任务卡补接替队，主动放点可写明放弃。',point);
    }
    // In the overview, compare each team's orders only within overlapping stages.
    // A card without a stage also applies alongside that team's staged orders.
    for(const [id,byStage] of duties){
      const common=byStage.get(0);
      for(const [at,bucket] of byStage){
        const {own,relief}=bucket;
        if(at&&common){
          for(const [area,point] of common.own)locate(own,area,point);
          for(const [area,point] of common.relief)locate(relief,area,point);
        }
        const prefix=(!stage&&at?'[S'+at+'] ':'')+id+' 队';
        const ownNames=[...own.keys()],reliefNames=[...relief.keys()];
        const places=new Map(own);
        for(const [area,point] of relief)locate(places,area,point);
        if(places.size<2)continue;
        // Do not repeat a conflict caused entirely by common cards.
        if(at&&common&&ownNames.every(n=>common.own.has(n))&&reliefNames.every(n=>common.relief.has(n)))continue;
        if(own.size&&relief.size){
          add('核对执行和接替顺序',prefix+'在 '+ownNames.join('、')+' 有任务，还要接替 '+reliefNames.join('、')+'。请确认先后顺序。',
            '写清何时转点、谁接原点，或另派接替队。',null,places);
        }else if(relief.size>1){
          add('核对多处接替',prefix+'同时负责接替 '+reliefNames.join('、')+'，请核对先后顺序。','确认触发条件或改派。',null,relief);
        }else if(stage||at){
          add('确认同队的任务顺序',prefix+'同时列在 '+ownNames.join('、')+'。','如果需要依次执行，请写清转点口令和时间。',null,own);
        }
      }
    }
    if(stage){
      for(const name of new Set(targets)){
        if(areas.has(pointName(name)))continue;
        const goal=byArea.get(pointName(name));
        if(byArea.has(pointName(name)))add('进点路线待分配',pointName(name)+' 有己方箭头，当前可见任务中没有执行队。','在「小队」指定负责人，或确认该路线仅作佯攻。',goal);
      }
    }
    return warnings;
  }
  // The overview can contain orders from several phases of the same map.
  function scopedOrder(context,card,line){
    const stage=card.scope?.stage;
    return !context.stage&&Number.isSafeInteger(stage)&&stage>0?'[S'+stage+'] '+line:line;
  }
  function brief(context,text,only=''){
    const list=roster(text);
    if(only)return teamBriefs(context,text,list).get(only)?.text||
      context.title+' · '+only+'队简报\n当前范围没有未完成任务';
    const lines=[context.title+' · 首发 '+list.players.size+'/20'];
    for(const {team,members} of list.squads.values()){
      if(members.length)lines.push(team+' · '+members.join('、'));
    }
    if(list.bench.length)lines.push('替补 · '+list.bench.join('、'));
    if(list.staff.length)lines.push('教练 · '+list.staff.join('、'));
    const cards=context.cards.filter(c=>c.status!=='done');
    for(const c of cards){
      const pending=teamKey(c.squad||'')?'':'[未分队] ';
      lines.push('• '+scopedOrder(context,c,pending+Squads.order(c)));
    }
    if(!cards.length)lines.push('当前范围没有未完成任务');
    return lines.join('\n');
  }
  function handoffLine(c,link){
    return ['接替 '+c.squad,c.objective||'地点待确认',
      c.signal?'原队转点口令 '+c.signal:'转点口令待确认',link.note].filter(Boolean).join('，');
  }
  // A small in-memory comparison log. Never export clipboard history with a tactic.
  function scopeKey(s){
    return JSON.stringify([s.id,s.mode,s.plan||'',s.stage||0,s.floor||'',s.event||'',!!s.shared]);
  }
  function version(text){
    // Short display identifier for equal brief text across clients, not an identity check.
    let a=0x811c9dc5,b=0x9e3779b9;
    for(let i=0;i<text.length;i++){
      const code=text.charCodeAt(i);
      a=Math.imul(a^code,16777619);
      b=Math.imul(b+code,2246822507);
    }
    return [text.length,a>>>0,b>>>0].map(n=>n.toString(36)).join('-');
  }
  function collectOrders(s,rosterTeams=[]){
    const teams=new Map();
    function ensure(id,name){
      if(!teams.has(id))teams.set(id,{name,people:'',orders:[],incoming:[]});
      return teams.get(id);
    }
    for(const [id,item] of rosterTeams)ensure(id,item.team).people=item.members.join('、');
    for(const c of s.cards){
      const id=teamKey(c.squad||'');
      if(!id||c.status==='done')continue;
      ensure(id,c.squad).orders.push(scopedOrder(s,c,Squads.order(c)));
      const link=Squads.handoff(c);
      if(link&&link.id!==id){
        const t=ensure(link.id,link.id+'队');
        t.orders.push(scopedOrder(s,c,handoffLine(c,link)));
        // A copied assignment is identified by its meaning, even when a card is recreated.
        const stage=s.stage||(Number.isSafeInteger(c.scope?.stage)&&c.scope.stage>0?c.scope.stage:0);
        const place=pointName(c.objective);
        t.incoming.push({owner:id,stage,place,key:JSON.stringify([id,stage,place])});
      }
    }
    return teams;
  }
  function teamBriefs(s,text,r=roster(text)){
    const teams=collectOrders(s,r.squads);
    for(const [id,t] of teams){
      const lines=[s.title+' · '+id+'队简报'];
      if(t.people)lines.push(t.name+' · '+t.people);
      if(!t.orders.length)lines.push('当前范围没有未完成任务');
      for(const line of t.orders)lines.push('• '+line);
      t.text=lines.join('\n');
      t.version=version(t.text);
      t.members=version(t.name+'\n'+t.people);
      t.tasks=version(t.orders.join('\n'));
    }
    return teams;
  }
  function copyLog(){
    const saved=new Map(),handoffs=new Map();
    function remember(key,teams,only=''){
      const data=only?new Map(saved.get(key)):new Map();
      const sent=handoffs.get(key)||new Map();
      for(const [id,t] of teams){
        if(only&&id!==only)continue;
        data.set(id,{members:t.members,tasks:t.tasks});
        if(t.incoming.length){
          const items=sent.get(id)||new Map();
          for(const item of t.incoming)items.set(item.key,item);
          sent.set(id,items);
        }
      }
      saved.delete(key);saved.set(key,data);
      if(sent.size)handoffs.set(key,sent);
      if(saved.size>40){
        const oldest=saved.keys().next().value;
        saved.delete(oldest);handoffs.delete(oldest);
      }
    }
    function compare(key,teams){
      const data=saved.get(key),changes=new Map();
      for(const [id,t] of teams){
        const last=data?.get(id),labels=[];
        if(!last)labels.push('未复制');
        else{
          if(last.members!==t.members)labels.push('名单');
          if(last.tasks!==t.tasks)labels.push('口令');
        }
        changes.set(id,labels.join('和'));
      }
      for(const id of data?.keys()||[])if(!teams.has(id))changes.set(id,'移除');
      return changes;
    }
    // Copying an updated plan does not notify a previous recipient.
    function withdrawals(key,teams){
      const notices=new Map();
      for(const [id,sent] of handoffs.get(key)||[]){
        const live=new Set(teams.get(id)?.incoming.map(item=>item.key));
        const removed=Array.from(sent.values()).filter(item=>{
          // A new all-stage instruction still covers a previously named stage.
          return !live.has(item.key)&&!(item.stage&&live.has(JSON.stringify([item.owner,0,item.place])));
        });
        if(removed.length)notices.set(id,removed);
      }
      return notices;
    }
    function notified(key,id,removed){
      const sent=handoffs.get(key),items=sent?.get(id);
      if(!items)return;
      for(const old of removed)items.delete(old.key);
      if(!items.size)sent.delete(id);
      if(!sent.size)handoffs.delete(key);
    }
    return {remember,compare,withdrawals,notified};
  }
  function withdrawalText(title,id,removed){
    if(!removed?.length)return '';
    const lines=[title+' · '+id+'队'];
    for(const {owner,stage,place} of removed){
      lines.push([stage?'[S'+stage+']':'[原通用任务]','撤下接替 '+owner+'队',place||'（原地点未填，请向指挥核对）'].filter(Boolean).join(' '));
    }
    lines.push('请回读，其他任务按最新简报执行。');
    return lines.join('\n');
  }
  // Match the explicit flip button. Both plans are read from the live project,
  // using the same view filters and handoff text as the per-team briefs.
  const flipTarget=plan=>side(plan)==='attack'?'defense':'attack';
  function onlyIn(left,right){
    const available=new Map(),out=[];
    for(const line of right)available.set(line,(available.get(line)||0)+1);
    for(const line of left){
      const n=available.get(line);
      if(n)available.set(line,n-1);
      else out.push(line);
    }
    return out;
  }
  function flipPreview(s){
    if(s.mode!=='king'||!Object.hasOwn(names,s.plan))return null;
    const target=flipTarget(s.plan),cards=s.project.squads?.[s.id]||[];
    const visible=plan=>{
      const scope={...s,plan};
      return cards.filter(c=>c.status!=='done'&&FieldScenes.visible(c,scope,s.shared));
    };
    const incoming=visible(target),count=incoming.length;
    const unassigned=incoming.filter(c=>!teamKey(c.squad||'')).length;
    const result={target,count,unassigned,changes:[],reason:''};
    if(!count){
      const counts=totals(s.project,s.id,s.mode,target);
      result.reason=counts[2]?'outOfView':counts.some(Boolean)?'noTasks':'empty';
      return result;
    }
    if(count===unassigned){result.reason='unassigned';return result}
    const old=collectOrders({stage:s.stage,cards:visible(s.plan)});
    const next=collectOrders({stage:s.stage,cards:incoming});
    for(const team of new Set([...old.keys(),...next.keys()])){
      const left=old.get(team)?.orders||[],right=next.get(team)?.orders||[];
      const before=onlyIn(left,right),after=onlyIn(right,left);
      if(before.length||after.length)result.changes.push({team,before,after});
    }
    return result;
  }
  function flipText(s,mapName){
    const data=flipPreview(s);
    if(!data)return '';
    const {target,count,changes,reason,unassigned}=data;
    const lines=[mapName+' · '+label(s.plan)+' → '+label(target),s.viewLabel];
    const issue={
      empty:'目标方案为空，请先准备另一侧主案。',
      noTasks:'目标方案有标绘或地名，还没有任务卡。',
      outOfView:'目标方案有任务卡，此视图没有未完成任务。请核对阶段、楼层、事件和完成状态。',
      unassigned:'目标任务均未分队，请先指定执行队。'
    }[reason];
    if(issue)lines.push(issue);
    else{
      lines.push('换边后本视图 '+count+' 张未完成任务卡 · '+changes.length+' 队口令变化');
      if(!changes.length)lines.push('已分队的文字口令相同。请核对是否适合换边后沿用。');
      for(const {team,before,after} of changes){
        lines.push('',team+'队');
        for(const line of before)lines.push('  仅当前　'+line);
        for(const line of after)lines.push('  换边后　'+line);
      }
    }
    if(unassigned&&!issue)lines.push('','换边后还有 '+unassigned+' 张未分队任务卡。');
    return lines.join('\n');
  }
  const outcomes={win:'胜',loss:'负',draw:'平',pending:'待定'};
  const matchKey='deltamap-rounds-v1';
  // Store just enough to reopen a view, never a roster, chat, or a drawing snapshot.
  function roundView(s){
    if(!Number.isInteger(s.stage)||s.stage<0||s.stage>99||
       typeof s.floor!=='string'||!/^[a-z0-9_-]{0,96}$/i.test(s.floor)||
       !['','before','after'].includes(s.event)||typeof s.shared!=='boolean'||
       typeof s.viewLabel!=='string'||!s.viewLabel.trim()||s.viewLabel.length>160||/[\r\n]/.test(s.viewLabel))return null;
    const {stage,floor,event,shared,viewLabel}=s;
    return {stage,floor,event,shared,viewLabel};
  }
  function roundEntry(s,result,note){
    if(s.mode!=='king'||!Object.hasOwn(names,s.plan)||!Object.hasOwn(outcomes,result))return null;
    const row={id:s.id,plan:s.plan,result,note:String(note||'').replace(/\s+/g,' ').trim().slice(0,120)};
    const at=roundView(s);
    if(at)row.at=at;
    return row;
  }
  function readRounds(raw,maps){
    const rows=JSON.parse(raw||'[]');
    if(!Array.isArray(rows)||rows.length>40)throw Error('invalid match');
    return rows.map(r=>{
      const row=r&&roundEntry({id:r.id,mode:'king',plan:r.plan},r.result,r.note);
      if(!row||typeof r.plan!=='string'||typeof r.result!=='string'||typeof r.note!=='string'||
        !maps.some(m=>m.id===row.id))throw Error('invalid round');
      if(Object.hasOwn(r,'at')){
        const at=r.at&&roundView(r.at);
        if(!at)throw Error('invalid round view');
        row.at=at;
      }
      return row;
    });
  }
  function formatRounds(rows,maps){
    const titles=new Map(maps.map(m=>[m.id,m.name]));
    return rows.map((r,i)=>[
      '第'+(i+1)+'局',titles.get(r.id),label(r.plan),outcomes[r.result],r.at&&'记局视图 '+r.at.viewLabel,r.note
    ].filter(Boolean).join(' · ')).join('\n');
  }
  // Only the explicit switch changes the shared board. The match log stays local.
  function matchPanel(get,api,close,changed,view){
    const outcome=get('prepOutcome'),note=get('prepNote'),record=get('prepRecord'),flip=get('prepFlip');
    const list=get('prepRoundList'),msg=get('prepRoundMessage'),manual=get('prepRoundText');
    const undo=get('prepUndoRound'),copy=get('prepCopyRounds'),clear=get('prepNewMatch');
    const review=get('prepReview'),pick=get('prepReviewPick'),open=get('prepReviewOpen'),hint=get('prepReviewHint');
    const room=()=>window.DeltaReceipts?.room()||'';
    const key=s=>JSON.stringify([s.id,s.mode,s.plan,room()]);
    let rows=[],raw=null,volatile=false,invalid=false,backup=null,context='',draft=null;
    // Keep only one unfinished entry in this page. An editor may switch the
    // shared map while a coach is still typing about the previous one.
    function captureView(s){
      const at=roundView(s);
      if(!at||s.mode!=='king'||!side(s.plan))return null;
      return {...at,id:s.id,mode:s.mode,plan:s.plan,room:room()};
    }
    function capture(){
      const previous=draft;
      if(!outcome.value&&!note.value.trim())draft=null;
      else if(!draft)draft=captureView(view());
      if(previous===draft)return;
      if(!draft&&(view().mode!=='king'||!side(view().plan)))render();
      else updateTitle();
    }
    outcome.onchange=note.oninput=capture;
    function updateTitle(){
      const s=view(),target=draft||s;
      const valid=target.mode==='king'&&!!side(target.plan);
      const moved=draft&&scopeKey(target)!==scopeKey(s);
      record.textContent=moved?'记原局':'记本局';
      const title=get('prepRoundTitle');
      title.classList.toggle('changed',!!moved);
      title.textContent=valid?
        [moved?'保留开始填写时的视图':'记局视图',api.maps.find(m=>m.id===target.id).name,
          label(target.plan),target.viewLabel].join(' · ')+
          (moved?'。清空本局结果和备注可改记当前画板。':'。')+
          (room()?'换边会切换房间画板。':'换边不会自动记局。')+
          '记局或在此换边会清除本页对应地图的胜者为王载具计时。':
        '请选择胜者为王的进攻或防守方案后再记局。已有记录可复制。';
    }
    function reviewInfo(){
      review.hidden=!rows.length;
      const r=rows[Number(pick.value)];
      const ready=!!r?.at&&api.canReview(r);
      open.disabled=!ready||!api.editable();
      open.textContent=room()?'切换房间画板':'回看画板';
      hint.textContent=!r?'':!r.at?'旧记录没有记局视图，仍可复制文字。':
        !ready?'地图或分层资料已变，请按记录手动核对。':
        !api.editable()?'观察者仅可查看记录。':
        '打开当前项目中的方案，不回滚标绘。'+(room()?'地图、阶段和楼层会同步给全房间。':'');
    }
    pick.onchange=reviewInfo;
    open.onclick=()=>{
      if(open.disabled||!api.editable()||context!==key(api.state()))return;
      if(changed()){msg.textContent='请先保存或还原名单。';return}
      if(outcome.value||note.value.trim()){msg.textContent='请先记本局，或清空结果和复盘。';return}
      const source=rows;
      load();
      if(source!==rows){
        backup=null;render('其他页面已更改记录，请重新选择。');return;
      }
      const r=rows[Number(pick.value)];
      if(!r?.at||!api.canReview(r)){reviewInfo();return}
      close();api.openPlan(r.id,r.plan,r.at);
    };
    function load(){
      if(volatile)return;
      try{
        const next=localStorage.getItem(matchKey);
        if(next===raw)return;
        raw=next;
      }
      catch{volatile=true;return}
      try{rows=readRounds(raw,api.maps);invalid=false}
      catch{invalid=true;rows=[]}
    }
    function save(next){
      if(!volatile){
        try{
          if(localStorage.getItem(matchKey)!==raw){
            load();backup=null;render('记录已在其他页面更改，请核对后重试。');return false;
          }
          const text=JSON.stringify(next);
          localStorage.setItem(matchKey,text);raw=text;
        }catch{volatile=true}
      }
      rows=next;return true;
    }
    const preview=get('prepFlipDetails'),diff=get('prepFlipText');
    function showPreview(){
      const s=view();
      const text=preview.open&&!preview.hidden&&s&&get('prepRounds').open&&get('prepSheet').open?
        flipText(s,api.maps.find(m=>m.id===s.id)?.name||s.id):'';
      if(diff.textContent!==text){diff.textContent=text;diff.scrollTop=0}
    }
    preview.ontoggle=showPreview;
    let displayed;
    function render(message=''){
      const s=view(),valid=s.mode==='king'&&!!side(s.plan);
      const target=flipTarget(s.plan);
      preview.hidden=!valid;
      if(!valid)preview.open=false;
      showPreview();
      updateTitle();
      const counts=valid?totals(s.project,s.id,'king',target):[];
      flip.textContent=valid?'换到'+label(target)+(counts.some(Boolean)?' · 全方案 '+counts[2]+' 张卡':' · 空方案'):'换边';
      flip.disabled=!valid||!api.editable();
      record.disabled=(!valid&&!draft)||invalid||rows.length>=40;
      outcome.disabled=note.disabled=record.disabled;
      if(rows!==displayed){
        list.hidden=!rows.length;
        list.textContent=formatRounds(rows,api.maps);
        pick.replaceChildren(...rows.map((row,i)=>new Option(
          ['第'+(i+1)+'局',api.maps.find(m=>m.id===row.id).name,label(row.plan),row.at?.viewLabel]
            .filter(Boolean).join(' · '),String(i))));
        pick.value=rows.length?String(rows.length-1):'';
        manual.hidden=true;
        displayed=rows;
      }
      reviewInfo();
      undo.disabled=copy.disabled=!rows.length;
      clear.disabled=!rows.length&&!backup;
      clear.textContent=backup?'恢复上场':'新比赛';
      msg.textContent=[message,invalid?'本机对局记录无法读取，已保留原数据。':'',
        volatile?'仅保留到关闭页面，请复制留存。':'',rows.length>=40?'已满 40 局，请先复制再开新比赛。':''].filter(Boolean).join(' ');
    }
    function resetDraft(){draft=null;note.value=outcome.value=''}
    function refresh(){
      const next=key(view());
      if(context!==next){
        if(!draft||draft.room!==room())resetDraft();
        context=next;manual.hidden=true;
      }
      const prev=raw;load();if(prev!==raw)backup=null;
      render();
    }
    record.onclick=()=>{
      if(record.disabled)return;
      const current=api.state();
      if(context!==key(current)){msg.textContent='当前方案已更改，请重新打开备赛。';return}
      const row=roundEntry(draft||current,outcome.value,note.value);
      if(!row){msg.textContent='请选择我方本局结果。';return}
      if(!row.at){msg.textContent='视图信息不完整，请重新选择阶段或楼层。';return}
      if(!save([...rows,row]))return;
      api.finishRound(row.id);
      backup=null;resetDraft();render('已记录第 '+rows.length+' 局。');
      list.scrollTop=list.scrollHeight;
    };
    flip.onclick=()=>{
      if(flip.disabled||!api.editable())return;
      if(changed()){msg.textContent='请先保存或还原名单。';return}
      if(outcome.value||note.value.trim()){msg.textContent='请先记本局，或清空结果和复盘后换边。';return}
      const s=api.state();
      if(s.mode!=='king'||context!==key(s)||!side(s.plan))return;
      api.finishRound(s.id);close();api.choose(flipTarget(s.plan));
    };
    undo.onclick=()=>{
      if(!rows.length||!save(rows.slice(0,-1)))return;
      render('已撤销末局。');
    };
    clear.onclick=()=>{
      if(clear.disabled)return;
      if(outcome.value||note.value.trim()){msg.textContent='请先记本局，或清空结果和复盘。';return}
      const prev=rows;
      if(!save(backup||[]))return;
      backup=prev.length?prev:null;
      render(backup?'已开新比赛。记入第一局前可恢复上场。':'已恢复上场。');
    };
    copy.onclick=async()=>{
      if(!rows.length)return;
      manual.hidden=true;
      const source=rows,text='对局记录 · 我方视角\n'+list.textContent;
      try{
        await navigator.clipboard.writeText(text);
        if(rows===source)msg.textContent='对局记录已复制。';
      }catch{
        if(rows!==source)return;
        manual.hidden=false;manual.value=text;manual.select();msg.textContent='请手动复制选中文本。';
      }
    };
    return {refresh,resetDraft,checkRoom(){
      if(draft&&draft.room!==room())resetDraft();
    }};
  }
  // Manual two-way checks are local to this page. Only build the controls on demand.
  function commsCheck(get){
    const box=get('prepComms'),title=get('prepCommsTitle'),list=get('prepCommsList');
    const note=get('prepCommsNote'),retry=get('prepCommsRetry');
    const contacts=new Map();
    let saved,locked=true,revision=0;
    function reset(){
      contacts.clear();saved=null;locked=true;revision++;
      box.open=false;box.hidden=true;list.replaceChildren();
      title.textContent='联络试音';note.textContent='';retry.disabled=true;
    }
    function summary(){
      let main=0,backup=0,teams=0,pairs=0;
      for(const [key,{members}] of saved.squads){
        if(!members.length)continue;
        const pair=contacts.get(key);
        teams++;if(members.length>1)pairs++;
        if(pair?.[0]?.ok)main++;
        if(pair?.[1]?.ok)backup++;
      }
      title.textContent='联络试音 · 主 '+main+'/'+teams+(pairs?' · 备 '+backup+'/'+pairs:'');
      retry.disabled=!main&&!backup;
    }
    function row(key,{team,members}){
      const group=document.createElement('div'),head=document.createElement('strong');
      head.textContent=team+(members.length===1?' · 单人队':'');group.append(head);
      const pair=contacts.get(key)||[null,null],version=revision;
      const current=()=>!locked&&box.open&&get('prepSheet').open&&revision===version;
      const controls=[];
      function refresh(report=true){
        for(const [i,{pick,mark}] of controls.entries()){
          const entry=pair[i];
          pick.value=entry?.id||'';
          for(const option of pick.options)option.disabled=option.value===pair[1-i]?.id;
          mark.disabled=!entry;
          mark.textContent=entry?.ok?'已互通':'待试音';
          mark.setAttribute('aria-pressed',String(!!entry?.ok));
        }
        if(report)summary();
      }
      for(const [i,role] of ['主','备'].entries()){
        if(i>=members.length)break;
        const line=document.createElement('div'),label=document.createElement('span');
        const pick=document.createElement('select'),mark=document.createElement('button');
        label.textContent=role;line.className='prep-send';mark.type='button';
        pick.setAttribute('aria-label',team+' '+role+'联络人');
        mark.setAttribute('aria-label',team+' '+role+'联络人双向试音');
        pick.add(new Option('选择队员',''));
        for(const name of members)pick.add(new Option(name,name.toUpperCase()));
        pick.onchange=()=>{
          if(!current())return;
          const id=pick.value;
          if(!id)pair[i]=null;
          else if(id!==pair[1-i]?.id&&id!==pair[i]?.id&&members.some(n=>n.toUpperCase()===id)){
            pair[i]={id,ok:false};
          }
          if(pair[0]||pair[1])contacts.set(key,pair);else contacts.delete(key);
          refresh();
        };
        mark.onclick=()=>{
          if(!current()||!pair[i])return;
          pair[i].ok=!pair[i].ok;refresh();
        };
        controls.push({pick,mark});line.append(label,pick,mark);group.append(line);
      }
      refresh(false);list.append(group);
    }
    function draw(){
      revision++;list.replaceChildren();
      if(!saved||locked){
        title.textContent='联络试音';retry.disabled=true;
        note.textContent='请先保存或还原名单，再核对联络人。';return;
      }
      summary();
      note.textContent='指挥报点，队员复述。双方听清后点「待试音」，再点可撤回。只在本页手记，不开麦。单人队只核主联络人。';
      if(box.open)for(const [key,squad] of saved.squads)if(squad.members.length)row(key,squad);
    }
    box.ontoggle=draw;
    retry.onclick=()=>{
      if(!box.open||locked||retry.disabled)return;
      for(const pair of contacts.values())for(const p of pair)if(p)p.ok=false;
      draw();
    };
    function sync(roster,editing){
      saved=roster;locked=editing;box.hidden=!saved.players.size;
      for(const [key,pair] of contacts){
        const members=saved.squads.get(key)?.members||[];
        for(const [i,p] of pair.entries()){
          if(p&&(i>=members.length||!members.some(n=>n.toUpperCase()===p.id)))pair[i]=null;
        }
        if(!pair[0]&&!pair[1])contacts.delete(key);
      }
      draw();
    }
    return {sync,reset};
  }

  // Check-in is a coach's local observation, separate from connection and receipt state.
  function rollCall(get,onBenchChange){
    const comms=commsCheck(get);
    const box=get('prepRoll'),list=get('prepRollList'),bench=get('prepBenchList');
    const summary=get('prepRollSummary'),note=get('prepRollNote'),clear=get('prepRollClear');
    let seen=new Set(),ready=new Set(),previous=null,context=null,saved=null,dirty=false;
    let lastText,renderId=0;
    function reset(){
      comms.reset();
      seen.clear();ready.clear();previous=null;context=null;saved=null;box.open=false;
      renderId++;list.replaceChildren();bench.replaceChildren();box.hidden=true;
    }
    function addRow(parent,team,names,checked){
      if(!names.length)return;
      const row=document.createElement('div'),label=document.createElement('strong'),revision=renderId;
      label.textContent=team;row.append(label);
      for(const nick of names){
        const id=nick.toUpperCase(),button=document.createElement('button');
        button.type='button';button.textContent=nick;
        button.setAttribute('aria-label',team+' '+nick+' 到场');
        button.setAttribute('aria-pressed',String(checked.has(id)));
        button.onclick=()=>{
          if(dirty||revision!==renderId)return;
          previous=null;
          if(checked.has(id))checked.delete(id);else checked.add(id);
          button.setAttribute('aria-pressed',String(checked.has(id)));
          update();
          if(checked===ready)onBenchChange();
        };
        row.append(button);
      }
      parent.append(row);
    }
    function draw(){
      renderId++;list.replaceChildren();bench.replaceChildren();
      clear.disabled=true;
      if(!saved||dirty){
        clear.textContent='重新点名';
        summary.textContent='首发点名 · 仅本页';
        note.textContent='请先保存或还原名单，再按名单点名。';return;
      }
      update();
      note.textContent='手动勾选到场人员。替补上场后需重新点名。仅在本页保留。';
      if(!box.open)return;
      for(const {team,members} of saved.squads.values())addRow(list,team,members,seen);
      addRow(bench,'替补',saved.bench,ready);
    }
    function update(){
      const total=saved.players.size;
      summary.textContent='首发点名 · 已到 '+seen.size+'/'+total+' · 待核 '+(total-seen.size)+
        (saved.bench.length?' · 替补到场 '+ready.size+'/'+saved.bench.length:'');
      clear.disabled=!seen.size&&!ready.size&&!previous;
      clear.textContent=previous?'恢复点名':'重新点名';
    }
    box.ontoggle=draw;
    clear.onclick=()=>{
      if(dirty||!saved||clear.disabled)return;
      if(previous){({seen,ready}=previous);previous=null}
      else{previous={seen,ready};seen=new Set();ready=new Set()}
      draw();onBenchChange();
    };
    function sync(room,text,editing){
      if(context!==room){reset();context=room}
      if(saved&&lastText===text&&dirty===editing)return;
      if(!saved||lastText!==text){
        saved=roster(text);lastText=text;previous=null;
        saved.bench=saved.bench.filter(nick=>!saved.players.has(nick.toUpperCase()));
        const reserves=new Set(saved.bench.map(nick=>nick.toUpperCase()));
        for(const id of seen)if(!saved.players.has(id))seen.delete(id);
        for(const id of ready)if(!reserves.has(id))ready.delete(id);
      }
      dirty=editing;
      box.hidden=!saved.players.size&&!saved.bench.length;
      comms.sync(saved,dirty);
      draw();
    }
    return {sync,reset,available:nick=>!dirty&&ready.has(nick.toUpperCase())};
  }
  function attach(api){
    const get=id=>document.getElementById(id);
    const chooser=get('playbook'),dlg=get('prepSheet'),input=get('prepNames'),dst=get('prepCopyTo');
    const team=get('prepTeam'),notice=get('prepNotice'),backup=get('prepBrief'),save=get('prepSave');
    let baseText='',origin='';
    function options(select,includeCommon){
      select.replaceChildren();
      if(includeCommon)select.add(new Option(label(''),''));
      for(const [id,title] of Object.entries(names))select.add(new Option(title,id));
    }
    options(chooser,true);options(dst,false);
    const key=s=>JSON.stringify([s.id,s.mode,s.plan,room()]);
    const changed=()=>input.value!==baseText;
    let copies=copyLog();
    const copy=get('prepCopy'),preview=get('prepPreview');
    const withdraw=get('prepWithdraw'),recipient=get('prepWithdrawPick'),cancelText=get('prepWithdrawText');
    const cancelCopy=get('prepWithdrawCopy'),done=get('prepWithdrawDone');
    const response=get('prepReceipt'),received=get('prepReceived'),receiptButton=get('prepAcknowledge');
    const room=()=>window.DeltaReceipts?.room()||'';
    const historyKey=s=>JSON.stringify([room(),scopeKey(s)]);
    let pending=false,active=null,view=null,manual=null;
    const attendance=rollCall(get,()=>{
      if(swap.open&&!swap.hidden)populateBench(roster(input.value),true);
      else swapText=null;
    });
    const swap=get('prepSwap'),out=get('prepSwapOut'),sub=get('prepSwapIn');
    const apply=get('prepSwapApply'),impact=get('prepSwapImpact');
    let swapText=null,swapDirty=false;
    function previewSwap(){
      if(!view||!swap.open||swap.hidden)return;
      const edited=input.value;
      const item=substitution(edited,out.value,sub.value,view.project,api.maps);
      const stale=baseText!==view.text;
      apply.disabled=stale||!api.editable()||!!item.error;
      impact.textContent=stale?'房间名单已更新，请先还原核对。':item.error||
        [item.team+' · '+out.value+' 下，'+sub.value+' 上。全项目涉及该队 '+item.count+' 张未完成任务卡。',
          item.mentions.length?'以下 '+item.mentions.length+' 张任务卡可能仍写着原昵称，需手动核对。':'',
          ...item.mentions,
          '先替换草稿，点「保存名单」才会生效。'].filter(Boolean).join('\n');
    }
    function populateBench(r,keepSelection=false){
      const selected=keepSelection?sub.value:'';
      sub.replaceChildren(new Option('上场替补',''));
      const first=[],others=[];
      for(const nick of r.bench)(attendance.available(nick)?first:others).push(nick);
      for(const nick of first)sub.add(new Option('已到 · '+nick,nick));
      for(const nick of others)sub.add(new Option('待核 · '+nick,nick));
      sub.value=selected;
    }
    function syncSwap(r){
      swap.hidden=!api.editable()||!r.bench.length||!r.players.size;
      if(swap.hidden||!swap.open)return;
      const dirty=changed()||view.text!==baseText;
      if(swapText!==input.value||swapDirty!==dirty){
        swapText=input.value;swapDirty=dirty;
        out.replaceChildren(new Option('下场首发',''));
        for(const squad of r.squads.values())for(const nick of squad.members)
          out.add(new Option(squad.team+' · '+nick,nick));
        populateBench(r);
      }
      previewSwap();
    }
    swap.ontoggle=()=>{if(swap.open&&view)syncSwap(roster(input.value))};
    out.onchange=sub.onchange=previewSwap;
    apply.onclick=()=>{
      if(!api.editable()||!dlg.open||apply.disabled)return;
      const current=api.state();
      if(swapText!==input.value||current.text!==baseText||key(current)!==origin){
        refresh();notice.textContent='名单或房间已变化，请重新核对。';return;
      }
      const item=substitution(input.value,out.value,sub.value,current.project,api.maps);
      if(item.error){notice.textContent=item.error;return}
      const pair=out.value+' → '+sub.value;
      input.value=item.text;swap.open=false;swapText=null;input.oninput();
      notice.textContent=item.team+' · '+pair+' 已写入草稿，保存名单后生效。';
    };
    function showReceipts(){
      const client=window.DeltaReceipts;
      response.hidden=true;receiptButton.disabled=true;
      if(!active||!client?.room())return;
      const {teams,scope,id}=active;
      response.hidden=false;
      const names=(key,item)=>client.list(scope,key,item.version);
      const current=teams.get(id);
      if(!id){
        const status=[];
        for(const [key,t] of teams)if(t.orders.length){
          const seen=names(key,t);
          status.push(t.name+' · '+(seen.join('、')||'待确认'));
        }
        received.textContent=status.length?status.join(' ｜ '):'当前范围暂无待确认任务';
      }else if(current){
        const seen=names(id,current);
        received.textContent=seen.length?'本版已确认 · '+seen.join('、'):'本版尚无人确认';
      }else received.textContent='请选择有效小队';
      if(active.dirty)received.textContent='名单尚未保存，暂不显示签收。';
      receiptButton.hidden=!id||!client.canSend();
      receiptButton.disabled=receiptButton.hidden||active.dirty||!current?.orders.length||id.length>32;
    }
    function showWithdrawal(){
      const {removed,dirty}=active,id=recipient.value;
      const text=withdrawalText(view.title,id,removed.get(id));
      if(cancelText.value!==text)cancelText.value=text;
      withdraw.hidden=!text;
      done.disabled=cancelCopy.disabled=dirty||pending||!text;
    }
    recipient.onchange=()=>{notice.textContent='';showWithdrawal()};
    function currentWithdrawal(){
      if(!active||!dlg.open||changed())return;
      const s=api.state(),id=recipient.value;
      if(historyKey(s)!==active.logKey||s.text!==baseText)return;
      const removed=copies.withdrawals(active.logKey,teamBriefs(s,s.text)).get(id);
      if(!removed||withdrawalText(s.title,id,removed)!==cancelText.value)return;
      return {id,removed,text:cancelText.value};
    }
    done.onclick=()=>{
      if(done.disabled)return;
      const current=currentWithdrawal();
      if(!current){refresh();notice.textContent='接替已变化，请重新核对。';return}
      copies.notified(active.logKey,current.id,current.removed);
      refresh();notice.textContent='本页已标记通知 '+current.id+' 队。';
    };
    cancelCopy.onclick=async()=>{
      if(cancelCopy.disabled||pending)return;
      const current=currentWithdrawal();
      if(!current){refresh();notice.textContent='接替已变化，请重新核对。';return}
      const log=copies,key=active.logKey;
      let success=false;
      pending=true;cancelCopy.disabled=done.disabled=copy.disabled=true;
      try{await navigator.clipboard.writeText(current.text);success=true}
      catch{/* The read-only preview is also the manual copy field. */}
      finally{pending=false}
      if(!dlg.open)return;
      const same=log===copies&&key===active?.logKey&&currentWithdrawal()?.text===current.text;
      refresh();
      if(!same){notice.textContent='接替已变化，请核对后重新复制。';return}
      if(!success)cancelText.select();
      notice.textContent=success?'已复制 '+current.id+' 队撤下通知，请另行发送。':'请手动复制选中的撤下通知。';
    };
    function inspect(s=view){
      const r=roster(input.value);
      const total=r.players.size,gap=20-total;
      const count=gap>0?'缺 '+gap+' 人':gap<0?'超 '+(-gap)+' 人':'已满 20 人';
      get('prepTotal').textContent=total+' / 20 首发'+(s.mode==='king'?'（'+count+'）':'')+
        ' · '+r.bench.length+' 替补 · '+r.staff.length+' 教练';
      const chosen=team.value,teams=teamBriefs(s,input.value,r),logKey=historyKey(s);
      const delta=copies.compare(logKey,teams),updates=[];
      team.replaceChildren(new Option('全队 · 当前范围',''));
      for(const [id,t] of teams){
        const status=delta.get(id);
        if(status&&status!=='未复制')updates.push(t.name+'改了'+status);
        team.add(new Option(t.name+' · '+(!status?'已复制':status==='未复制'?status:status+'有变'),id));
      }
      for(const [id,status] of delta)if(status==='移除')updates.push(id+'队已移除');
      const removed=copies.withdrawals(logKey,teams),prior=recipient.value;
      if(!removed.size&&recipient.options.length)recipient.replaceChildren();
      if(removed.size){
        for(const id of removed.keys())updates.push(id+' 队有接替任务已撤下，请通知该队');
        recipient.replaceChildren(...Array.from(removed,([id,items])=>new Option(id+'队 · '+items.length+' 项',id)));
        recipient.value=removed.has(prior)?prior:removed.keys().next().value;
      }
      if(chosen&&!teams.has(chosen))team.add(new Option(chosen+' · 请重选',chosen));
      team.value=chosen;
      const missing=!!chosen&&!teams.has(chosen);
      const stale=s.text!==baseText;
      const dirty=changed()||stale;
      attendance.sync(room(),s.text,dirty);
      syncSwap(r);
      active={teams,scope:scopeKey(s),logKey,id:chosen,dirty,removed};
      showWithdrawal();
      copy.disabled=pending||missing||dirty;
      const hint=get('prepChanges');
      hint.textContent=stale?'房间名单已变。请先复制草稿，再点「还原名单」核对。':
        dirty?'先保存名单，再复制正式简报。':
        updates.length?'本页上次复制后 · '+updates.join('，'):
        '仅对比本页已复制的简报。复制不代表队员已收到。';
      hint.classList.toggle('changed',dirty||!!updates.length);
      const item=teams.get(chosen);
      preview.hidden=!item;
      preview.textContent=item?.text||'';
      showReceipts();
      const warnings=checks({...s,text:input.value},r);
      const list=get('prepIssues'),inspection=active;
      list.replaceChildren();
      for(const item of warnings){
        const p=document.createElement('li');p.textContent=item.evidence;list.append(p);
        function action(text,run){
          const btn=document.createElement('button');
          btn.type='button';btn.textContent=text;btn.title=item.action;
          btn.setAttribute('aria-label',text+' · '+item.evidence);
          btn.onclick=()=>{
            if(!dlg.open)return;
            if(active!==inspection||historyKey(api.state())!==logKey){
              refresh();api.toast('任务范围已变，请重新选择');return;
            }
            run();
          };
          p.append(btn);
        }
        if(item.editRoster)action('看名单',()=>input.focus());
        const locate=point=>()=>{dlg.close();api.focus(point)};
        if(item.point)action('定位',locate(item.point));
        for(const pin of item.pins)action('定位 '+pin.name,locate(pin.point));
      }
      get('prepSummary').textContent=warnings.length?'待核对 '+warnings.length+' 项':
        !s.cards.length?'当前范围还没有小队任务':'当前范围未发现分工冲突';
      save.disabled=!api.editable()||!changed()||stale;
      get('prepDiscard').hidden=!dirty;
      get('prepDuplicate').disabled=!api.editable()||!dst.value||dirty;
      if(manual&&(dirty||missing||manual.key!==logKey||manual.id!==chosen||
          backup.value!==(item?.text||brief(s,s.text)))){
        manual=null;backup.hidden=true;notice.textContent='简报已变化，请重新复制。';
      }
    }
    function refresh(){
      const s=api.state(dlg.open);
      chooser.value=s.plan;chooser.disabled=!api.editable();
      get('prepOpen').title='首发名单、任务检查与复制方案';
      if(!dlg.open)return;
      if(origin!==key(s)){
        dlg.close();api.toast('方案已切换，请重新打开备赛面板');return;
      }
      get('prepTitle').textContent=s.title;
      input.readOnly=!api.editable();
      if(!changed()&&s.text!==baseText)input.value=baseText=s.text;
      const current=totals(s.project,s.id,s.mode,s.plan);
      get('prepStats').textContent=current[0]+' 个标绘 · '+current[1]+' 个地名 · '+current[2]+' 张任务卡';
      for(const opt of dst.options){
        opt.disabled=opt.value===s.plan||totals(s.project,s.id,s.mode,opt.value).some(Boolean);
      }
      const available=Array.from(dst.options).filter(o=>!o.disabled);
      if(!available.some(o=>o.value===dst.value))dst.value=available[0]?.value||'';
      dst.disabled=!available.length||!api.editable();
      if(!current.some(Boolean))dst.value='';
      get('prepCopyRow').hidden=!api.editable()||!current.some(Boolean);
      get('prepCopyHint').textContent=available.length?'复制本图所有层，任务状态重置为待命。仅可复制到空方案。':'没有空方案，不会覆盖已有内容。';
      showPointOrders(s);
      view=s;inspect(s);
      if(rounds.open)showMatch();
    }
    chooser.onchange=()=>{api.choose(chooser.value);refresh()};
    get('prepOpen').onclick=()=>{
      api.finish();
      const s=api.state();origin=key(s);team.value='';input.value=baseText=s.text;notice.textContent='';
      dst.value=s.plan==='attack'?'attackAlt':s.plan==='defense'?'defenseAlt':'attack';
      if(rosterDraft&&rosterDraft.room===room()&&api.editable()){
        input.value=rosterDraft.text;baseText=rosterDraft.baseText;
        notice.textContent='已恢复本页未保存的名单草稿。';
      }
      manual=null;backup.hidden=true;swap.open=false;swapText=null;
      dlg.showModal();refresh();
    };
    get('prepClose').onclick=()=>dlg.close();
    get('prepDiscard').onclick=()=>{
      rosterDraft=null;input.value=baseText=api.state().text;
      notice.textContent='已还原保存的名单。';refresh();
    };
    let rosterDraft=null;
    input.oninput=()=>{
      rosterDraft=changed()?{baseText,text:input.value,room:room()}:null;
      notice.textContent='';inspect();
    };
    dst.onchange=()=>inspect();
    team.onchange=()=>{notice.textContent='';inspect()};
    save.onclick=()=>{
      if(!api.editable())return;
      if(api.state().text!==baseText){
        notice.textContent='名单已更新，请先复制草稿，再点「还原名单」核对。';return;
      }
      rosterDraft=null;api.save(input.value);
      baseText=input.value=api.state().text;refresh();notice.textContent='名单已保存';
    };
    get('prepDuplicate').onclick=()=>{
      if(!api.editable()||changed())return;
      const s=api.state(),to=dst.value;
      if(s.text!==baseText){refresh();return}
      const n=duplicate(s.project,s.id,s.mode,s.plan,to,api.makeId);
      if(!n){refresh();notice.textContent='目标已有内容或原方案为空。';return}
      dlg.close();api.choose(to);api.toast('已复制到'+label(to));
    };
    copy.onclick=async()=>{
      if(copy.disabled||pending)return;
      const s=api.state();
      if(changed()||s.text!==baseText){refresh();return}
      const teams=teamBriefs(s,s.text),id=team.value,logKey=historyKey(s),log=copies;
      if(id&&!teams.has(id)){refresh();return}
      const lines=id?teams.get(id).text:brief(s,s.text);
      pending=true;copy.disabled=done.disabled=cancelCopy.disabled=true;
      let success=false;
      try{await navigator.clipboard.writeText(lines);success=true;log.remember(logKey,teams,id)}
      catch{/* Files without clipboard access can still be copied manually. */}
      finally{pending=false}
      if(!dlg.open)return;
      const current=api.state();
      if(log!==copies)return;
      refresh();
      if(logKey!==historyKey(current)||id!==team.value||current.text!==baseText||changed()||
          lines!==brief(current,current.text,id)){
        notice.textContent='当前内容已变动，请核对后重新复制。';return;
      }
      if(success){manual=null;backup.hidden=true;notice.textContent=id?'已复制 '+id+' 队简报':'已复制全队简报'}
      else{
        manual={key:logKey,id};backup.value=lines;backup.hidden=false;backup.select();
        notice.textContent='请手动复制选中文本，本次不记为已复制。';
      }
    };
    receiptButton.onclick=()=>{
      const client=window.DeltaReceipts;
      if(receiptButton.disabled||!client?.canSend())return;
      const {id,scope,teams,logKey}=active,s=api.state();
      const t=teamBriefs(s,s.text).get(id);
      if(!t?.orders.length||t.version!==teams.get(id)?.version||logKey!==historyKey(s)||changed()||baseText!==s.text){
        refresh();notice.textContent='简报已变化，请重新核对。';return;
      }
      notice.textContent=client.send(scope,id,t.version)?'已提交，回执以房间返回的昵称为准。':'已确认或连接不可用。';
    };
    window.addEventListener('deltamap:receipts',()=>{
      match?.checkRoom();
      if(!dlg.open)return;
      if(!view||active?.logKey!==historyKey(view))refresh();
      else showReceipts();
    });
    const rounds=get('prepRounds');
    let match;
    function showMatch(){
      if(!dlg.open||!rounds.open)return;
      match??=matchPanel(get,api,()=>dlg.close(),changed,()=>view);
      match.refresh();
    }
    rounds.ontoggle=showMatch;
    const veto=get('prepVeto');
    let mounted=false;
    veto.ontoggle=()=>{
      if(!veto.open||mounted)return;
      window.Veto.attach(get('prepVetoBody'),{maps:api.maps,open(id,plan){
        if(!api.editable()){notice.textContent='观察者不能切换房间地图。';return}
        if(changed()){notice.textContent='请先保存名单，再打开主案。';return}
        dlg.close();api.openPlan(id,plan);
      }});
      mounted=true;
    };
    return {refresh,reset(){
      if(dlg.open)dlg.close();
      match?.resetDraft();attendance.reset();
      copies=copyLog();rosterDraft=null;active=null;view=null;manual=null;
    }};
  }
  window.Prep={hydrate,label,side,inPlan,duplicate,totals,roster,substitution,pointOrders,checks,brief,teamBriefs,scopeKey,copyLog,withdrawalText,flipPreview,roundEntry,readRounds,formatRounds,attach};
})();
