(() => {
  'use strict';
  const STORE='deltamap-patches-v1';
  const RSS='https://store.steampowered.com/feeds/news/app/2507950/?l=schinese';
  const MODES={all:'全模式',mp:'全面战场',attack:'攻防',occupy:'占领',king:'胜者为王'};
  const TYPES=['枪械','配件','弹药','载具','地图','模式','其他'];
  const tidy=s=>String(s||'').normalize('NFKC').toUpperCase().replace(/[^A-Z0-9\u4e00-\u9fff]/g,'');
  const model=s=>tidy(s).replace(/突击步枪$|射手步枪$|狙击步枪$|冲锋枪$|霰弹枪$|轻机枪$|通用机枪$|左轮手枪$|手枪$/,'');
  const names=()=>window.ArmoryData?.weapons?.map(w=>w.name)||[];
  function identify(title,weapons=names()){
    const plain=tidy(title);
    return weapons.filter(w=>{
      const n=model(w);
      return n&&plain.startsWith(n)&&!/[A-Z0-9]/.test(plain[n.length]||'');
    }).sort((a,b)=>model(b).length-model(a).length)[0]||'';
  }
  function affected(row,plans){
    if(!row.weapon&&(!row.part||row.type!=='配件')||row.type==='配件'&&!row.part)return [];
    const w=model(row.weapon),p=tidy(row.part);
    return plans.filter(plan=>{
      if(w&&model(plan.weapon)!==w)return false;
      if(!p)return true;
      return Array.isArray(plan.parts)&&plan.parts.some(name=>{
        const item=tidy(name);
        return item===p||!!w&&(item===w+p||w+item===p);
      });
    });
  }
  function classify(head,detail,mode,context,weapon,part){
    return part?'配件':weapon?'枪械':/燃烧弹|弹药|口径|独头弹/.test(head)?'弹药':mode==='king'&&/频率|轮换/.test(detail)?'模式':
        /载具|坦克|直升机|鱼鹰|步战车|攻击艇/.test(head+detail)?'载具':
        context||/区域|据点|事件|地图/.test(detail)?'地图':'其他';
  }
  // Recognise mode boundaries, including unknown ones. Changed sections never inherit a previous scope.
  function parseAnnouncement(raw,weapons=names()){
    let mode='',context='',subject='',fixes=false;
    const rows=[];
    for(const line of raw.split(/\r\n?|\n/).map(s=>s.trim()).filter(Boolean)){
      // Some notices put the mode inside one fix instead of a section heading.
      // Treat only that bullet as scoped, and never inherit its mode on the next line.
      if(/^(?:【|〖|\[)?问题修复与优化(?:】|〗|\])?\s*[:：]?$/.test(line)){
        fixes=true;context=subject=mode='';continue;
      }
      if(fixes&&/^[●◆•]/.test(line)){
        const fix=line.replace(/^[●◆•]\s*/,'').trim();
        const explicit=fix.match(/^修复(?:了)?\s*(全面战场|胜者为王|攻防模式|占领模式)(?:中)?/);
        if(!explicit||/烽火地带|黑潮爆破|移动端|手游|测试服|体验服/.test(fix))continue;
        const body=fix.slice(explicit[0].length).replace(/^[\s:：、，-]+/,'').trim();
        if(!body||/全面战场|胜者为王|攻防|占领模式/.test(body))continue;
        const section=Object.keys(MODES).find(k=>MODES[k]===explicit[1].replace(/模式$/,''));
        const title=body.replace(/的问题[。；;]?$/,'').slice(0,90)||body.slice(0,90);
        const weapon=identify(title,weapons);
        rows.push({mode:section,type:classify(title,fix,section,'',weapon,''),title,weapon,part:'',detail:fix.slice(0,520)});
        continue;
      }
      fixes=false;
      const h=line.match(/^[【〖\[]([^】〗\]]+)[】〗\]]\s*[：:]?\s*$/)||
        line.match(/^(全模式|全面战场|胜者为王|占领|攻防|烽火地带|黑潮爆破|全平台|移动端|PC端)\s*[：:]?$/);
      if(h){
        context='';subject='';
        const title=h[1].replace(/\s+/g,'');
        const key=Object.keys(MODES).find(k=>MODES[k]===title);
        const map=title.match(/^(.{1,16})[-·](攻防|胜者为王|占领)$/);
        mode=key||'';
        if(map&&!/烽火|黑潮|移动|手游|测试服/.test(map[1])){
          mode=Object.keys(MODES).find(k=>MODES[k]===map[2]);
          context=map[1]==='全面战场'?'':map[1];
        }
        continue;
      }
      if(!mode)continue;
      if(/^[【〖\[]/.test(line)||/^(?:新增活动|新活动|问题修复与优化|.+平衡性调整|.+改动一览)\s*[:：]?$/.test(line)){mode='';subject='';context='';continue}
      const main=/^[●◆•]/.test(line),child=/^[○◦·-]/.test(line);
      const detail=line.replace(/^[●◆•○◦·-]\s*/,'').trim();
      if(!detail)continue;
      if(!child&&detail.length<=72&&(/[：:]$/.test(detail)||main&&!/→|->|调整|改动|提升|上调|下调|增加|减少|修复|新增|移除|降低|提高/.test(detail))){
        subject=detail.replace(/[：:]$/,'').trim();
        if(/烽火地带|黑潮爆破|移动端|手游/.test(subject))mode='';
        continue;
      }
      if(main)subject='';
      if(!main&&!child&&!/→|->|上调|下调|新增|移除|提升|调整为|降低|增加|修复|减少/.test(line)){
        mode='';subject='';context='';continue;
      }
      if(/烽火地带|黑潮爆破|移动端|手游/.test(line))continue;
      const head=subject||context||detail.split(/[:：]/)[0].slice(0,45);
      const weapon=identify(head,weapons);
      const term=detail.split(/[:：]/)[0];
      const hasPart=/弹匣|枪托|枪管|枪口装置|握把|瞄具|护木|扳机|套件|消音器/;
      const partTerm=hasPart.test(subject)?subject:hasPart.test(term)&&term.length<=30&&/[：:]/.test(detail)?term:'';
      const part=partTerm.replace(/容量$/,'').trim();
      const type=classify(head,detail,mode,context,weapon,part);
      const title=part&&tidy(part)!==tidy(head)?head+' · '+part:head;
      rows.push({mode,type,title:title.slice(0,90),weapon,part,detail:detail.slice(0,520)});
    }
    return rows;
  }
  function safeSource(value){
    if(typeof value!=='string'||value.length>512||!value.startsWith('https://'))return '';
    try{
      const url=new URL(value);
      return !url.username&&!url.password&&!url.port&&['store.steampowered.com','steamcommunity.com','df.qq.com','apps.apple.com','www.playdeltaforce.com'].includes(url.hostname)?url.href:'';
    }catch{return ''}
  }
  const safeDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  const chinaDate=ms=>new Date(ms+8*3600000).toISOString().slice(0,10);
  // Read only text. The Steam feed may contain vertical tabs, which XML 1.0 rejects.
  function readRSS(xml){
    if(typeof xml!=='string'||xml.length>2000000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('请使用 Steam 中文 RSS 原始文件，最大 2 MB。');
    const doc=new DOMParser().parseFromString(xml.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,''),'application/xml');
    if(doc.querySelector('parsererror'))throw Error('RSS 文件格式错误，请重新下载。');
    const items=[];
    for(const item of doc.querySelectorAll('rss > channel > item')){
      const get=key=>item.querySelector(key)?.textContent?.trim()||'';
      const title=get('title'),url=safeSource(get('link')),stamp=Date.parse(get('pubDate'));
      if(!/^https:\/\/store\.steampowered\.com\/news\/app\/2507950\/view\/\d+$/.test(url)||!Number.isFinite(stamp)||!/更新公告|平衡性调整|版本更新|维护公告/.test(title))continue;
      const clean=get('description').replace(/<\/(?:p|div|li|h[1-6])>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'')
        .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/\n\s*\n/g,'\n').trim();
      const published=chinaDate(stamp),dateHint=title.match(/(\d{1,2})月(\d{1,2})日/);
      let date=published;
      if(dateHint){
        const options=[-1,0,1].map(offset=>(Number(published.slice(0,4))+offset)+'-'+dateHint[1].padStart(2,'0')+'-'+dateHint[2].padStart(2,'0')).filter(safeDate);
        date=options.sort((a,b)=>Math.abs(Date.parse(a)-stamp)-Math.abs(Date.parse(b)-stamp))[0]||date;
      }
      items.push({title,date,url:url+'?l=schinese',text:clean});
    }
    if(!items.length)throw Error('未识别到三角洲行动的中文更新公告。');
    return items.sort((a,b)=>b.date.localeCompare(a.date));
  }
  function cleanEntry(row){
    if(!row||!safeDate(row.date)||typeof row.mode!=='string'||!Object.hasOwn(MODES,row.mode)||!TYPES.includes(row.type))return null;
    const result={date:row.date,mode:row.mode,type:row.type,source:safeSource(row.source)};
    for(const [field,size] of Object.entries({title:90,detail:520,weapon:64,part:64,action:160})){
      if(row[field]!=null&&typeof row[field]!=='string')return null;
      result[field]=(row[field]||'').trim().slice(0,size);
    }
    if(!result.title||!result.detail)return null;
    return result;
  }
  const key=r=>JSON.stringify([r.date,r.mode,r.type,r.title,r.detail,r.weapon||'',r.part||'']);
  function merge(before,added){
    const rows=new Map(before.map(r=>[key(r),r]));
    for(const raw of added){
      const r=cleanEntry(raw);
      if(!r)throw Error('记录缺少日期、适用模式或变更内容，未导入。');
      if(!rows.has(key(r)))rows.set(key(r),r);
    }
    if(rows.size>1000)throw Error('本地最多保留 1,000 条追踪记录，请先备份并清理。');
    return [...rows.values()].sort((a,b)=>b.date.localeCompare(a.date));
  }
  const validReviewId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
  function progress(state,r,plans){
    const k=key(r),hits=affected(r,plans),checked=state.reviews?.get(k);
    const pending=hits.filter(p=>!checked?.has(p.reviewId));
    // A previous row-level tick has no information about which builds existed.
    return {r,hits,pending,done:hits.length?!pending.length:state.done.has(k)};
  }
  function reviewed(state,r,plans,chosen,mark){
    const k=key(r),done=new Set(state.done),reviews=new Map(state.reviews);
    const ids=new Set(reviews.get(k)),hits=affected(r,plans);
    const active=new Set(hits.map(p=>p.reviewId));
    for(const id of ids)if(!active.has(id))ids.delete(id);
    for(const p of chosen){
      if(!active.has(p.reviewId)||!validReviewId(p.reviewId))continue;
      if(mark)ids.add(p.reviewId);else ids.delete(p.reviewId);
    }
    if(ids.size)reviews.set(k,ids);else reviews.delete(k);
    const complete=hits.length?hits.every(p=>ids.has(p.reviewId)):mark;
    if(complete)done.add(k);else done.delete(k);
    return {...state,reviews,done};
  }
  function restore(payload,prior){
    if(payload?.format!==STORE||!Array.isArray(payload.entries)||!Array.isArray(payload.done)||payload.entries.length>1000||payload.done.length>1000)throw Error('请选择由更新追踪导出的 JSON 文件。');
    const entries=merge(prior.entries,payload.entries),done=new Set(prior.done),reviews=new Map(prior.reviews);
    const known=new Set(entries.map(key));
    for(const k of payload.done)if(known.has(k))done.add(k);
    // Row indexes refer to the original backup order, before merge and sorting.
    const groups=payload.reviews===undefined?[]:payload.reviews;
    const invalid=()=>{throw Error('配装核对记录无效，未导入。')};
    if(!Array.isArray(groups)||groups.length>payload.entries.length)invalid();
    const seen=new Set();
    for(const group of groups){
      if(!Array.isArray(group)||group.length!==2)invalid();
      const [index,ids]=group;
      if(!Number.isSafeInteger(index)||index<0||index>=payload.entries.length||seen.has(index)||
        !Array.isArray(ids)||!ids.every(validReviewId))invalid();
      seen.add(index);
      const k=key(cleanEntry(payload.entries[index]));
      if(ids.length)reviews.set(k,new Set([...(reviews.get(k)||[]),...ids]));
    }
    return {entries,done,reviews};
  }
  function bundle({entries,done,reviews}){
    const groups=[];
    entries.forEach((r,index)=>{
      const ids=reviews?.get(key(r));
      if(ids?.size)groups.push([index,[...ids]]);
    });
    return JSON.stringify({format:STORE,entries,done:[...done],reviews:groups});
  }
  function mount(root,api){
    if(root.querySelector('.pw-wrap'))return;
    const node=(tag,cls,text)=>{
      const el=document.createElement(tag);
      if(cls)el.className=cls;
      if(text!=null)el.textContent=text;
      return el;
    };
    function btn(text,run,cls=''){
      const el=node('button',cls,text);
      el.type='button';el.onclick=run;
      return el;
    }
    const link=(url,name)=>{
      const el=node('a','pw-link',name+' ↗');
      el.href=url;el.target='_blank';el.rel='noopener noreferrer';
      return el;
    };
    const select=(values,name)=>{
      const el=node('select');
      el.setAttribute('aria-label',name);
      for(const [v,t] of Object.entries(values))el.add(new Option(t,v));
      return el;
    };
    const input=(name,max)=>{const el=node('input');el.type='text';el.placeholder=name;el.maxLength=max;el.setAttribute('aria-label',name);return el};
    const field=(title,control)=>{const el=node('label','pw-field',title);el.append(control);return el};
    const box=node('div','pw-wrap');
    root.append(box);
    const embedded=merge([],window.PatchNotes||[]),baseKeys=new Set(embedded.map(key));
    let state={entries:embedded,done:new Set(),reviews:new Map()},plans=[],feeds=[],source='',editing=false;
    const isServer=/^https?:$/.test(location.protocol)&&!!window.DeltaMapAPI;
    const header=node('div','pw-head'),heading=node('div');
    heading.append(node('h2','','版本追踪'),node('p','pw-hint','国服 PC · 只记录已确认的改动。复核配装后再更新模拟数值。'));
    const tools=node('div','pw-tools');
    const picker=node('input');picker.type='file';picker.accept='.json,.xml,.rss,.txt';picker.hidden=true;
    const editButton=btn('＋ 录入公告',()=>toggle(!editing),'pw-primary');
    const official=link('https://steamcommunity.com/app/2507950/announcements/?l=schinese','官方公告');
    const sourceLink=link(RSS,'中文 RSS');
    const check=btn('检查 PC 公告',checkNews);
    if(isServer)tools.append(check);
    tools.append(btn('导入',()=>picker.click()),btn('导出',exportState),editButton,picker);
    header.append(heading,tools);
    const status=node('div','pw-status');
    status.setAttribute('role','status');
    const subtitle=node('div','pw-row pw-source');
    const info=node('span','pw-hint');
    subtitle.append(official,sourceLink,info);
    box.append(header,subtitle,status);
    const feedback=(message,fail=false)=>{status.textContent=message;status.classList.toggle('pw-error',fail);status.hidden=!message};
    feedback('');
    try{
      const existing=localStorage.getItem(STORE);
      if(existing)state=restore(JSON.parse(existing),state);
    }catch{feedback('本地记录暂时无法读取。当前显示内置表，关闭前请导出备份。',true)}
    const inbox=node('div','pw-panel');inbox.hidden=true;
    const editor=node('section','pw-panel');editor.hidden=true;
    editor.append(node('h3','','从分区公告提取变更'),node('p','pw-hint','粘贴分区公告或「问题修复与优化」下标明模式的修复条目。也可导入中文 RSS、TXT、追踪备份，或手动添加一条。确认前不会写入。'));
    const date=node('input');date.type='date';date.value=chinaDate(Date.now());
    const sourceLabel=node('span','pw-hint','手动录入');
    const raw=node('textarea');raw.rows=5;raw.maxLength=80000;raw.placeholder='【全面战场】\n● M14 射手步枪\n○ 射程衰减倍率调整';raw.setAttribute('aria-label','公告原文');
    const editTop=node('div','pw-row');editTop.append(field('生效日期',date),sourceLabel);
    const actions=node('div','pw-row');
    const preview=node('div','pw-stack'),summary=node('div','pw-hint');
    const manual=btn('手动添加一条',()=>{
      addDraft({mode:'mp',type:'其他',title:'',detail:''});
      preview.lastElementChild.scrollIntoView({block:'nearest'});
    });
    const sample=btn('填入示例',()=>{
      source='';sourceLabel.textContent='12 月 10 日公告练习样例 · 摘要';date.value='2026-12-10';
      raw.value='【全模式】\n● SVCH 射手步枪：\n○ SVCH扩容弹匣：容量 20 → 25 发\n【烽火地带】\n● PSG-1\n○ 精确扳机调整\n【全面战场】\n● M14 射手步枪：\n○ 27 米与 40 米伤害倍率调整\n【黑潮爆破】\n● MK4 冲锋枪：\n○ 枪管伤害调整';
      inspect();
    });
    actions.append(btn('筛选变更',inspect,'pw-primary'),manual,sample,btn('清空草稿',()=>clearEditor()));
    const commit=btn('确认保存',saveDraft,'pw-primary');commit.hidden=true;
    const footer=node('div','pw-row');footer.append(commit,btn('收起',()=>toggle(false)));
    const bulk=node('div','pw-row');bulk.hidden=true;
    function markAll(test){for(const d of drafts)d.include.checked=test(d.entry());countDrafts()}
    bulk.append(btn('全选',()=>markAll(()=>true)),btn('只选枪械与配件',()=>markAll(r=>r.type==='枪械'||r.type==='配件')),btn('全不选',()=>markAll(()=>false)));
    const parts=node('datalist');parts.id='dmPatchPartList';
    for(const part of window.ArmoryData?.parts||[])parts.append(new Option(part.name,part.name));
    editor.append(editTop,raw,actions,bulk,summary,preview,footer,parts);
    box.append(inbox,editor);
    const metrics=node('div','pw-stats');
    const filters=node('div','pw-filters');
    const mode=select({'':'全部模式',...MODES},'筛选模式');
    const type=select({'':'全部类别',...Object.fromEntries(TYPES.map(v=>[v,v]))},'筛选类别');
    const review=select({'':'全部状态',plans:'关联我的配装',open:'待核对',done:'已核对'},'筛选状态');
    const query=input('搜索武器、地图、配装或日期',90);query.type='search';
    const reset=()=>{query.value=mode.value=type.value=review.value='';render()};
    filters.append(query,mode,type,review,btn('重置',reset));
    mode.onchange=type.onchange=review.onchange=query.oninput=()=>render();
    const scope=node('p','pw-hint');
    const timeline=node('div','pw-stack');
    box.append(metrics,filters,scope,timeline);
    let generation=0;
    function render(){
      const revision=++generation;
      plans=api.plans?.()||[];
      const selected=state.entries.map(r=>progress(state,r,plans));
      const related=new Set(selected.flatMap(it=>it.pending));
      const count=selected.filter(it=>!it.done).length;
      metrics.replaceChildren();
      for(const [filter,t,n] of [['','追踪条目',state.entries.length],['open','待核对',count],['plans','涉及配装 · 待核',related.size]]){
        const el=btn('',()=>{query.value=mode.value=type.value='';review.value=filter;render()},'pw-stat');
        el.append(node('span','',t),node('strong','',n));
        el.setAttribute('aria-pressed',String(!mode.value&&!type.value&&!query.value&&review.value===filter));metrics.append(el);
      }
      info.textContent='本机记录至 '+(state.entries[0]?.date||'—')+' · '+(isServer?'按需读取 Steam，缓存 5 分钟。':'可将中文 RSS 另存为 XML 后导入。');
      const needle=query.value.trim().toUpperCase();
      const shown=selected.filter(({r,hits,pending,done})=>{
        if(type.value&&r.type!==type.value)return false;
        if(mode.value&&!(r.mode===mode.value||r.mode==='all'||mode.value!=='all'&&r.mode==='mp'))return false;
        if(review.value==='open'&&done||review.value==='done'&&!done||review.value==='plans'&&(!hits.length||done))return false;
        return !needle||[r.date,r.title,r.detail,r.part,r.weapon,r.action,...(review.value==='plans'?pending:hits).map(h=>h.name)].join(' ').toUpperCase().includes(needle);
      });
      scope.textContent='显示 '+shown.length+' 条 · 按生效日排序。'+(mode.value&&mode.value!=='all'?'已包含通用变更。':'')+' 配件按保存名称匹配。核对按变更和配装分别记录。';
      timeline.replaceChildren();
      if(!shown.length){
        const empty=node('div','pw-empty');
        empty.append(node('p','',review.value==='plans'?'没有匹配的待核对配装。先在改枪页保存方案，或清除筛选。':'没有匹配条目，请尝试其他筛选。'),btn('清除筛选',reset));
        timeline.append(empty);
      }
      let date='';
      for(const {r,hits,pending,done} of shown){
        if(date!==r.date){date=r.date;timeline.append(node('h3','pw-date',date.replaceAll('-','.')))}
        const card=node('article','pw-card'+(done?' pw-done':''));
        const body=node('div','pw-body'),line=node('div','pw-row');
        line.append(node('span','pw-pill',MODES[r.mode]),node('span','pw-kind',r.type),node('h3','',r.title));
        if(r.source)line.append(link(r.source,baseKeys.has(key(r))?'内置来源':'参考链接'));
        if(!baseKeys.has(key(r)))line.append(node('small','pw-hint','本地添加'));
        body.append(line,node('p','pw-detail',r.detail));
        if(r.action)body.append(node('p','pw-hint',r.action));
        function toggleReview(items,mark){
          if(revision!==generation)return;
          const update=reviewed(state,r,plans,items,mark);
          store(update,mark?'已记录核对状态':'已恢复为待核对');
        }
        if(hits.length){
          const group=node('div','pw-row pw-plans');
          const pendingSet=new Set(pending);
          const hint=node('p','pw-hit','配装已核对 '+(hits.length-pending.length)+' / '+hits.length);
          if(state.done.has(key(r))&&pending.length)hint.textContent+=' · 有配装待单独核对';
          body.append(hint,group);
          for(const plan of hits){
            const checked=!pendingSet.has(plan),name=plan.name+(r.weapon?'':' · '+plan.weapon);
            const item=btn((checked?'✓ 已核对　':'待核对　')+name,()=>toggleReview([plan],!checked),'pw-plan');
            item.setAttribute('aria-pressed',String(checked));
            item.title=plan.weapon+' · '+(checked?'点击撤销核对':'核对这套配装');
            group.append(item);
          }
        }
        card.append(body);
        const ops=node('div','pw-tools pw-actions');
        if(r.weapon)ops.append(btn('查看改枪',()=>api.armory(r.weapon)));
        if(['枪械','配件','载具','弹药'].includes(r.type)&&api.range)ops.append(btn('靶场记录',()=>api.range(r.weapon)));
        if(!hits.length){
          const mark=btn(done?'✓ 已核对':'标记已核对',()=>toggleReview([],!done),done?'pw-checked':'pw-review');
          mark.setAttribute('aria-pressed',String(done));
          mark.title=done?'点击恢复待核对':'核对后点击，配装不会被自动修改';
          ops.append(mark);
        }
        if(!baseKeys.has(key(r)))ops.append(btn('删除',()=>{
          if(!confirm('删除这条本地变更记录？'))return;
          const next=new Set(state.done),reviews=new Map(state.reviews);
          next.delete(key(r));reviews.delete(key(r));
          store({entries:state.entries.filter(x=>x!==r),done:next,reviews},'已删除本地记录')
        },'pw-delete'));
        card.append(ops);timeline.append(card);
      }
    }
    function store(next,message){
      state=next;
      try{localStorage.setItem(STORE,bundle(next));feedback(message);api.toast?.(message)}
      catch{feedback('本机存储写入失败。已保留本次会话记录，关闭前请导出备份。',true)}
      render();
    }
    function exportState(){
      const blob=new Blob([bundle(state)],{type:'application/json;charset=utf-8'});
      const url=URL.createObjectURL(blob),el=node('a');
      el.href=url;el.download='DeltaMap-patches-'+chinaDate(Date.now())+'.json';el.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
    }
    function toggle(open){
      editor.hidden=!open;editing=open;editButton.textContent=open?'收起录入':'＋ 录入公告';
      if(open)editor.scrollIntoView({block:'nearest'})
    }
    let drafts=[];
    function clearEditor(){
      raw.value='';date.value=chinaDate(Date.now());source='';sourceLabel.textContent='手动录入';
      drafts=[];preview.replaceChildren();summary.textContent='';commit.hidden=true;bulk.hidden=true;
    }
    function inspect(){
      const candidates=parseAnnouncement(raw.value);
      drafts=[];preview.replaceChildren();commit.hidden=true;bulk.hidden=true;
      if(!candidates.length){summary.textContent='未识别到适用分区。请检查模式标题和项目符号，或手动录入。';return}
      if(candidates.length>80){summary.textContent='候选超过 80 条，请分段粘贴。';return}
      for(const r of candidates)addDraft(r);
    }
    function countDrafts(){
      const count=drafts.filter(d=>d.include.checked).length;
      summary.textContent='选中 '+count+' / '+drafts.length+' 条。核实日期、适用模式和具体型号，取消不相关的条目。';
      commit.hidden=!count;bulk.hidden=drafts.length<2;
    }
    function addDraft(r){
      const wrap=node('div','pw-draft');
      const include=node('input');include.type='checkbox';include.checked=true;include.onchange=countDrafts;
      const option=select(MODES,'适用模式');option.value=r.mode;
      const category=select(Object.fromEntries(TYPES.map(v=>[v,v])),'调整类别');category.value=r.type;
      const title=input('追踪标题',90);title.value=r.title;
      const value=input('变更内容',520);value.value=r.detail;
      const weapon=select({'':'不关联枪械',...Object.fromEntries(names().map(n=>[n,n]))},'关联武器');weapon.value=r.weapon||'';
      const part=input('限定配件名称',64);part.value=r.part||'';
      part.setAttribute('list',parts.id);
      const controls=node('div','pw-fields');
      controls.append(field('适用模式',option),field('类别',category),field('关联武器',weapon),field('限定配件',part));
      const head=node('div','pw-row');
      head.append(field('保留',include),title);
      wrap.append(head,controls,field('变更内容',value));
      preview.append(wrap);drafts.push({include,entry:()=>({
        date:date.value,source,mode:option.value,type:category.value,title:title.value,
        detail:value.value,weapon:weapon.value,part:part.value
      })});countDrafts();
    }
    function saveDraft(){
      const rows=drafts.filter(d=>d.include.checked).map(d=>d.entry());
      try{
        if(!rows.length)return;
        if(rows.some(r=>r.type==='配件'&&!r.part.trim()))throw Error('请填写要核对的配件名称。');
        if(rows.some(r=>!cleanEntry(r)))throw Error('请填写正确的生效日期、标题和变更内容。');
        const entries=merge(state.entries,rows),added=entries.length-state.entries.length;
        clearEditor();toggle(false);reset();
        store({...state,entries},'新增 '+added+' 条，跳过 '+(rows.length-added)+' 条相同记录。');
      }catch(err){summary.textContent=err.message}
    }
    function openArticle(item){
      if((drafts.length||raw.value.trim())&&!confirm('用所选公告替换当前草稿？'))return;
      clearEditor();source=item.url;sourceLabel.textContent=item.title;date.value=item.date;raw.value=item.text;
      toggle(true);inspect();editor.scrollIntoView({block:'start'})
    }
    function fillInbox(xml,from){
      feeds=readRSS(xml);
      const newest=feeds[0].date;
      const marker=state.entries[0]?.date||'';
      const newer=feeds.filter(f=>f.date>marker).length;
      feedback(from+' · 最新更新日 '+newest+'，比本机最新日期晚的公告有 '+newer+' 篇。请逐篇核对，同日也可能有遗漏。');
      inbox.hidden=false;inbox.replaceChildren();
      const row=node('div','pw-row');
      row.append(node('h3','','选取一篇公告'),btn('收起列表',()=>inbox.hidden=true));inbox.append(row);
      for(const f of feeds){
        const r=node('div','pw-row');r.append(btn(f.date+'  '+f.title,()=>openArticle(f)),link(f.url,'原文'));inbox.append(r)
      }
    }
    picker.onchange=async()=>{
      const file=picker.files?.[0];picker.value='';if(!file)return;
      try{
        if(file.size>2000000)throw Error('导入文件不能超过 2 MB。');
        const text=(await file.text()).trim();
        if(text.startsWith('{')){
          const next=restore(JSON.parse(text),state);
          const n=next.entries.length-state.entries.length;
          if(confirm('合并 '+n+' 条新记录及备份中的已核对状态？本机现有记录会保留。')){
            reset();store(next,'已合并 '+n+' 条新记录和核对状态。')
          }
        }else if(text.startsWith('<'))fillInbox(text,'已导入 RSS');
        else if(text.length<=80000&&text)openArticle({date:chinaDate(Date.now()),url:'',title:'文本文件 · 请核对生效日',text});
        else throw Error('请导入有效的 XML、JSON 或不超过 8 万字的公告文本。');
      }catch(e){feedback(e instanceof SyntaxError?'文件解析失败，原记录已保留。':e.message,true)}
    };
    async function checkNews(){
      if(!isServer||check.disabled)return;
      check.disabled=true;check.textContent='正在检查…';inbox.hidden=true;
      feedback('正在读取 Steam 中文更新公告，不会自动覆盖配装。');
      try{
        const res=await fetch('/api/pc-patches',{cache:'no-store',signal:AbortSignal.timeout(19000)});
        if(!res.ok)throw Error();
        fillInbox(await res.text(),'本次联网检查');
      }catch{
        feedback('未能读取 Steam 更新。可从中文 RSS 链接另存为 XML 再导入，或粘贴公告。已有记录不受影响。',true)
      }finally{check.disabled=false;check.textContent='检查 PC 公告'}
    }
    window.addEventListener('dm-plans',()=>{if(!root.hidden)render()});
    render();
  }
  window.PatchWatch={mount,parseAnnouncement,affected,readRSS,merge,restore,key,safeSource,progress,reviewed,bundle};
})();
