(() => {
  'use strict';

  // All calculations here concern the game. Source data are a partial, dated snapshot.
  const data = window.ArmoryData;
  const guns = new Map(data.weapons.map(w => [w.id,w]));
  const parts = new Map(data.parts.map(p => [p.name,p]));
  const attrs = ['后坐力控制','操控速度','据枪稳定','腰际射击'];
  const boxes = ['枪管','枪口','前握把','枪托','弹匣','瞄具','后握把','护木','功能配件','枪身套件','组合瞄具','枪托垫','托腮板','附加枪托','装填配件'];
  const benchKey = 'deltamap-armory-v1';
  const draftKey = 'deltamap-armory-draft-v1';
  const clean = (s, n=128) => String(s??'').trim().slice(0,n);
  const limits = {power:99,velocity:100,rate:100,reach:100,capacity:999};
  const sameName = s => clean(s).toUpperCase().replace(/(突击步枪|射手步枪|冲锋枪|狙击步枪|霰弹枪|轻机枪|手枪)$/,'').replace(/[^A-Z0-9\u4e00-\u9fff]/g,'');
  const resolve = name => data.weapons.find(w=>w.name===name||w.id===name||sameName(w.name)===sameName(name));
  const round = n => Math.round((n+Number.EPSILON)*100)/100;
  const display = n => Number.isFinite(n)?String(round(n)):'—';
  const signed = n => (n>0?'+':'')+display(n);
  const deltaText = n => n>0?'up':n<0?'down':'flat';
  const eligible = (part,gun) => part.fit.includes(gun.id);
  const cap = (value,lo,hi) => Math.min(hi,Math.max(lo,Number(value)||0));
  function customPart(raw) {
    if (!raw || !boxes.includes(raw.slot) || !clean(raw.name)) return null;
    const p = {slot:raw.slot,name:clean(raw.name,48),custom:true,
      delta:attrs.map((_,i)=>cap(raw.delta?.[i],-100,100))};
    for (const [k,max] of Object.entries(limits)) {
      if(raw[k]!==''&&raw[k]!=null&&Number.isFinite(Number(raw[k]))){
        const v=cap(raw[k], k==='capacity'?0:-99, max);
        if(v)p[k]=k==='capacity'?Math.round(v):v;
      }
    }
    return p;
  }
  // Single-line game codes are opaque text. Keep old values intact on load
  // and reject incomplete replacements before writing either draft or save.
  const maxCodeLength=2048;
  function codeError(value){
    if(/[\r\n\u2028\u2029]/.test(value))return '请一次只粘贴一条单行改枪码';
    if(value.length>maxCodeLength)return '改枪码最多 '+maxCodeLength+' 字符';
    return '';
  }
  function bindCode(field,getBuild,saveDraft,inform){
    field.oninput=()=>{
      const current=getBuild(),reason=codeError(field.value);
      if(reason){field.value=current.code;inform(reason+'，已保留原内容');return}
      const next=field.value.trim();
      if(next!==current.code){current.code=next;saveDraft()}
    };
    field.onpaste=e=>{
      const raw=e.clipboardData?.getData('text/plain');
      if(!raw)return;
      const text=raw.trim(),previous=field.value;
      const start=field.selectionStart??previous.length,end=field.selectionEnd??start;
      const reason=codeError(previous.slice(0,start)+text+previous.slice(end));
      if(reason||!text){
        e.preventDefault();inform((reason||'粘贴内容为空')+'，已保留原内容');return;
      }
      if(raw!==text){
        e.preventDefault();
        field.setRangeText(text,start,end,'end');field.oninput();
      }
    };
    field.ondrop=e=>{
      const raw=e.dataTransfer?.getData('text/plain');
      if(raw&&(!raw.trim()||codeError(raw.trim()))){
        e.preventDefault();inform('请粘贴一条完整的单行改枪码，已保留原内容');
      }
    };
  }
  function cleanBuild(gun,raw) {
    const slots={};
    for (const input of Array.isArray(raw?.parts)?raw.parts:[]) {
      const standard=parts.get(input);
      const p=standard&&eligible(standard,gun)?standard:customPart(input);
      if(p)slots[p.slot]=p;
    }
    if(slots['枪管']?.integrated)delete slots['枪口'];
    return {parts:Object.values(slots),note:clean(raw?.note,200),code:typeof raw?.code==='string'?raw.code.trim():''};
  }
  function packed(build){
    return {parts:build.parts.map(p=>p.custom?p:p.name),note:build.note,code:build.code};
  }
  function calculate(gun,build,distance) {
    const values=build.parts;
    const factor=k=>Math.max(.01,1+values.reduce((s,p)=>s+(p[k]||0),0)/100);
    const delta=attrs.map((_,i)=>values.reduce((s,p)=>s+p.delta[i],0));
    const override=values.find(v=>v.customBands);
    const damage=(override?.baseDamage??gun.damage)*factor('power'),rpm=gun.rpm*factor('rate');
    const speed=values.some(v=>v.unknownSpeed)?null:(override?.baseSpeed??gun.speed)*factor('velocity');
    const range=(override?.customBands[1][0]??gun.range)*factor('reach');
    const mag=(values.find(p=>p.capacity)?.capacity||gun.mag)+values.reduce((s,p)=>s+(p.extraAmmo||0),0);
    const bands=(override?.customBands||gun.bands).map(([start,m])=>[round(start*factor('reach')),m]);
    const multiplier=bands.filter(([start])=>start<=distance).at(-1)?.[1]??(distance<range?100:null);
    const at=multiplier==null?null:damage*multiplier/100;
    return {damage,rpm,speed,range,mag,delta,bands,at,multiplier};
  }
  function setPart(build,part){
    build.parts=build.parts.filter(p=>p.slot!==part.slot&&!(part.integrated&&p.slot==='枪口')&&!(part.slot==='枪口'&&p.integrated));
    build.parts.push(part);
  }
  function read(key, fallback){
    try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
  }
  function write(key, value){
    try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}
  }
  const stored=read(benchKey,[]);
  let saved=(Array.isArray(stored)?stored:[]).flatMap(raw=>{
    const gun=guns.get(raw?.gun);
    if(!gun||typeof raw.id!=='string'||!clean(raw.name))return [];
    const reviewId=typeof raw.reviewId==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(raw.reviewId)?raw.reviewId:raw.id;
    return [{id:raw.id,reviewId,name:clean(raw.name,52),gun:gun.id,build:packed(cleanBuild(gun,raw.build))}];
  });
  const newId=()=>window.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  // Rotate the opaque review id only when the actual saved setup changes.
  // Neither the share code nor a copy of the build belongs in a patch backup.
  function reviewId(previous,build){
    const signature=b=>JSON.stringify([b.code||'',b.parts.map(p=>JSON.stringify(p)).sort()]);
    return signature(previous.build)===signature(build)?previous.reviewId||previous.id:newId();
  }
  function getPlans(withReviewId=false){
    return saved.map(p=>({name:p.name,weapon:guns.get(p.gun).name,parts:p.build.parts.map(v=>typeof v==='string'?v:v.name),
      ...(withReviewId?{reviewId:p.reviewId}:{})}));
  }
  const cache=read(draftKey,{});
  const drafts=new Map();
  for(const [id,state] of Object.entries(cache?.plans||{})){
    if(!guns.has(id))continue;
    const gun=guns.get(id);
    drafts.set(id,[cleanBuild(gun,state?.[0]),cleanBuild(gun,state?.[1])]);
  }
  let root,api,observer,gun=guns.get(cache?.gun)||resolve('M4A1'),slot='全部',target=cache?.target===1?1:0;
  let distance=Math.round(cap(cache?.distance??30,0,250)),sourceFilter='',warned=false;
  function builds(){
    if(!drafts.has(gun.id))drafts.set(gun.id,[cleanBuild(gun),cleanBuild(gun)]);
    return drafts.get(gun.id);
  }
  const active=()=>builds()[target];
  const q=id=>root.querySelector('#ar-'+id);
  const notify=message=>api?.toast?.(message);
  // Continuous input updates the preview immediately. Serialize all A/B drafts
  // once per 300 ms of continuous editing, or when the user finishes the edit.
  let draftTimer=null;
  function scheduleDraft(){
    if(draftTimer===null)draftTimer=setTimeout(draft,300);
  }
  function flushDraft(){
    if(draftTimer!==null)draft();
  }
  function draft(){
    if(draftTimer!==null){clearTimeout(draftTimer);draftTimer=null}
    const plans=Object.fromEntries(Array.from(drafts,([id,pair])=>[id,pair.map(packed)]));
    if(!write(draftKey,{gun:gun.id,target,distance,plans})&&!warned){
      notify('本机存储不可用，草稿仅保留至关闭页面');warned=true;
    }
  }
  function changeSaved(next){
    if(!write(benchKey,next)){notify('无法写入本地存储，操作未保存');return false}
    saved=next;
    renderSaved();
    window.dispatchEvent(new Event('dm-plans'));
    return true;
  }
  function node(tag,cls,content){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(content!=null)el.textContent=content;
    return el;
  }
  function button(label,action,cls,title){
    const b=node('button',cls,label);
    b.type='button';b.onclick=action;
    if(title)b.title=title;
    return b;
  }
  function pressed(b,value){b.setAttribute('aria-pressed',String(value));return b}
  function renderPicker(){
    const term=sameName(q('search').value);
    const group=q('group').value;
    const list=data.weapons.filter(w=>(!group||w.group===group)&&(!term||sameName(w.name).includes(term)));
    q('weapons').replaceChildren(...list.map(w=>new Option(w.name+' · '+w.group,w.id,false,w===gun)));
    q('weapons').disabled=!list.length;
    q('select').disabled=!list.length;
    q('matches').textContent=list.length+' / '+data.weapons.length;
    if(!list.length)q('weapons').append(new Option('无匹配武器',''));
  }
  function selectGun(next,reset=true){
    if(!next)return;
    gun=next;slot='全部';sourceFilter='';
    q('part-search').value='';q('plan-name').value='';
    if(reset){q('search').value='';q('group').value=''}
    q('custom').reset();q('custom-box').open=false;
    renderPicker();render();draft();
  }
  function openWeapon(name){
    const next=resolve(name);
    if(!next){notify('目录暂未收录该型号');return false}
    if(root)selectGun(next);else gun=next;
    return true;
  }
  const compatible=()=>data.parts.filter(p=>eligible(p,gun));
  function renderSlots(){
    const options=compatible();
    const selected=active().parts;
    const available=boxes.filter(k=>options.some(o=>o.slot===k)||selected.some(o=>o.slot===k));
    if(!available.includes(slot))slot='全部';
    const tabs=q('slots');tabs.replaceChildren();
    for(const k of ['全部',...available]){
      const count=options.filter(o=>k==='全部'||o.slot===k).length;
      const on=selected.some(o=>o.slot===k);
      const b=button((on?'✓ ':'')+k+' '+count,()=>{slot=k;sourceFilter='';q('part-search').value='';q('custom-slot').value=k==='全部'?'枪管':k;renderSlots();renderOptions()},'ar-tab');
      tabs.append(pressed(b,k===slot))
    }
    const mounted=q('mounted');
    mounted.replaceChildren();
    for(const p of selected){
      const b=button('',()=>{active().parts=active().parts.filter(v=>v!==p);render();draft()},'ar-installed','卸下 '+p.name);
      b.append(node('small','',p.slot),node('span','',(p.custom?'自填 · ':'')+p.name),node('b','','×'));
      mounted.append(b)
    }
    if(!selected.length)mounted.append(node('p','ar-muted','当前为原厂配置，点选配件即可试装。'));
    q('num').textContent=selected.length+' 件';
    q('remove').disabled=!selected.length;
  }
  const shortLabels=['后控','操控','稳定','腰射'];
  function describe(p){
    const bits=[];
    if(p.velocity&&p.velocity===p.reach)bits.push('初速和射程 '+signed(p.velocity)+'%');
    else{
      if(p.velocity)bits.push('初速 '+signed(p.velocity)+'%');
      if(p.reach)bits.push('射程 '+signed(p.reach)+'%');
    }
    if(p.rate)bits.push('射速 '+signed(p.rate)+'%');
    if(p.power)bits.push('肉伤 '+signed(p.power)+'%');
    if(p.capacity)bits.push('弹匣 '+p.capacity+' 发');
    if(p.extraAmmo)bits.push('弹量 '+signed(p.extraAmmo));
    if(p.integrated)bits.push('一体消音 · 占用枪口');
    if(p.special)bits.push(p.special);
    return bits.join(' · ');
  }
  function renderOptions(){
    const list=q('options'),visible=compatible().filter(p=>(slot==='全部'||p.slot===slot)&&(!sourceFilter||p.name.toLowerCase().includes(sourceFilter)));
    list.replaceChildren();list.scrollTop=0;
    q('available').textContent='匹配 '+visible.length+' 件';
    for(const p of visible){
      const prior=active().parts.find(o=>o.slot===p.slot);
      const fitted=prior===p;
      const b=pressed(button('',()=>{
        const top=list.scrollTop;
        const conflict=active().parts.find(v=>p.integrated&&v.slot==='枪口'||v.integrated&&p.slot==='枪口');
        if(fitted)active().parts=active().parts.filter(o=>o!==p);else setPart(active(),p);
        render();draft();list.scrollTop=top;
        if(conflict)notify('一体消音与枪口互斥，已卸下 '+conflict.name);
        else if(prior&&!fitted)notify('已替换同槽位的 '+prior.name);
      },'ar-part'),fitted);
      const heading=node('div','ar-piece');
      heading.append(node('small','ar-badge',p.slot),node('b','',p.name),node('span','ar-act',fitted?'卸下':prior?'替换':'装入'));
      const info=node('div','ar-deltas');
      p.delta.forEach((n,i)=>{if(n!==0)info.append(node('small','ar-'+deltaText(n),shortLabels[i]+' '+signed(n)))});
      b.append(heading);
      if(info.childNodes.length)b.append(info);
      if(describe(p))b.append(node('small','ar-note',describe(p)));
      if(!info.childNodes.length&&!describe(p))b.append(node('small','ar-note','仅记配件，不计额外效果'));
      list.append(b)
    }
    if(!visible.length)list.append(node('p','ar-muted','筛选结果为空。可修改关键词或手动补录游戏内显示的属性。'));
  }
  function graph(pair){
    const c=q('chart'),ctx=c.getContext('2d');
    const scale=Math.min(3,window.devicePixelRatio||1),w=Math.max(245,c.clientWidth||320),h=136;
    c.width=Math.round(w*scale);c.height=Math.round(h*scale);
    ctx.scale(scale,scale);
    const start=7,end=w-15,floor=h-24,top=19;
    const max=Math.max(100,distance,...pair.flatMap(s=>s.bands.map(b=>b[0]+8)));
    const peak=Math.max(...pair.map(s=>s.damage))*1.1;
    const x=n=>start+(end-start)*n/max,y=n=>floor-n/peak*(floor-top);
    function line(x1,y1,x2,y2,color){ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
    ctx.lineWidth=1;ctx.font='11px system-ui';ctx.fillStyle='#a4aea0';
    for(let i=0;i<=4;i++)line(start,top+(floor-top)*i/4,end,top+(floor-top)*i/4,'#313b2e');
    for(let i=0;i<=4;i++){
      const n=max*i/4;
      ctx.textAlign=i===4?'right':i===0?'left':'center';ctx.fillText(Math.round(n)+' m',x(n),h-5)
    }
    for(const idx of [1-target,target]){
      const stat=pair[idx],color=idx?'#8bcaff':'#d5f249';
      ctx.lineWidth=idx===target?2:3;
      ctx.setLineDash(idx===target?[]:[4,3]);
      const bands=stat.bands;
      bands.forEach(([a,m],i)=>{
        const b=bands[i+1]?.[0]??max,yy=y(stat.damage*m/100);
        if(i)line(x(a),y(stat.damage*bands[i-1][1]/100),x(a),yy,color);
        line(x(a),yy,x(b),yy,color);
      });
      ctx.setLineDash([]);
      if(stat.at!=null){
        ctx.beginPath();ctx.arc(x(distance),y(stat.at),3.5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
      }
    }
    ctx.lineWidth=1;ctx.setLineDash([3,3]);line(x(distance),13,x(distance),floor,'#e4f0e1aa');
    ctx.fillStyle='#d9e2d5';ctx.textAlign='center';ctx.fillText(distance+' m',Math.max(25,Math.min(end-18,x(distance))),10)
  }
  function renderStats(){
    const pair=builds().map(b=>calculate(gun,b,distance));
    q('distance-text').textContent=distance+' 米';
    q('distance').value=distance;
    q('stats').replaceChildren();
    const entries=[
      ['原始肉伤','damage',''],['射速','rpm','RPM'],['初速','speed','m/s'],
      [gun.name==='R93'?'首段转折':'首段射程','range','m'],['弹容量','mag','发'],
      [distance+' m 肉伤','at','']
    ];
    entries.forEach(([label,key,unit])=>{
      const tr=node('tr'),a=pair[0][key],b=pair[1][key];
      tr.append(node('td','',label),node('td','ar-a',display(a)),node('td','ar-b',display(b)),
        node('td','ar-'+deltaText(a==null||b==null?0:b-a),a==null||b==null?'待核':signed(b-a)));
      if(unit)tr.firstChild.append(node('small','',unit));
      q('stats').append(tr)
    });
    const metrics=q('point-stats');metrics.replaceChildren();
    attrs.forEach((name,i)=>{
      const row=node('div','ar-score');
      row.append(node('span','',name));
      for(const [index,stat] of pair.entries()){
        const cell=node('div','ar-score-val');
        const v=stat.delta[i];
        const line=node('i','ar-fill '+(v<0?'ar-neg':''));line.style.width=Math.min(50,Math.abs(v)*1.66)+'%';
        const track=node('span','ar-scale');track.append(line);
        cell.append(track,node('b',index?'ar-b':'ar-a',signed(v)));
        row.append(cell)
      }
      metrics.append(row)
    });
    q('caution').textContent=[
      gun.group==='霰弹枪'?'霰弹枪仅显示目录肉伤，不乘弹丸数。':'',
      gun.name==='R93'?'R93 的社区数据在 0 m 处出现重复分段，保留后一个倍率供核对。':'',
      gun.name==='AN94突击步枪'?'AN94 的前三发射速变化未模拟。':'',
      builds().some(b=>b.parts.some(p=>p.custom))?'含自填配件，适配与数值由你确认。':'',
      builds().some(b=>b.parts.some(p=>p.unknownSpeed))?'该枪管初速存在多种修正，暂不估算。':''
    ].filter(Boolean).join(' ');
    graph(pair)
  }
  function renderSaved(){
    const out=q('plans');out.replaceChildren();
    q('saved-count').textContent=saved.length+' 份';
    if(!saved.length)out.append(node('small','ar-muted','可将两组分别存档，供版本追踪核查受影响的配件。'));
    for(const p of saved){
      const w=guns.get(p.gun),r=node('div','ar-saved');
      const desc=node('div','');
      desc.append(node('b','',p.name),node('small','',w.name+' · '+p.build.parts.length+' 件'));
      const use=button('载入 '+(target?'B':'A'),()=>{
        const prev=drafts.get(p.gun)?.[target];
        if((prev?.parts.length||prev?.code||prev?.note)&&!confirm('载入后将替换当前组的草稿，继续吗？'))return;
        if(gun.id!==p.gun)selectGun(w);
        builds()[target]=cleanBuild(gun,p.build);
        render();q('plan-name').value=p.name;draft();
        q('weapons').scrollIntoView({block:'nearest'});
        notify('已载入 '+p.name)
      });
      const erase=button('删除',()=>{if(confirm('删除本机方案「'+p.name+'」？'))changeSaved(saved.filter(v=>v!==p))});
      r.append(desc,use,erase);out.append(r)
    }
  }
  function codeHint(){
    const code=active().code,tip=q('code-hint');
    tip.textContent=codeError(code)||(code.length===220?'当前长度恰好达到旧版 220 字符上限，请对照游戏原码核对末尾。':'');
    tip.hidden=!tip.textContent;
  }
  function render(){
    const letter=target?'B':'A';
    q('model').textContent=gun.name;
    q('class').textContent=gun.group;
    q('wiki').href=data.source+'weapons/'+gun.id+'/';
    q('save').textContent='保存 '+letter;
    q('copy').textContent=target?'复制 B 到 A':'复制 A 到 B';
    q('code').value=active().code;q('note').value=active().note;codeHint();
    pressed(q('a'),target===0);pressed(q('b'),target===1);
    q('a').textContent='A 组 · '+builds()[0].parts.length+' 件';
    q('b').textContent='B 组 · '+builds()[1].parts.length+' 件';
    renderSlots();renderOptions();renderStats();renderSaved();
  }
  function mount(container,bridge){
    api=bridge;
    if(root===container&&q('model')){render();return}
    if(!root){
      window.addEventListener('pagehide',flushDraft);
      document.addEventListener('visibilitychange',()=>{if(document.hidden)flushDraft()});
    }
    root=container;
    root.innerHTML=`
    <div class="ar-space">
      <div class="ar-row ar-head">
        <div><div class="ar-title"><h2>全面战场改枪台</h2><span class="ar-badge">S12 · 社区参考</span></div>
        <p class="ar-muted" id="ar-stamp"></p></div>
        <div class="ar-row"><button type="button" id="ar-updates">版本追踪</button><button type="button" id="ar-range">靶场对照 ↗</button></div>
      </div>
      <div class="ar-picker">
        <input id="ar-search" type="search" placeholder="搜索武器型号" aria-label="搜索武器">
        <select id="ar-group" aria-label="武器类别"></select>
        <select id="ar-weapons" aria-label="武器型号"></select>
        <button id="ar-select" type="button">选用</button>
        <small id="ar-matches"></small>
      </div>
      <div class="ar-cols">
        <div class="ar-box">
          <div class="ar-row ar-head">
            <div><div class="ar-title"><h3 id="ar-model"></h3><span id="ar-class"></span></div>
            <a id="ar-wiki" target="_blank" rel="noopener">查看社区原厂资料 ↗</a></div>
            <div class="ar-row ar-groups"><button type="button" id="ar-a" aria-pressed="true"></button><button type="button" id="ar-b" aria-pressed="false"></button></div>
          </div>
          <div class="ar-row ar-head"><b>已装配 <span id="ar-num"></span></b><div class="ar-row"><button id="ar-copy" type="button"></button><button id="ar-remove" type="button">卸下全部</button></div></div>
          <div id="ar-mounted"></div>
          <div class="ar-row ar-head"><b>选择配件 <small id="ar-available"></small></b>
            <input type="search" id="ar-part-search" placeholder="按名称过滤" aria-label="筛选配件"></div>
          <div id="ar-slots"></div>
          <div id="ar-options"></div>
          <small>同槽位单选。已核对单件适配型号，前置导轨、互斥和精校请在游戏内确认。</small>
          <details id="ar-custom-box">
            <summary>补录配件与属性</summary>
            <form id="ar-custom" class="ar-custom">
              <label>配件名称<input id="ar-custom-name" required maxlength="48" placeholder="按游戏面板填写"></label>
              <label>槽位<select id="ar-custom-slot"></select></label>
              <div id="ar-extra"></div>
              <small>填写变化量，未填项沿用原值。弹容量填改装后的总发数。补录将替换当前组同槽位的配件。</small>
              <button class="ar-primary" type="submit">装入当前组</button>
            </form>
          </details>
        </div>
        <div class="ar-stack">
          <div class="ar-box">
            <div class="ar-row ar-head"><b>属性对照</b><small>当前距离 <strong id="ar-distance-text"></strong></small></div>
            <input type="range" min="0" max="250" step="1" value="30" id="ar-distance" aria-label="游戏内测试距离（米）">
            <table class="ar-stat"><thead><tr><th>预估值</th><th class="ar-a">A 组</th><th class="ar-b">B 组</th><th>B − A</th></tr></thead><tbody id="ar-stats"></tbody></table>
            <div class="ar-row ar-head"><b>分段肉伤</b><small>实线为当前组，虚线为对照组</small></div>
            <canvas id="ar-chart" height="136" aria-label="两组的游戏距离与肉伤变化折线"></canvas>
            <div class="ar-row ar-head"><b>相对原厂面板变化</b><small>合计面板点数，含展示加成</small></div>
            <div id="ar-point-stats"></div>
            <div id="ar-caution"></div>
            <small>同项百分比相加后应用于原厂值，射程修正等比缩放各段距离，仅供估算。未模拟命中部位、特殊效果和实际弹着下坠。</small>
          </div>
          <div class="ar-box">
            <div class="ar-row ar-head"><b>当前组存档</b><small>仅此浏览器</small></div>
            <input id="ar-code" aria-label="单行改枪码，最多 ${maxCodeLength} 字符" aria-describedby="ar-code-hint" autocomplete="off" spellcheck="false" placeholder="粘贴单行改枪码备查，不解析">
            <small id="ar-code-hint" hidden></small>
            <input id="ar-note" maxlength="200" aria-label="精校备注" placeholder="精校备注，仅作记录">
            <div class="ar-row"><input id="ar-plan-name" maxlength="52" aria-label="方案名称" placeholder="方案名称"><button class="ar-primary" id="ar-save" type="button"></button></div>
            <div class="ar-row ar-head"><b>已存方案</b><small id="ar-saved-count"></small></div><div id="ar-plans"></div>
          </div>
        </div>
      </div>
      <div class="ar-links"><a href="https://dfttk.com/wiki/battlefield/weapons/" target="_blank" rel="noopener">DFTTK 武器目录 ↗</a>
        <a href="https://dfttk.com/wiki/battlefield/parts/" target="_blank" rel="noopener">DFTTK 配件目录 ↗</a>
        <span>资料离线内置，打开来源链接需联网。方案可在本机版本追踪中检索。</span></div>
    </div>`;
    q('stamp').textContent=data.weapons.length+' 型武器 · '+data.parts.length+' 件代表性配件 · '+data.checked+' 核对';
    q('group').append(new Option('全部类别',''),...Array.from(new Set(data.weapons.map(w=>w.group)),g=>new Option(g,g)));
    q('custom-slot').append(...boxes.map(b=>new Option(b,b)));
    const extra=[...attrs.map((label,i)=>['point'+i,label+'（点）']),['power','肉伤 %'],['velocity','初速 %'],['rate','射速 %'],['reach','射程 %'],['capacity','总弹容量']];
    for(const [key,title] of extra){
      const label=node('label','',title),field=node('input');
      Object.assign(field,{type:'number',name:key,placeholder:'—',min:key==='capacity'?1:key.startsWith('point')?-100:-99,max:limits[key]||100,step:key==='capacity'?1:'any'});
      label.append(field);q('extra').append(label);
    }
    q('custom').onsubmit=e=>{
      e.preventDefault();
      const fields=Object.fromEntries(new FormData(q('custom')));
      const p=customPart({...fields,name:q('custom-name').value,slot:q('custom-slot').value,delta:attrs.map((_,i)=>fields['point'+i])});
      if(!p)return notify('请填写配件名称');
      setPart(active(),p);q('custom').reset();q('custom-box').open=false;
      render();draft();notify('已装入自填配件');
    };
    q('search').oninput=renderPicker;
    q('search').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)selectGun(guns.get(q('weapons').value),false)};
    q('group').onchange=()=>{q('search').value='';renderPicker();selectGun(guns.get(q('weapons').value),false)};
    q('weapons').onchange=q('select').onclick=()=>selectGun(guns.get(q('weapons').value),false);
    q('part-search').oninput=e=>{sourceFilter=e.target.value.trim().toLowerCase();renderOptions()};
    for(const [i,key] of ['a','b'].entries())q(key).onclick=()=>{if(target===i)return;target=i;q('plan-name').value='';render();draft()};
    q('distance').oninput=e=>{distance=Number(e.target.value);renderStats();scheduleDraft()};
    for(const key of ['distance','note','code'])q(key).onchange=flushDraft;
    q('remove').onclick=()=>{active().parts=[];render();draft()};
    q('copy').onclick=()=>{
      const other=builds()[1-target];
      if((other.parts.length||other.code||other.note)&&!confirm('将覆盖另一组的配装草稿，继续吗？'))return;
      builds()[1-target]=cleanBuild(gun,packed(active()));target=1-target;q('plan-name').value='';
      render();draft();notify('已复制，当前编辑 '+(target?'B':'A')+' 组');
    };
    q('note').oninput=e=>{active().note=e.target.value;scheduleDraft()};
    bindCode(q('code'),active,()=>{codeHint();scheduleDraft()},notify);
    q('save').onclick=()=>{
      flushDraft();
      const reason=codeError(active().code);
      if(reason){notify(reason+'，请检查后再保存');return}
      const name=clean(q('plan-name').value,52)||gun.name+' · '+(target?'B':'A');
      const previous=saved.find(p=>p.gun===gun.id&&p.name===name);
      if(previous&&!confirm('覆盖本机同名方案「'+name+'」？'))return;
      const id=previous?.id||newId(),build=packed(active());
      const next={id,reviewId:previous?reviewId(previous,build):id,name,gun:gun.id,build};
      if(changeSaved([next,...saved.filter(p=>p!==previous)]))notify('已保存方案 '+name)
    };
    q('range').onclick=()=>api?.range?.(gun.name);
    q('updates').onclick=()=>api?.updates?.();
    renderPicker();render();
    observer?.disconnect();
    observer=new ResizeObserver(()=>{if(q('chart')?.clientWidth)graph(builds().map(b=>calculate(gun,b,distance)))});
    observer.observe(q('chart'));
  }

  window.Armory={mount,getPlans,openWeapon,flushDraft};
  if(typeof module!=='undefined'&&module.exports)module.exports={calculate,cleanBuild,setPart,customPart,packed,resolve,reviewId,bindCode,codeError};
})();
