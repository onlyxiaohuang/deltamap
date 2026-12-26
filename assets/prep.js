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
    const players=new Map(),squads=new Map(),bench=[],staff=[],issues=[];
    for(const row of text.split(/\r?\n/)){
      if(!row.trim())continue;
      const [team,...members]=row.trim().split(/[\s,，、:：;；]+/).filter(Boolean);
      const code=team&&teamKey(team);
      if(!code||!members.length){issues.push('缺少队名或成员 · '+row.trim().slice(0,30));continue}
      if(code==='教练'){staff.push(...members);continue}
      if(code==='替补'){bench.push(...members);continue}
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
    for(const nick of new Set(bench))if(players.has(nick.toUpperCase()))issues.push(nick+' 同时列在首发和替补');
    if(players.size>20)issues.push('首发超过 20 人，请调整 '+(players.size-20)+' 个位置');
    return {players,squads,bench,staff,issues};
  }
  function checks({text='',cards=[],goals=[],stage=0,targets=[]}){
    const team=roster(text),assigned=new Map(),areas=new Map(),warnings=[];
    const add=(title,evidence,action,point)=>warnings.push({title,evidence,action,point:point?{x:point.x,y:point.y}:null});
    for(const issue of team.issues)add('核对首发名单',issue,'打开「备赛」调整队伍或替补。');
    for(const card of cards){
      if(card.status==='done'||!card.squad?.trim())continue;
      const key=teamKey(card.squad),area=pointName(card.objective);
      if(!assigned.has(key)){
        assigned.set(key,new Set());
        if(team.squads.size&&!team.squads.get(key)?.members.length)
          add('任务缺少首发队员',card.squad+' 有任务，首发名单中没有对应队员。','核对小队名称，或在「备赛」补齐名单。',card.point);
      }
      if(area){
        assigned.get(key).add(area);
        areas.set(area,true);
      }
      if(card.signal&&!card.relief&&/留守|驻守|接防|守点/.test(card.role+' '+card.task))
        add('确认离点后谁接替',card.squad+' 有转点信号，未填写接替安排。','在任务卡补接替队，主动放点可写明放弃。',card.point);
    }
    if(stage){
      for(const [key,locations] of assigned)if(locations.size>1)
        add('确认同队的任务顺序',key+' 队同时列在 '+[...locations].join('、')+'。','如果需要依次执行，请写清转点口令和时间。');
      for(const name of new Set(targets)){
        if(areas.has(pointName(name)))continue;
        const goal=goals.find(g=>pointName(g.name)===pointName(name));
        if(goal)add('进点路线待分配',pointName(name)+' 有己方箭头，当前可见任务中没有执行队。','在「小队」指定负责人，或确认该路线仅作佯攻。',goal);
      }
    }
    return warnings;
  }
  function brief(context,text,only=''){
    const list=roster(text),lines=[context.title+(only?' · '+only+'队简报':' · 首发 '+list.players.size+'/20')];
    for(const [id,{team,members}] of list.squads){
      if(!only||id===only)lines.push(team+' · '+members.join('、'));
    }
    if(!only&&list.bench.length)lines.push('替补 · '+list.bench.join('、'));
    if(!only&&list.staff.length)lines.push('教练 · '+list.staff.join('、'));
    const cards=context.cards.filter(c=>c.status!=='done'&&(!only||teamKey(c.squad||'')===only));
    for(const c of cards)lines.push('• '+Squads.order(c));
    if(!cards.length)lines.push('当前范围没有未完成任务');
    return lines.join('\n');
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
    const key=s=>JSON.stringify([s.id,s.mode,s.plan]);
    const changed=()=>input.value!==baseText;
    function inspect(){
      const s=api.state(),r=roster(input.value);
      get('prepTotal').textContent=r.players.size+' / 20 首发 · '+r.bench.length+' 替补 · '+r.staff.length+' 教练';
      const chosen=team.value,teams=new Map();
      for(const [code,item] of r.squads)teams.set(code,item.team);
      for(const c of s.cards){
        const code=teamKey(c.squad||'');
        if(code&&c.status!=='done'&&!teams.has(code))teams.set(code,c.squad);
      }
      team.replaceChildren(new Option('全队 · 当前范围',''));
      for(const [id,name] of teams)team.add(new Option(name+' · 单队',id));
      if(chosen&&!teams.has(chosen))team.add(new Option(chosen+' · 请重选',chosen));
      team.value=chosen;
      get('prepCopy').disabled=!!chosen&&!teams.has(chosen);
      const warnings=checks({...s,text:input.value});
      const list=get('prepIssues');
      list.replaceChildren();
      for(const item of warnings){
        const p=document.createElement('li');p.textContent=item.evidence;list.append(p);
      }
      get('prepSummary').textContent=warnings.length?'待核对 '+warnings.length+' 项':
        !s.cards.length?'当前范围还没有小队任务':'当前范围未发现分工冲突';
      save.disabled=!api.editable()||!changed();
      get('prepDuplicate').disabled=!api.editable()||!dst.value||changed();
      backup.hidden=true;
    }
    function refresh(){
      const s=api.state();
      chooser.value=s.plan;chooser.disabled=!api.editable();
      get('prepOpen').title='首发名单、任务检查与复制方案';
      if(!dlg.open)return;
      if(origin!==key(s)){
        dlg.close();api.toast('方案已切换，请重新打开备赛面板');return;
      }
      get('prepTitle').textContent=s.title;
      input.readOnly=!api.editable();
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
      inspect();
    }
    chooser.onchange=()=>{api.choose(chooser.value);refresh()};
    get('prepOpen').onclick=()=>{
      api.finish();
      const s=api.state();origin=key(s);team.value='';input.value=baseText=s.text;notice.textContent='';
      dst.value=s.plan==='attack'?'attackAlt':s.plan==='defense'?'defenseAlt':'attack';
      dlg.showModal();refresh();
    };
    get('prepClose').onclick=()=>dlg.close();
    input.oninput=()=>{notice.textContent='';inspect()};
    dst.onchange=inspect;
    team.onchange=()=>{notice.textContent='';inspect()};
    save.onclick=()=>{
      if(!api.editable())return;
      if(api.state().text!==baseText){
        notice.textContent='名单已被其他成员更新，请先复制草稿，重新打开后核对。';return;
      }
      api.save(input.value);
      baseText=input.value=api.state().text;refresh();notice.textContent='名单已保存';
    };
    get('prepDuplicate').onclick=()=>{
      if(!api.editable()||changed())return;
      const s=api.state(),to=dst.value;
      const n=duplicate(s.project,s.id,s.mode,s.plan,to,api.makeId);
      if(!n){refresh();notice.textContent='目标已有内容或原方案为空。';return}
      dlg.close();api.choose(to);api.toast('已复制到'+label(to));
    };
    get('prepCopy').onclick=async()=>{
      const lines=brief(api.state(),input.value,team.value);
      try{await navigator.clipboard.writeText(lines);notice.textContent=team.value?'已复制 '+team.value+' 队简报':'已复制全队简报'}
      catch{backup.value=lines;backup.hidden=false;backup.select();notice.textContent='请手动复制选中文本'}
    };
    return {refresh};
  }
  window.Prep={hydrate,label,side,inPlan,duplicate,totals,roster,checks,brief,attach};
})();
