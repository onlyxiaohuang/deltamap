(()=>{
  'use strict';
  const $=selector=>document.querySelector(selector);
  const icons={
    q_lstjp:'lstjp',q_fkc:'aakfc',q_sxzjc:'sxzjc',q_orvtjc:'orvtjc',q_tjzsj:'tjzsj',
    q_zczsj:'xnzsj',q_cfz:'cfz',deploy_qxtk:'qxtk',deploy_m1a4zztk:'m1a4zztk',
    deploy_g1bzc:'g1bzc',deploy_atvqdxc:'atvqdxc',deploy_losvjpc:'losvjpc',
    deploy_f45azdj:'f45azdj',deploy_mtt:'mtt'
  };
  const faction={attack:'进攻方',defense:'防守方',both:'双方共用',objective:'据点归属',unknown:'阵营待核'};
  const teamLabel=(key,mode)=>mode==='occupy'&&key==='attack'?'GTI':mode==='occupy'&&key==='defense'?'哈夫克':faction[key];
  function node(tag,cls,text){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  }
  function button(label,cls,action,title){
    const b=node('button',cls,label);
    b.type='button';b.onclick=action;if(title)b.title=title;
    return b;
  }
  const known=row=>Number.isFinite(row.cd)&&row.cd>0;
  const cdText=row=>known(row)?`${row.template?'参考 ':''}${row.cd} 秒`:'冷却待核';
  const placeName=r=>r.location?.replace(/^(?:具体位置未标明|位置待核)$/,'位置待核');
  function attach(api){
    const ledger=$('#vehicleRows'),plan=$('#planRows'),scope=$('#pointFilter');
    const side=$('#vehicleSide'),role=$('#planSide'),enemy=$('#enemyColor');
    const timers=new Map();
    const panel=$('#mapPanel');
    let timerWake=null;
    const compare=$('#referenceSwitch');
    compare.onclick=()=>api.compare();
    let lastKey='',lastData=null,lastPlan='',queued=0;
    const state=()=>api.state();
    function focus(p){if(p)api.focus(p)}
    function stopTimerUpdates(){
      if(timerWake!==null)clearTimeout(timerWake);
      timerWake=null;
    }
    // Keep absolute deadlines while hidden. Only visible countdowns need a wake-up.
    function refreshTimers(){
      stopTimerUpdates();
      if(document.hidden||panel.inert||$('.side-tabs .active')?.dataset.panelTab!=='vehicles')return;
      const now=Date.now();
      for(const [key,t] of timers)if(t.end<=now&&!t.review)timers.delete(key);
      let delay=Infinity;
      for(const b of ledger.querySelectorAll('[data-timer]')){
        const t=timers.get(b.dataset.timer);
        const seconds=t?Math.max(0,Math.ceil((t.end-now)/1000)):0;
        const status=seconds?'running':t?'review':'idle';
        if(b.dataset.status!==status){
          b.dataset.status=status;
          b.classList.toggle('running',status==='running');
          b.classList.toggle('review',status==='review');
          b.title=seconds?'点击取消本地计时':t?
            '参考时间已到，请核对部署菜单、剩余次数和审批。点击仅清除提醒。':b.dataset.hint;
        }
        const caption=seconds?'余 '+seconds+' 秒':t?'到时待核 ×':b.dataset.caption;
        if(b.textContent!==caption)b.textContent=caption;
        if(seconds)delay=Math.min(delay,t.end-now-(seconds-1)*1000);
      }
      // Group staggered countdowns within the previous 500 ms refresh tolerance.
      if(Number.isFinite(delay))timerWake=setTimeout(refreshTimers,Math.max(500,delay));
    }
    function rowView(r,key,mode,id){
      const unit=api.unitFor(r.icon);
      const card=node('article','vehicle-row');
      const thumb=node('div','vehicle-thumb');
      if(unit){
        const picture=icons[unit.id];
        if(picture){
          const image=node('img');image.alt='';image.draggable=false;
          image.src=`assets/icons/deploy_${picture}.png`;
          thumb.append(image);
        }
        const glyph=node('span','unit-glyph');
        glyph.innerHTML=api.glyph(unit);
        thumb.append(glyph);
        thumb.title=`${unit.name} · ${api.iconNote(unit)}`;
        if(picture)thumb.classList.add('with-photo');
      }
      const info=node('div','vehicle-info');
      const head=node('div','vehicle-title');
      const title=r.kind==='event'?r.name:unit?.name||r.name;
      head.append(node('strong','',title));
      if(r.count!=null)head.append(node('b','vehicle-qty',`×${r.count}`));
      const where=[placeName(r),r.condition||'触发待核',r.limit?`限 ${r.limit} 次`:''].filter(Boolean);
      const desc=node('div','vehicle-caption',[...new Set(where)].join(' · '));
      info.append(head,desc);
      const actions=node('div','vehicle-actions');
      const provenance=node('span','vehicle-source',r.source);
      actions.append(provenance);
      if(r.kind==='event')actions.append(node('span','vehicle-missing','系统事件'));
      else if(known(r)&&r.kind!=='disable'){
        const timer=button(cdText(r),'timer-btn',()=>{
          const now=Date.now(),current=timers.get(key);
          if(current&&(current.review||current.end>now))timers.delete(key);
          else timers.set(key,{end:now+r.cd*1000,review:mode==='king',id});
          refreshTimers();
        });
        timer.dataset.hint=timer.title=mode==='king'?'点击手动计时。申请和审批耗时请分开记录。':'点击开始本地冷却计时';
        timer.dataset.timer=key;timer.dataset.caption=cdText(r);actions.append(timer);
      }else if(r.kind!=='disable')actions.append(node('span','vehicle-missing','冷却待核'));
      const points=(r.points||[]).filter(p=>p&&(!side.value||!p.side||p.side===side.value||p.side==='both'||p.side==='objective'||p.side==='unknown'));
      if(points.length){
        let n=0;
        const btn=button('','locate-btn',()=>{focus(points[n]);n=(n+1)%points.length;updateLabel()});
        function updateLabel(){
          const p=points[n];
          const named=r.side==='both'&&p.side?teamLabel(p.side,mode):'';
          btn.textContent=`定位${named}${points.length>1?' '+(n+1)+'/'+points.length:''}`;
          btn.title=r.kind==='spawn'?'定位场景刷新点':r.note||'定位关联据点或基地';
        }
        updateLabel();actions.append(btn);
      }
      if(unit&&api.canEdit()&&r.kind!=='disable'&&r.kind!=='event'){
        const add=button('＋','place-btn',()=>api.choose(unit.id),`在地图上放置${title}`);
        add.setAttribute('aria-label',add.title); actions.append(add);
      }
      const more=[r.method,r.note,r.limit===1?'表中限用一次，计时结束不代表可再次部署':'',r.count==null&&r.kind!=='disable'&&r.kind!=='event'?'数量待核':''].filter(Boolean).join(' · ');
      if(more){
        const detail=node('details','vehicle-detail');
        const summary=node('summary','',more);
        detail.append(summary,node('div','',more));info.append(detail);
      }
      card.append(thumb,info,actions);return card;
    }
    function renderLedger(s,reset,choice){
      stopTimerUpdates();
      const {mode,id,stage,groups}=s;
      compare.hidden=!s.comparable;
      compare.setAttribute('aria-pressed',String(s.reference));
      compare.textContent=s.reference?'返回腾讯地图表':'切换社区对照';
      const filtered=stage&&api.canEdit()?groups.filter(g=>g.index===stage):groups;
      const prior=choice??(reset?'':scope.value);
      scope.replaceChildren(new Option(mode==='occupy'?'全部据点与基地':'全部阶段与据点',''));
      for(const g of groups){
        if(mode!=='occupy'&&g.objectives.length>1)scope.add(new Option(g.label,String(g.index)));
        for(const name of g.objectives)scope.add(new Option((mode==='occupy'?'':`S${g.index} · `)+name,`${g.index}|${name}`));
      }
      if([...scope.options].some(o=>o.value===prior&&prior))scope.value=prior;
      else if(stage&&mode!=='occupy'&&(api.canEdit()||reset))scope.value=[...scope.options].find(o=>Number(o.value.split('|')[0])===stage)?.value||'';
      const [index,objective]=scope.value.split('|');
      const note=s.eventGeometry?(id==='tjg'?'天际港攻防 · 事件后仅核到基地关联和巡线鱼鹰。':'事件后载具待核实，未沿用事件前的刷新表。'):mode==='king'?`胜者为王 · ${BattleTables.status(id)}。同阶段据点共用表。`:
        mode==='occupy'?(s.reference?'占领 · 社区配置点。点位数不等于可用数量。':'据点筛选只显示明确关联的记录。'):
        s.reference?'社区 PC 对照 · 独立清单，数值待核。':
        s.comparable?'腾讯地图与公告 · 与社区对照有差异，勿累加。':'多点同属一个阶段，载具不重复计算。';
      const template=filtered.some(g=>(!index||Number(index)===g.index)&&g.rows.some(r=>r.template));
      $('#vehicleNote').textContent=note+(template?'参考秒数来自配置，实战冷却待核。':'');
      const list=node('div','ledger-list');
      if(s.loading){ledger.replaceChildren(node('p','panel-notice','正在读取载具表…'));return}
      if(!filtered.length){
        ledger.replaceChildren(node('p','panel-notice',mode==='king'?'这张地图暂无胜者为王配置，请切换地图。':'暂无载具资料。'));return;
      }
      for(const g of filtered){
        if(index&&Number(index)!==g.index)continue;
        const area=node('section','vehicle-area');
        const heading=node('div','vehicle-area-heading');
        heading.append(node('strong','',mode==='occupy'?(objective?'据点 '+objective:'全图部署'):g.label));
        if(mode!=='occupy'&&!stage&&api.canEdit())heading.append(button('只看此阶段','link-btn',()=>api.stage(g.index)));
        if(objective){
          const poi=s.pois.find(p=>p.category==='objective'&&p.name.replace(/^据点/,'')===objective);
          if(poi)heading.append(button('定位据点','link-btn',()=>focus(poi)));
        }
        area.append(heading);
        if(id==='hdz'&&g.index===1&&mode!=='occupy'&&side.value!=='attack'){
          area.append(node('p','panel-notice','A 区守方 LAV-AA 位置已调整。图上为 PC 配置参考，实际落点待核。'));
        }
        if(mode==='king'&&!g.rows.length){
          area.append(node('p','panel-notice','双方部署资料待核。请分开记录部署菜单、场景车和上阶段保留车辆。'));
          list.append(area);continue;
        }
        let any=false;
        for(const key of ['attack','defense','both','objective','unknown']){
          if(side.value&&['attack','defense'].includes(key)&&key!==side.value)continue;
          const group=g.rows.filter(r=>r.side===key&&(!objective||mode!=='occupy'||r.location==='据点'+objective||r.appliesTo?.includes(objective)));
          if(group.length===0&&(!['attack','defense'].includes(key)||mode==='occupy'&&objective))continue;
          const title=node('div','vehicle-faction '+key,teamLabel(key,mode));
          area.append(title);
          if(group.length===0)area.append(node('div','empty-side',mode==='king'?'本方专属部署待核':'未列出专属载具'));
          for(const r of group){
            const rowKey=[id,mode,s.reference,s.event,g.index,g.rows.indexOf(r)].join('-');
            area.append(rowView(r,rowKey,mode,id));any=true;
          }
        }
        if(!any)area.append(node('p','panel-notice',!g.rows.length?'当前资料未列出载具，实际部署以局内为准。':objective&&mode==='occupy'?'没有明确关联此据点的记录。选择全部据点可看基地与共用载具。':'没有更多可核实记录。'));
        list.append(area);
      }
      const old=reset?0:ledger.scrollTop;
      ledger.replaceChildren(list);ledger.scrollTop=old;
      refreshTimers();
    }
    function roleTip(s,side,drawings,nearestObjective){
      const def=side==='defense',king=s.mode==='king',occupy=s.mode==='occupy';
      const tips=[];
      const active=s.stage?s.groups.filter(g=>g.index===s.stage):s.groups;
      const rows=active.flatMap(g=>g.rows);
      const keyOf=r=>api.unitFor(r.icon)?.id;
      const units=drawings.filter(o=>o.points?.[0]&&o.team==='friendly'&&o.type==='unit'&&['地面','空中','水上'].includes(api.unitFor(o.unit)?.group));
      const tally=new Map();
      for(const u of units)tally.set(u.unit,(tally.get(u.unit)||0)+1);
      if(s.stage||occupy){
        for(const [id,count] of tally){
          const name=api.unitFor(id).name;
          const matches=rows.filter(r=>keyOf(r)===id&&[side,'both'].includes(r.side)&&!r.uncertain&&!['disable','event'].includes(r.kind));
          const place=units.find(o=>o.unit===id).points[0];
          const deploy=matches.filter(r=>r.kind==='deploy');
          if(deploy.some(r=>r.phase==='after')){
            tips.push({title:'分开核对大事件前后的车辆',evidence:`${name}有 C3 大事件后的部署记录。`,action:'分开标出事件前后的部署和接应位置，两阶段的车辆不累加。',point:place});break;
          }
          if(!matches.length){
            tips.push({title:'先确认车辆来源',evidence:`图上有 ${count} 个我方${name}标记，本阶段没有明确的己方记录。`,action:'若计划使用空投、缴获或据点载具，请在图上写清获取条件，并准备步行路线。',point:place});break;
          }
          const total=deploy.reduce((n,r)=>n+(r.count||0),0);
          if(deploy.length===matches.length&&deploy.every(r=>r.count!=null)&&count>total){
            tips.push({title:'给第二批载具留出时间',evidence:`标了 ${count} 辆${name}，阶段清单列出 ${total} 辆可部署。`,action:'若标记代表不同车辆，标出先后批次，或把多出的标记改为替补。',point:place});break;
          }
          const match=deploy[0]||matches[0];
          tips.push({title:king?'确认车辆申请和接应':'确认出车条件',evidence:`${name} · ${match.condition||'条件待核'} · ${cdText(match)}。`,action:king?'指定司机和替补，需要审批时提前联系指挥官。再画出车辆和步兵会合的位置。':'标明接应小队与集合位置，冷却期间另画一条备用路线。',point:(match.side==='both'?match.points?.find(p=>p.side===side):match.point)||place});
          if(tips.length>=3)break;
        }
      }
      if(king&&active.length){
        if(!s.stage){
          const matches=nearestObjective?s.groups.filter(g=>g.objectives.includes(nearestObjective.replace(/^据点/,''))):[];
          const match=matches.length===1?matches[0]:null;
          tips.push({title:'先定本回合阶段',evidence:match?`第一条我方箭头的终点最靠近${nearestObjective}，对应 ${match.label}。`:`${s.name}有 ${s.groups.length} 个阶段，当前显示全图。`,
            action:'选中阶段后再核对各点分工和双方车型。不同阶段的载具不能按同时可用计算。',stage:match?.index});
          if(drawings.length)return tips;
        }
        const g=active[0];
        const events=g.rows.filter(r=>r.kind==='spawn'&&r.side==='attack'&&(r.tickets||/兵力|低于/.test(r.condition))).sort((a,b)=>(b.tickets||0)-(a.tickets||0));
        const r=events[0];
        if(r){
          tips.push({title:def?'给防守组设一个提醒':'把增援条件写进图里',evidence:`${g.label} · ${events.map(e=>e.condition+' '+e.name+'（'+e.source+'）').join('、')}。`,action:def?'指定一队观察该刷新方向，另一队留守点内。等队友确认出车再调动预备队。':'指定一人报剩余兵力，触发后先确认车辆出现，再叫接应组转场。不要为等车主动耗票。',point:r.point});
        }else{
          const v=g.rows.find(r=>r.kind==='deploy'&&!r.uncertain&&r.side===(def?'attack':'defense')&&/坦克|战车|直升机|突击炮|攻击艇|战斗机/.test(r.name));
          if(v)tips.push({title:'安排一名观察员',evidence:`${g.label} · 对方清单有${v.name}，${cdText(v)}。`,action:'由观察员确认载具出动后再报点，指挥官可标记高威胁目标。保留一组继续执行据点任务。',point:v.point});
        }
        const multi=g.objectives.length>1;
        tips.push({title:def?'让预备队有明确去向':'把指挥口令写在图上',evidence:`${g.label} · ${def?'防守方':'进攻方'} · 20 对 20`,action:def?(multi?'给每个点指定留守小队，约定哪一处失去控制时由机动队回防。':'标出第一道接触线与点内接替位置，别让整队同时离点追车。'):(multi?'给各点写上小队名和同步进点口令。先到的队伍留人守点，避免全员转去下一个点。':'标出集结和接应两处位置，等队伍就绪统一进点。首轮失败先重组，避免逐个返场耗票。')});
      }
      return tips;
    }
    function renderPlan(s){
      const team=role.value;
      const objects=s.objects.map(o=>({...o,unit:api.unitFor(o.unit)?.id||o.unit,team:enemy.value&&String(o.color).toLowerCase()===enemy.value?'enemy':'friendly'}));
      const {summary,tips,nearestObjective,targets}=Tactics.analyze({mode:s.mode,side:team,stage:s.stage,pois:s.pois,objects,callouts:s.callouts,meters:s.meters,vehicles:api.units});
      const context=roleTip(s,team,objects,nearestObjective);
      const firstCount=tips[1]?.kind==='coverage'?2:1;
      const checks=Prep.checks({...s,goals:s.pois.filter(p=>p.category==='objective'),targets});
      const all=[...checks.slice(0,4),...tips.slice(0,firstCount),...context,...tips.slice(firstCount)];
      const stamp=JSON.stringify([s.id,s.mode,s.stage,s.reference,s.event,s.floor,s.plan,api.canEdit(),team,summary,all]);
      if(stamp===lastPlan)return;
      lastPlan=stamp;
      const first=node('div','plan-summary',s.plan?Prep.label(s.plan)+' · '+summary:summary);
      const elements=[first];
      if(s.reference)elements.push(node('p','king-note','当前采用社区 PC 对照表。可在载具页切回腾讯地图表。'));
      if(s.mode==='king')elements.push(node('p','king-note',`${s.name} · ${BattleTables.status(s.id)}。${s.groups.length?'以本局轮换和部署界面为准。':'请切换到有资料的地图。'}`));
      all.forEach((tip,i)=>{
        const card=node('article','plan-tip');
        const h=node('div','plan-heading');
        h.append(node('span','plan-index',String(i+1).padStart(2,'0')),node('strong','',tip.title));
        if(tip.stage&&api.canEdit())h.append(button('分析 S'+tip.stage,'link-btn',()=>api.stage(tip.stage)));
        if(tip.point)h.append(button('定位','link-btn',()=>focus(tip.point),'在画布上查看依据'));
        card.append(h,node('p','plan-evidence',tip.evidence),node('p','plan-action',tip.action));
        if(tip.pins?.length){
          const links=node('div','plan-locations');
          for(const pin of tip.pins)links.append(button('定位 '+pin.name,'link-btn',()=>focus(pin.point),'在画布上查看'+pin.name));
          card.append(links);
        }
        elements.push(card);
      });
      elements.push(node('p','panel-notice','按画布几何关系和载具表生成，距离为平面估算。未读取实战状态、地形遮挡或语音。'));
      plan.replaceChildren(...elements);
    }
    function render(force=false,choice){
      const tab=$('.side-tabs .active')?.dataset.panelTab;
      if(tab!=='vehicles')stopTimerUpdates();
      if(!['vehicles','plan'].includes(tab))return;
      const s=state(),key=[s.id,s.mode,s.stage,s.reference,s.event,s.floor,s.plan,tab,s.loading,api.canEdit()].join('/');
      const reset=lastKey!==key;
      for(const select of [role,side]){
        for(const opt of select.options)if(opt.value)opt.text=teamLabel(opt.value,s.mode);
      }
      if(tab==='plan'){
        if(reset)plan.scrollTop=0;
        renderPlan(s);
      }else if(force||reset||lastData!==s.groups)renderLedger(s,reset,choice);
      lastKey=key;lastData=s.groups;
    }
    function queue(){
      if(queued)return;
      queued=requestAnimationFrame(()=>{queued=0;render()});
    }
    scope.onchange=()=>{
      const s=state(),index=Number(scope.value.split('|')[0]);
      const value=scope.value;
      if(s.mode!=='occupy'&&index!==s.stage&&api.canEdit()){
        api.stage(index);
      }
      ledger.scrollTop=0;render(true,value);
    };
    for(const el of [side,role,enemy])el.onchange=()=>{ledger.scrollTop=0;plan.scrollTop=0;render(true)};
    $('#reviewPlan').onclick=()=>{api.commit();lastPlan='';render(true);plan.scrollTop=0};
    document.addEventListener('visibilitychange',refreshTimers);
    new MutationObserver(refreshTimers).observe(panel,{attributes:true,attributeFilter:['inert']});
    // Recording or flipping ends this local King round, not unrelated drills.
    function resetTimers(kingMap){
      if(!timers.size)return;
      if(kingMap){
        for(const [key,t] of timers)if(t.review&&t.id===kingMap)timers.delete(key);
      }else timers.clear();
      refreshTimers();
    }
    return {queue,render,resetTimers};
  }
  window.BattlePanel={attach};
})();
