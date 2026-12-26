// Local match notes. Only an explicit click on a chosen map can open a board.
(() => {
  'use strict';
  const storageKey='deltamap-veto-v1';
  const sample=['yz','dc','hdz','qhz','dg','ljd','jq','pc'];
  const actions={ourBan:'我方禁用',theirBan:'对方禁用',ourPick:'我方选图',theirPick:'对方选图',last:'留图'};
  const sides={'':'待选边',attack:'我方先攻',defense:'我方先守'};
  const banned=row=>row.action==='ourBan'||row.action==='theirBan';
  function read(maps,raw){
    const ids=maps.map(m=>m.id);
    let data;
    try{data=JSON.parse(raw)}catch{}
    const pool=Array.isArray(data?.pool)?ids.filter(id=>data.pool.includes(id)):ids;
    const rows=[],free=new Set(pool);
    if(Array.isArray(data?.rows))for(const r of data.rows){
      if(!free.has(r?.id)||typeof r.action!=='string'||!Object.hasOwn(actions,r.action))continue;
      free.delete(r.id);
      const side=!banned(r)&&typeof r.side==='string'&&Object.hasOwn(sides,r.side)?r.side:'';
      rows.push({id:r.id,action:r.action,side});
    }
    return {pool,rows};
  }
  function remaining(state){
    const taken=new Set(state.rows.map(r=>r.id));
    return state.pool.filter(id=>!taken.has(id));
  }
  function change(state,edit){
    const {pool,rows}=state;
    if(edit.type==='pool'&&rows.every(r=>edit.pool.includes(r.id))){
      return {pool:[...new Set(edit.pool)],rows};
    }
    if(edit.type==='add'&&remaining(state).includes(edit.id)&&Object.hasOwn(actions,edit.action)){
      return {pool,rows:[...rows,{id:edit.id,action:edit.action,side:''}]};
    }
    if(edit.type==='side'&&Object.hasOwn(sides,edit.side)){
      return {pool,rows:rows.map(r=>r.id===edit.id&&!banned(r)?{...r,side:edit.side}:r)};
    }
    if(edit.type==='clear')return {pool,rows:[]};
    return state;
  }
  function summary(state,maps){
    const names=new Map(maps.map(m=>[m.id,m.name]));
    const lines=['禁选记录 · 我方视角'];
    for(const [i,r] of state.rows.entries()){
      lines.push((i+1)+'. '+actions[r.action]+' '+names.get(r.id)+(banned(r)?'':' · '+sides[r.side]));
    }
    const left=remaining(state);
    if(left.length)lines.push('余图 · '+left.map(id=>names.get(id)).join('、'));
    return lines.join('\n');
  }
  function attach(root,{maps,open}){
    const ids=maps.map(m=>m.id),names=new Map(maps.map(m=>[m.id,m.name]));
    let state,history=[],unavailable=false;
    try{state=read(maps,localStorage.getItem(storageKey))}
    catch{state=read(maps);unavailable=true}
    function el(tag,parent,text,cls){
      const node=document.createElement(tag);
      if(text)node.textContent=text;
      if(cls)node.className=cls;
      parent.append(node);
      return node;
    }
    function button(parent,text,click){
      const b=el('button',parent,text);
      b.type='button';b.onclick=click;
      return b;
    }
    function select(parent,label,pairs){
      const s=el('select',parent);
      s.setAttribute('aria-label',label);
      for(const [id,title] of pairs)s.add(new Option(title,id));
      return s;
    }
    root.replaceChildren();
    root.classList.add('veto');
    const hint=el('p',root);
    const pool=el('details',root),title=el('summary',pool);
    const presets=el('div',pool,'','veto-row');
    button(presets,'全部地图',()=>commit({type:'pool',pool:ids}));
    const example=button(presets,'2026 邀请赛八图参考',()=>commit({type:'pool',pool:sample}));
    el('p',pool,'按本场赛规勾选图池。已记录的地图需先撤销，才能移出图池。');
    const choices=el('div',pool,'','veto-maps');
    const form=el('div',root,'','veto-row');
    const map=select(form,'地图',[]),action=select(form,'禁选操作',Object.entries(actions));
    const add=button(form,'记录一步',()=>commit({type:'add',id:map.value,action:action.value}));
    const log=el('div',root,'','veto-log');
    const bar=el('div',root,'','veto-row');
    const undo=button(bar,'撤销',()=>{
      if(history.length)state=history.pop();
      else state={...state,rows:state.rows.slice(0,-1)};
      save();
    });
    const clear=button(bar,'清空步骤',()=>commit({type:'clear'}));
    const copy=button(bar,'复制禁选记录',async()=>{
      const source=state,text=summary(source,maps);
      try{
        await navigator.clipboard.writeText(text);
        if(state===source)message.textContent='禁选记录已复制';
      }catch{
        if(state!==source)return;
        manual.hidden=false;manual.value=text;manual.select();
        message.textContent='请手动复制选中的禁选记录';
      }
    });
    const manual=el('textarea',root);
    manual.readOnly=true;manual.rows=4;manual.setAttribute('aria-label','禁选记录文本');
    const message=el('span',root);
    message.setAttribute('role','status');
    function commit(edit){
      const next=change(state,edit);
      if(next===state||JSON.stringify(next)===JSON.stringify(state))return;
      history.push(state);
      if(history.length>40)history.shift();
      state=next;save();
    }
    function save(){
      try{localStorage.setItem(storageKey,JSON.stringify(state));unavailable=false}
      catch{unavailable=true}
      render();
    }
    function render(){
      manual.hidden=true;message.textContent='';
      hint.textContent=unavailable?'本机存储不可用，请复制记录留存。':'仅存本机，不随房间或战术文件共享。首攻、首守均为我方视角。';
      const left=remaining(state);
      title.textContent='编辑图池 · 共 '+state.pool.length+' 张 · 剩余 '+left.length+' 张';
      example.disabled=!sample.every(id=>names.has(id))||state.rows.some(r=>!sample.includes(r.id));
      choices.replaceChildren();
      for(const {id,name} of maps){
        const label=el('label',choices),check=el('input',label);
        check.type='checkbox';check.checked=state.pool.includes(id);
        check.disabled=state.rows.some(r=>r.id===id);
        check.onchange=()=>commit({type:'pool',pool:ids.filter(k=>k===id?check.checked:state.pool.includes(k))});
        label.append(name);
      }
      const current=map.value;
      map.replaceChildren(...left.map(id=>new Option(names.get(id),id)));
      if(left.includes(current))map.value=current;
      if(!left.length)map.add(new Option(state.pool.length?'无剩余地图':'请先选图池',''));
      add.disabled=map.disabled=action.disabled=!left.length;
      clear.disabled=!state.rows.length;
      copy.disabled=!state.pool.length;
      undo.disabled=!history.length&&!state.rows.length;
      log.replaceChildren();
      for(const [i,row] of state.rows.entries()){
        const item=el('div',log,'','veto-row');
        const name=names.get(row.id);
        el('span',item,(i+1)+'. '+actions[row.action]+' · '+name);
        if(banned(row))continue;
        const side=select(item,name+' 我方首局阵营',Object.entries(sides));
        side.value=row.side;
        side.onchange=()=>commit({type:'side',id:row.id,side:side.value});
        if(typeof open==='function'){
          const jump=button(item,'打开主案',()=>open(row.id,row.side));
          jump.disabled=!row.side;
          jump.setAttribute('aria-label','打开'+name+'主案');
        }
      }
    }
    render();
  }
  window.Veto={read,remaining,change,summary,attach};
})();
