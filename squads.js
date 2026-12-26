(() => {
  'use strict';
  const colors = ['#d5f249', '#42a5ff', '#ffb43b', '#b47cff', '#ff5f55', '#ffffff'];
  const statusText = {todo:'待命', doing:'执行中', done:'已完成'};
  const clean = (value, length=80) => typeof value === 'string'
    ? Array.from(value.replace(/\s+/g,' ').trim()).slice(0,length).join('') : '';
  const validPoint = p => p && [p.x,p.y].every(n => Number.isFinite(n) && n >= 0 && n <= 4096)
    ? {x:p.x, y:p.y} : null;
  const objectiveName = name => clean(name,40).replace(/^据点\s*([A-Za-z]\d*)$/i,'$1').replace(/^[a-z]\d*$/,v=>v.toUpperCase());
  const teamKey = name => clean(name).replace(/\s*(?:小队|队)$/,'').toUpperCase();
  const fields = {squad:16, alias:22, role:24, task:120, signal:80, relief:80};

  // Keep editor-specific and future fields when a card is edited.
  function normalize(card={}) {
    const out = {...card};
    for (const [key,length] of Object.entries(fields)) out[key]=clean(card[key],length);
    out.id=clean(card.id,100);
    out.objective=objectiveName(card.objective);
    out.status=Object.hasOwn(statusText,card.status)?card.status:'todo';
    out.color=typeof card.color==='string' && /^#[\da-f]{6}$/i.test(card.color)?card.color.toLowerCase():colors[0];
    out.point=validPoint(card.point);
    return out;
  }
  // Only an explicit @recipient or a single legacy letter team can address a brief.
  // Words elsewhere may be examples, negatives or alternatives. Leave them alone.
  function handoff(card){
    const value=typeof card.relief==='string'?card.relief.trim():'';
    if(!value||!card.squad||card.status==='done')return null;
    const match=value.match(/^[@＠]([a-z0-9_-]{1,12}|[\p{L}\p{N}_-]{1,14}?(?:小队|队))(?:[\s,，:：]+(.*))?$/iu)
      ||value.match(/^([a-z]\s*(?:小队|队))$/i);
    if(!match||/[＠@]/.test(match[2]||''))return null;
    const id=teamKey(match[1]);
    if(!id||id==='替补'||id==='教练')return null;
    const owner=teamKey(card.squad);
    if(!owner)return null;
    return {id,owner,note:match[2]?.trim()||''};
  }
  function order(card) {
    const c=normalize(card);
    const callsign=[c.squad,c.alias].filter(Boolean).join(' · ');
    return [callsign,c.role,c.objective,c.task,c.signal&&'转点信号 '+c.signal,c.relief&&'接替 '+c.relief]
      .filter(Boolean).join('，');
  }
  function assignments(goals,cards) {
    const map=new Map();
    for(const goal of goals){
      const name=objectiveName(goal?.name);
      if(name && !map.has(name)) map.set(name,{name,point:validPoint(goal),teams:[]});
    }
    for(const entry of cards){
      const c=normalize(entry);
      const target=map.get(c.objective);
      if(c.squad&&c.status!=='done'&&target&&!target.teams.some(name=>teamKey(name)===teamKey(c.squad))){
        target.teams.push(c.squad);
      }
    }
    return [...map.values()];
  }
  function nextTeam(cards) {
    const assigned=new Set(cards.map(c=>teamKey(c.squad)));
    for(let i=0;i<26;i++){
      const code=String.fromCharCode(65+i);
      if(!assigned.has(code))return {squad:code+'队',color:colors[i%colors.length]};
    }
    return {squad:'',color:colors[cards.length%colors.length]};
  }
  function scopeOf(s) {
    return JSON.stringify([s.sessionId,s.id,s.mode,s.stage,s.floor,s.event,s.plan]);
  }
  function createId(){
    if(window.crypto?.randomUUID)return window.crypto.randomUUID();
    return 'squad-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  }

  function el(tag,cls,text){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  }
  function button(label,cls,onclick,title) {
    const b=el('button',cls,label);
    b.type='button';b.onclick=onclick;
    if(title)b.title=title;
    return b;
  }
  function attach(root,api) {
    const drafts=new Map();
    const top=el('div','sq-top'),main=el('div','sq-scroll');
    const bar=el('div','sq-line');
    const scope=el('div','sq-scope');
    const fallback=el('textarea','sq-copy');
    fallback.readOnly=true;fallback.hidden=true;
    fallback.setAttribute('aria-label','手动复制口令');
    top.append(bar,scope,fallback);root.replaceChildren(top,main);
    let lastKey='',visibleDraft=null,confirmId='',lastScope='';
    const state=()=>api.state();
    const active=key=>{const s=state();return s.editable && key===scopeOf(s)};
    const find=id=>state().cards.find(c=>c.id===id);
    async function copy(value) {
      fallback.hidden=true;
      try {
        await navigator.clipboard.writeText(value);
        api.toast('已复制小队口令');
      }catch{
        fallback.value=value;fallback.hidden=false;fallback.focus();fallback.select();
        api.toast('请复制已选中的口令');
      }
    }
    function start(card,goal) {
      const s=state(),key=scopeOf(s);
      if(!s.editable)return;
      const initial=card?normalize(card):normalize({...nextTeam(s.cards),id:createId(),objective:goal?.name,point:goal?.point});
      drafts.set(key,{id:card?.id,baseline:card&&JSON.stringify(card),value:initial,returnScroll:main.scrollTop});
      confirmId='';render();main.scrollTop=0;
    }
    function closeDraft(key){
      const draft=drafts.get(key);
      drafts.delete(key);render();main.scrollTop=draft?.returnScroll||0;
    }
    function header(s,draft){
      const title=draft?(draft.id?'编辑任务卡':'新建任务卡'):'小队任务';
      bar.replaceChildren(el('strong','',title));
      if(draft){
        bar.append(button('取消','sq-link',()=>closeDraft(scopeOf(s))));
      }else{
        if(s.cards.length)bar.append(button('复制全部','sq-link',()=>{
          const current=state();
          copy([current.name+' · '+current.scopeLabel,...current.cards.map(c=>'【'+statusText[normalize(c).status]+'】'+order(c))].join('\n'));
        }));
        if(s.editable)bar.append(button('＋ 新建','sq-primary',()=>start()));
        else bar.append(el('span','sq-note','只读'));
      }
      scope.textContent=[s.name,s.scopeLabel].filter(Boolean).join(' · ');
      scope.title=scope.textContent;
    }
    function list(s,key) {
      const fragment=document.createDocumentFragment(),goals=assignments(s.goals,s.cards);
      const done=s.cards.filter(c=>c.status==='done').length;
      const row=el('div','sq-line sq-progress');
      row.append(el('span','sq-note','当前范围'),el('span','sq-note','已完成 '+done+' / '+s.cards.length));
      fragment.append(row);
      if(goals.length){
        const chips=el('div','sq-goals');
        for(const g of goals){
          const assigned=g.teams.length>0;
          const text=g.name+(assigned?' · '+g.teams.length+' 队':' · 待分配');
          const chip=s.editable?button(text,'',()=>start(null,g),'为 '+g.name+' 新建任务'):el('span','',text);
          chip.className='sq-chip'+(assigned?'':' missing');
          if(assigned)chip.title=g.teams.join('、')+(s.editable?' · 点击增派小队':'');
          chips.append(chip);
        }
        fragment.append(chips);
        const note=s.editable?'点击据点可分配小队。':'';
        fragment.append(el('p','sq-note',note+'只统计待命和执行中的任务。'));
      }
      if(!s.cards.length){
        const empty=el('div','sq-empty');
        empty.append(el('strong','','当前范围还没有任务'),el('p','sq-note',s.editable?
          '从空白卡开始，填入小队、负责位置和行动口令。':'等待指挥官分配任务。'));
        if(s.editable)empty.append(button('新建空白任务','sq-link',()=>start()));
        fragment.append(empty);
      }
      for(const card of s.cards)fragment.append(cardView(s,key,card));
      main.replaceChildren(fragment);
    }
    function cardView(s,key,entry) {
      const c=normalize(entry),box=el('article','sq-card');
      const line=el('div','sq-line');
      box.dataset.status=c.status;
      box.style.setProperty('--team',c.color);
      line.append(el('strong','sq-code',[c.squad,c.alias].filter(Boolean).join(' · ')));
      if(s.editable){
        const st=el('select','sq-status');
        st.setAttribute('aria-label',c.squad+'任务状态');
        for(const [id,name] of Object.entries(statusText))st.add(new Option(name,id));
        st.value=c.status;
        st.onchange=()=>{
          const latest=find(c.id);
          if(active(key)&&latest)api.put({...latest,status:st.value});
          render();
        };
        line.append(st);
      }else line.append(el('span','sq-note',statusText[c.status]));
      box.append(line,el('div','sq-target',[c.objective,c.role].filter(Boolean).join(' · ')),
        el('p','sq-task',c.task));
      for(const [label,value] of [['转点',c.signal],['接替',c.relief]]){
        if(value)box.append(el('div','sq-detail',label+'　'+value));
      }
      const actions=el('div','sq-actions');
      if(s.editable&&confirmId===c.id){
        actions.append(el('span','sq-note','删除此卡？'),
          button('取消','sq-link',()=>{confirmId='';render()}),
          button('确认删除','sq-danger',()=>{
            const latest=find(c.id);confirmId='';
            if(active(key)&&latest){
              if(JSON.stringify(latest)===JSON.stringify(entry))api.remove(c.id);
              else api.toast('任务已更新，请重新确认');
            }
            render();
          }));
      }else{
        if(c.point)actions.append(button('定位','sq-link',()=>api.focus(c.point)));
        actions.append(button('复制口令','sq-link',()=>copy(order(c))));
        if(s.editable)actions.append(
          button('编辑','sq-link',()=>{const current=find(c.id);if(active(key)&&current)start(current)}),
          button('删除','sq-subtle',()=>{confirmId=c.id;render()}));
      }
      box.append(actions);return box;
    }
    function edit(s,key,draft){
      const form=el('form','sq-edit'),d=draft.value;
      const goals=assignments(s.goals,s.cards);
      const putField=(label,key,placeholder,required=false,area=false)=>{
        const group=el('label','sq-field',label+(required?' *':''));
        const inp=el(area?'textarea':'input','sq-input');
        inp.name=key;inp.autocomplete='off';inp.placeholder=placeholder;
        inp.maxLength=fields[key]||40;inp.value=d[key];inp.required=required;
        if(area)inp.rows=2;
        inp.oninput=()=>{d[key]=inp.value};
        group.append(inp);return group;
      };
      const line=el('div','sq-split');
      line.append(putField('小队代号','squad','A 队',true),putField('呼号','alias','如 先锋'));
      const colorsRow=el('div','sq-colors');
      colorsRow.append(el('span','sq-note','地图色标'));
      const options=colors.includes(d.color)?colors:[...colors,d.color];
      const updateColors=()=>{for(const sw of colorsRow.querySelectorAll('button'))sw.setAttribute('aria-pressed',String(sw.dataset.color===d.color))};
      options.forEach((color,i)=>{
        const name=['黄绿','蓝色','橙色','紫色','红色','白色','自定义'][i];
        const sw=button('','sq-color',()=>{d.color=color;updateColors()},name);
        sw.setAttribute('aria-label',name);sw.style.setProperty('--team',color);sw.dataset.color=color;colorsRow.append(sw);
      });
      updateColors();
      form.append(line,colorsRow,putField('角色分工','role','如 留守、机动支援或载具接应'));
      const objective=putField('目标位置','objective','选择据点或输入自定名称',true);
      const input=objective.querySelector('input');
      form.append(objective);
      const chips=el('div','sq-goals'),coords=el('div','sq-position');
      function updatePoint(){
        const selected=objectiveName(d.objective);
        for(const b of chips.querySelectorAll('button'))b.setAttribute('aria-pressed',String(selected===b.dataset.goal));
        coords.replaceChildren(button(d.point?'重新选点':'地图选点','sq-link',()=>{
          if(!active(key))return;
          api.pick(p=>{
            if(!active(key)||drafts.get(key)!==draft)return;
            const point=validPoint(p);
            if(point){d.point=point;draft.manual=true}
            updatePoint();
          });
        }));
        if(d.point){
          coords.append(el('small','sq-note','已定位 '+Math.round(d.point.x)+' / '+Math.round(d.point.y)),
            button('移除','sq-subtle',()=>{d.point=null;draft.manual=false;updatePoint()}));
        }else coords.append(el('span','sq-note','可选，标出具体位置'));
      }
      input.addEventListener('input',()=>{
        const goal=goals.find(g=>g.name===objectiveName(input.value));
        if(!draft.manual)d.point=goal?.point||null;
        updatePoint();
      });
      for(const g of goals){
        const b=button(g.name,'sq-chip',()=>{
          input.value=d.objective=g.name;
          draft.manual=false;d.point=g.point;updatePoint();
        },g.teams.length?'已分配 '+g.teams.join('、'):'待分配');
        b.dataset.goal=g.name;chips.append(b);
      }
      if(goals.length)form.append(chips);
      updatePoint();
      const relief=putField('接替安排','relief','例 @C队 到位后接防');
      const recipient=el('span','sq-note');
      recipient.setAttribute('aria-live','polite');
      const preview=()=>{
        const link=handoff(d);
        recipient.textContent=d.status==='done'?'已完成的任务不列入简报。':link?(link.owner===link.id?'请核对，接替队与原队相同。':'交接信息也会列入 '+link.id+' 队简报。'):
          d.relief.trim()?'仅保留原文。指定接替队可写 @C队 加空格和说明。':'用 @C队 指定一队，后面可加空格和说明。';
      };
      preview();
      relief.addEventListener('input',preview);line.addEventListener('input',preview);
      form.append(coords,putField('具体任务','task','例 先到 B1 留守，等待二队报点',true,true),
        putField('转点口令','signal','例 听到“到位”后转向 B2'),
        relief,recipient);
      const warning=el('div','sq-conflict');warning.hidden=true;warning.setAttribute('role','alert');
      const foot=el('div','sq-bottom'),save=el('button','sq-primary',draft.id?'保存修改':'创建任务');
      save.type='submit';
      foot.append(button('取消','sq-link',()=>closeDraft(key)),save);
      form.append(warning,foot);
      form.onsubmit=e=>{
        e.preventDefault();if(!active(key)||drafts.get(key)!==draft)return;
        const latest=draft.id&&find(draft.id);
        const changed=draft.id&&(!latest||JSON.stringify(latest)!==draft.baseline);
        const dto=normalize({...d,...Object.fromEntries(new FormData(form))});
        for(const name of ['squad','objective','task']){
          if(!dto[name]){api.toast('请填写小队代号、目标和任务');form.elements.namedItem(name).focus();return}
        }
        if(changed){
          // Remote edits are never overwritten by the old draft.
          warning.hidden=false;
          warning.replaceChildren(el('div','',latest?'这张卡已被其他队员更新。':'这张卡已被移除。'),
            button('另存为新任务','sq-link',()=>{
              if(!active(key)||drafts.get(key)!==draft)return;
              const fresh={id:createId(),point:d.point,color:d.color,status:'todo'};
              for(const name of [...Object.keys(fields),'objective'])fresh[name]=d[name];
              draft.id=null;draft.value=fresh;visibleDraft=null;render();
              main.scrollTop=0;api.toast('已转为新卡草稿，请确认后创建');
            }));
          warning.scrollIntoView({block:'nearest'});return;
        }
        drafts.delete(key);
        api.put(dto);render();
        const cardIndex=state().cards.findIndex(c=>c.id===dto.id);
        const saved=main.querySelectorAll('.sq-card')[cardIndex];
        saved?.scrollIntoView({block:'nearest'});
      };
      main.replaceChildren(form);
    }
    function render(){
      const s=state(),key=scopeOf(s);
      if(lastScope!==key){
        lastScope=key;confirmId='';main.scrollTop=0;fallback.hidden=true;
      }
      const draft=s.editable?drafts.get(key):null;
      if(draft&&visibleDraft===draft)return;
      const stamp=JSON.stringify([key,s.editable,s.name,s.scopeLabel,s.goals,s.cards,confirmId]);
      if(!draft&&!visibleDraft&&lastKey===stamp)return;
      visibleDraft=draft;lastKey=stamp;fallback.hidden=true;
      header(s,draft);
      if(draft)edit(s,key,draft);else list(s,key);
    }
    function reset(){
      drafts.clear();lastKey='';visibleDraft=null;confirmId='';lastScope='';
      render();
    }
    render();
    return {render,reset};
  }
  window.Squads=Object.freeze({attach,normalize,assignments,order,nextTeam,scopeOf,handoff});
})();
