(()=>{"use strict";
const ROOT="assets/maps",DATA_ROOT="assets/data",ICON_ROOT="assets/icons",SIZE=4096,TILE=256,KEY="deltamap-project-v1",COLORS=["#d5f249","#ff5f55","#42a5ff","#ffffff","#ffb43b","#b47cff"];
const UNIT_TYPES=[
  ['person','小队成员','人员'],
  ['deploy_m1a4zztk','M1A4 主战坦克','地面','m1a4'],
  ['deploy_qxtk','GTQ-35 轻型坦克','地面','q_qxtk'],
  ['deploy_g1bzc','LAV-G1 步战车','地面','lavG1'],
  ['q_lstjp','FSV 轮式突击炮','地面'],
  ['q_fkc','LAV-AA 防空车','地面'],
  ['q_sxzjc','AAV 两栖装甲车','地面'],
  ['q_orvtjc','突击车','地面'],
  ['q_lqqdxc','LSV 两栖全地形车','地面'],
  ['deploy_atvqdxc','ATV 全地形车','地面','atv'],
  ['deploy_losvjpc','轻型战术车','地面','ltv'],
  ['q_tjzsj','突击直升机','空中'],
  ['q_zczsj','侦察直升机','空中'],
  ['deploy_csv35','CSV-35 运输直升机','空中','transport'],
  ['deploy_yyzsj','鱼鹰运输直升机','空中','osprey'],
  ['deploy_f45azdj','F-45A 战斗机','空中','jet'],
  ['deploy_ucb9597','UCB-95/97 攻击艇','水上','attackBoat'],
  ['q_cfz','冲锋舟','水上'],
  ['deploy_mtt','摩托艇','水上','jetSki'],
  ['q_hsp','火神炮','工事'],
  ['q_mjz','密集阵','工事'],
  ['q_gdjq','固定机枪','工事'],
  ['q_gdaap','固定防空炮','工事'],
  ['q_afp','岸防炮','工事'],
  ['bunker','碉堡','工事']
].map(([id,name,group,icon=id])=>({id,name,group,icon}));
const unitsById=new Map(UNIT_TYPES.map(item=>[item.id,item]));
const deploymentUnits={
  deploy_cfz:'q_cfz',deploy_lstjp:'q_lstjp',deploy_sxzjc:'q_sxzjc',deploy_orvtjc:'q_orvtjc',
  deploy_tjzsj:'q_tjzsj',deploy_xnzsj:'q_zczsj',deploy_aakfc:'q_fkc',deploy_f45azztk:'deploy_f45azdj',
  q_qxtk:'deploy_qxtk'
};
function unitFor(id){return unitsById.get(deploymentUnits[id]||id)}
// A 32-unit viewBox is shared by the picker, drag preview and canvas.
const localSymbols={
  transport:'M0 -15Q5 -14 5 -6V2L2 5L1 11H6V13H1V15H-1V13H-6V11H-1L-2 5L-5 2V-6Q-5 -14 0 -15Z M-13 -10L-11 -12L-6 -7V-3Z M13 -10L11 -12L6 -7V-3Z M-13 3L-11 5L-6 0V-4Z M13 3L11 5L6 0V-4Z',
  attackBoat:'M0 -16L7 -7L8 9L5 14H-5L-8 9L-7 -7Z M-4 -4H4V4H-4Z M-1 -3H1V2H-1Z M-5 7H5V10H-5Z',
  // Redrawn from the driver HUD. The even-odd cut-outs separate the turret and wheels.
  m1a4:'M-1.6 -16H1.6V-12H1.1V-3H-1.1V-12H-1.6Z M-3 -9H-6L-9 -7V12L-7 15H-4V13H4V15H7L9 12V-7L6 -9H3V-4L5 -2V8L3 10H-3L-5 8V-2L-3 -4Z M-3 -1H3V7L2 8H-2L-3 7Z M-3 14H3V16H-3Z',
  lavG1:'M-6 -11L-3 -14H3L6 -11V14H-6Z M-3.6 -5V3L-2 6H2L3.6 3V-5H1V-11H-1V-5Z M-1.6 -3H1.6V3H-1.6Z M-3 10H3V12H-3Z M-10 -10H-7.5V-5H-10Z M-10 -3.5H-7.5V1H-10Z M-10 2.5H-7.5V7H-10Z M-10 8.5H-7.5V13H-10Z M10 -10H7.5V-5H10Z M10 -3.5H7.5V1H10Z M10 2.5H7.5V7H10Z M10 8.5H7.5V13H10Z',
  // Supplementary silhouettes for vehicles without a dedicated public map icon.
  atv:'M-6 -10H6V-4L4 -2V5H6V11H-6V5H-4V-2L-6 -4Z M-4 -6H4V-4H-4Z M-2 -2H2V6H-2Z M-11 -11H-7V-4H-11Z M7 -11H11V-4H7Z M-11 4H-7V12H-11Z M7 4H11V12H7Z',
  ltv:'M-7 -12L-5 -14H5L7 -12V14H-7Z M-5 -7H5L4 -3H-4Z M-4 -1H-1V3H-4Z M1 -1H4V3H1Z M-5 6H5V12H-5Z M-10 -11H-8V-5H-10Z M8 -11H10V-5H8Z M-10 6H-8V12H-10Z M8 6H10V12H8Z',
  osprey:'M0 -12Q3 -11 3 -5V-3H11V-7H14V2H11V0H3L1.5 9H6V7H8V13H6V12H-6V13H-8V7H-6V9H-1.5L-3 0H-11V2H-14V-7H-11V-3H-3V-5Q-3 -11 0 -12Z M-16 -10H-8V-8H-16Z M8 -10H16V-8H8Z',
  jetSki:'M0 -15Q8 -10 7 6L5 13H-5L-7 6Q-8 -10 0 -15Z M-4 -5H4V-3H2V9H-2V-3H-4Z',
  person:'M0 -12a4 4 0 1 1 0 8a4 4 0 1 1 0 -8M-8 10v-5a8 7 0 0 1 16 0v5Z',
  bunker:'M-13 9L-10 -6L-6 -11H6L10 -6L13 9H4V3H-4V9ZM-7 -5V-1H7V-5Z',
  jet:'M0 -15L2 -11L3 -4L13 4V7L3 4L2 9L6 12V14L0 13L-6 14V12L-2 9L-3 4L-13 7V4L-3 -4L-2 -11Z'
};
function unitGlyph(item){
  const path=localSymbols[item.icon];
  return path?`<svg viewBox="-16 -16 32 32" aria-hidden="true"><path d="${path}" fill-rule="evenodd" fill="currentColor"/></svg>`:
    `<img src="${ICON_ROOT}/${item.icon}.png" draggable="false" alt="">`;
}
function iconNote(item){
  if(['m1a4','lavG1'].includes(item.icon))return '参考实战录像重绘';
  return localSymbols[item.icon]?'自绘符号':'官方地图图标';
}
const GADGET_TYPES=[{id:'dataKnife',name:'麦晓雯 · 数据飞刀',icon:'scan-line'},{id:'echoUltimate',name:'回响 · 大招',icon:'radio-tower'}];
const layerSymbols={objective:'q_jd_a',base:'f_jdbsd_g',vehicle:'q_qxtk',supply:'q_zjbjz',ammo:'q_gddyx',weapon:'q_hsp',device:'q_hs'};
const LAYERS=[{id:'boundary',name:'战区边界',icon:'pentagon'},{id:'objective',name:'据点',icon:'flag',match:/^q_jd_/},{id:'base',name:'基地部署点',icon:'shield',match:/jdbsd/},{id:'vehicle',name:'载具',icon:'truck',match:/^q_(cfz|lstjp|orvtjc|sxzjc|tjzsj|zczsj|mjz|fkc|qxtk|lqqdxc)$/},{id:'supply',name:'载具补给站',icon:'fuel',match:/^q_zjbjz$/},{id:'ammo',name:'固定弹药箱',icon:'package',match:/^q_gddyx$/},{id:'weapon',name:'固定武器',icon:'crosshair',match:/^q_(gdjq|gdaap|afp|hsp)$/},{id:'device',name:'地图装置',icon:'cable',match:/^q_(hs|dt)$/}];
const MAPS=[['pc','攀升','map_pc','map_pc_zl'],['ljd','临界点','map_ljd_pc','map_ljd_zl'],['gc','贯穿','map_gc','map_gc_zl'],['jq','烬区','map_jq','map_jq_zl'],['qhz','堑壕战','map_qhz','map_qhz_zl'],['df','刀锋','map_df','map_df_zl'],['dg','断轨','map_dg','map_dg'],['hdz','风暴眼','map_hdz','map_hdz'],['jzt','金字塔','map_jzt','map_jzt'],['dc','断层','map_dc','map_dc'],['yz','余震','map_yz','map_yz'],['wmsyh','乌姆斯运河','map_wmsyh','map_wmsyh'],['dsc','克劳狄斗兽场','map_dsc','map_dsc'],['mgjcq','摩格旧城区','map_mgjcq','map_mgjcq'],['tjg','天际港','map_tjg','map_tjg']].map(([id,name,folder,occupyFolder])=>({id,name,folder,occupyFolder}));
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],wrap=$("#canvasWrap"),mapCanvas=$("#mapCanvas"),drawCanvas=$("#drawCanvas"),mc=mapCanvas.getContext("2d"),dc=drawCanvas.getContext("2d");
const MAP_METERS={pc:[2000,2000],ljd:[1263.0958,1263.0958],gc:[1210.631,1226.5868],jq:[1200,1200],qhz:[1200,1200],df:[1140,1140],dg:[1400,1400],hdz:[1744.8202,1744.8202],jzt:[1894.871,1894.871],dc:[1550.1912,1550.1912],yz:[1100,1100],wmsyh:[1894.871,1894.871],dsc:[2000,2000],mgjcq:[992.884375,992.884375],tjg:[2000,2000]};
let project=load(),current=MAPS.some(m=>m.id===project.currentMap)?project.currentMap:"pc",mode=cleanMode(project.mode),tool="hand",color=COLORS[0],width=5,unitType='person',gadgetType='dataKnife',view={scale:.2,x:0,y:0,fit:.2},pointer=null,draft=null,textPoint=null,pendingCallout=null,history=[],hIndex=-1,saveTimer=0,toastTimer=0,queued=false,fitted=false;const cache=new Map(),poiCache=new Map(),boundaryCache=new Map(),poiIcons=new Map(),poiLoading=new Set();
function canEdit(){return true}
function defaultLayers(){return{boundary:true,objective:true,base:true,vehicle:true,supply:false,ammo:false,weapon:true,device:false}}
function blank(){let drawings={},callouts={};MAPS.forEach(m=>{drawings[m.id]=[];callouts[m.id]=[]});return{version:1,currentMap:"pc",mode:'attack',drawings,callouts,layers:defaultLayers(),stages:{},scenes:{},squads:{},playbooks:{},lineup:{},updatedAt:Date.now()}}
function load(){try{let p=JSON.parse(localStorage.getItem(KEY));if(!p||p.version!==1||!p.drawings)return blank();p.callouts=p.callouts||{};MAPS.forEach(m=>{if(!Array.isArray(p.drawings[m.id]))p.drawings[m.id]=[];if(!Array.isArray(p.callouts[m.id]))p.callouts[m.id]=[]});p.layers={...defaultLayers(),...(p.layers||{})};p.mode=cleanMode(p.mode);p.stages=p.stages||{};delete p.review;FieldScenes.hydrate(p);Prep.hydrate(p);return p}catch{return blank()}}
function objects(){return scopedItems(project.drawings[current])}
function save(now=false){battlePanel?.queue();clearTimeout(saveTimer);$("#saveState").classList.add("saving");$("#saveState span:last-child").textContent="保存中";const commit=()=>{project.updatedAt=Date.now();project.currentMap=current;project.mode=mode;try{localStorage.setItem(KEY,JSON.stringify(project));$("#saveState").classList.remove("saving");$("#saveState span:last-child").textContent="已保存"}catch{toast("本地空间不足，请导出战术文件")}};now?commit():saveTimer=setTimeout(commit,220)}
// Keep hidden playbooks out of the 60 undo snapshots.
function inHistory(plan){
  const activeMode=mode;
  return o=>Prep.inPlan(o,activeMode,plan);
}
function historyFrame(){
  return JSON.stringify(project.drawings[current].filter(inHistory(currentPlan())));
}
function snapshot(){history=history.slice(0,hIndex+1);history.push(historyFrame());if(history.length>60)history.shift();hIndex=history.length-1;historyButtons()}
function resetHistory(){cancelGesture();setSelection();history=[historyFrame()];hIndex=0;historyButtons()}
function restore(i){if(i<0||i>=history.length||!canEdit())return;hideText();cancelGesture();setSelection();hIndex=i;const selectedPlan=inHistory(currentPlan());project.drawings[current]=project.drawings[current].filter(o=>!selectedPlan(o)).concat(JSON.parse(history[i]));draw();historyButtons();counts();save()}
function historyButtons(){$("#undoButton").disabled=hIndex<=0;$("#redoButton").disabled=hIndex>=history.length-1}
function list(){$("#mapList").innerHTML=MAPS.map((m,i)=>`<button class="map-item${m.id===current?' active':''}" data-map="${m.id}"><span class="map-index">${String(i+1).padStart(2,'0')}</span><span class="map-info"><b>${m.name}${m.id==='tjg'?'<em>新图</em>':''}</b><small>PC · ${mode==='king'?BattleTables.status(m.id):modeName[mode]+'模式'}</small></span><span class="item-count">${project.drawings[m.id].filter(o=>Prep.inPlan(o,mode,project.playbooks[poiKey(m.id)]||'')).length||''}</span></button>`).join('')}
function counts(){$("#objectCount").textContent=`${objects().length} 个标注`;$$('.map-item').forEach(e=>e.querySelector('.item-count').textContent=project.drawings[e.dataset.map].filter(o=>Prep.inPlan(o,mode,project.playbooks[poiKey(e.dataset.map)]||'')).length||'')}
function switchMap(id){clearFocus();if(id===current)return closePanel();commitText();cancelCallout();finishPick();current=id;project.currentMap=id;$("#currentMapTitle").textContent=MAPS.find(m=>m.id===id).name;$$('.map-item').forEach(e=>e.classList.toggle('active',e.dataset.map===id));fitted=false;fit();resetHistory();counts();renderCalloutList();loadPois(id);if(activeFloor())focusScene();save(true);closePanel();$("#loadingState").classList.remove('hidden')}
function switchMode(next){if(next===mode)return;const wasIndoor=!!activeFloor();clearFocus();commitText();cancelGesture();cancelCallout();finishPick();mode=next;project.mode=mode;resetHistory();renderCalloutList();counts();$$('#modeSwitch button').forEach(button=>button.classList.toggle('active',button.dataset.mode===mode));list();$("#loadingState").classList.remove('hidden');loadPois(current);if(activeFloor())focusScene();else if(wasIndoor)fit();queue();save(true)}
function resize(){
  const autoFit=!fitted||Math.abs(view.scale-view.fit)<.0001;
  const previousWidth=parseFloat(mapCanvas.style.width),previousHeight=parseFloat(mapCanvas.style.height);
  let r=wrap.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);[mapCanvas,drawCanvas].forEach(c=>{c.width=Math.max(1,Math.round(r.width*d));c.height=Math.max(1,Math.round(r.height*d));c.style.width=r.width+'px';c.style.height=r.height+'px';c.getContext('2d').setTransform(d,0,0,d,0,0)});if(autoFit)fit();
  else{
    const margin=r.width<760?12:32;
    view.fit=Math.max(.01,Math.min(r.width-margin*2,r.height-margin*2)/SIZE);
    view.x+=(r.width-previousWidth)/2;view.y+=(r.height-previousHeight)/2;
    clamp();queue();
  }
  positionTextEditor();
}
function fit(){let r=wrap.getBoundingClientRect();if(!r.width||!r.height)return;let margin=r.width<760?12:32;view.fit=Math.min((r.width-margin*2)/SIZE,(r.height-margin*2)/SIZE);view.scale=view.fit;view.x=(r.width-SIZE*view.scale)/2;view.y=(r.height-SIZE*view.scale)/2;fitted=true;queue()}
function clamp(){let r=wrap.getBoundingClientRect(),w=SIZE*view.scale,edge=80;view.x=w<=r.width?(r.width-w)/2:Math.min(edge,Math.max(r.width-w-edge,view.x));view.y=w<=r.height?(r.height-w)/2:Math.min(edge,Math.max(r.height-w-edge,view.y))}
function zoom(f,cx,cy){let r=wrap.getBoundingClientRect(),old=view.scale,next=Math.min(Math.max(2.4,view.fit*12),Math.max(view.fit*.72,old*f)),x=cx??r.width/2,y=cy??r.height/2,wx=(x-view.x)/old,wy=(y-view.y)/old;view.scale=next;view.x=x-wx*next;view.y=y-wy*next;clamp();queue()}
// One animation frame for the two canvases. Tile I/O never changes annotations.
let tileFrame=0,basePending=false,overlayPending=false,viewPending=false;
function queue(){
  viewPending=basePending=overlayPending=true;
  schedulePaint();
}
function requestPaint(){
  overlayPending=true;
  schedulePaint();
}
// Keep dirty flags while backgrounded. Resume once, even if a frame was
// already queued when the browser hid the page. Explicit exports use other canvases.
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&(basePending||overlayPending||viewPending))schedulePaint();
});
function schedulePaint(){
  if(queued||document.hidden)return;
  queued=true;
  requestAnimationFrame(()=>{
    queued=false;
    if(document.hidden)return;
    const base=basePending,overlay=overlayPending,moved=viewPending;
    basePending=overlayPending=viewPending=false;
    if(base)renderMap();
    if(overlay)draw();
    if(moved){
      positionTextEditor();
      $("#zoomLabel").textContent=Math.round(view.scale/view.fit*100)+'%';
    }
  });
}
// One watchdog for the current viewport. A late response can still finish
// normally. Only the user can retry an image that has stalled or failed.
const imageWaitMs=12000;
let loadWatch=null,watchDue=0;
function watchVisibleImages(due){
  if(due===watchDue)return;
  if(loadWatch!==null)clearTimeout(loadWatch);
  loadWatch=null;watchDue=due;
  if(due)loadWatch=setTimeout(()=>{
    watchDue=0;loadWatch=null;basePending=true;schedulePaint();
  },Math.max(1,due-Date.now()));
}
function tileKey(m,x,y){return (mode==='occupy'?m.occupyFolder:m.folder)+':'+x+':'+y}
function retryMap(){
  const {width,height}=wrap.getBoundingClientRect(),rg=range(width,height);
  const m=MAPS.find(e=>e.id===current),now=Date.now();
  let retried=0;
  for(let y=rg.minY;y<=rg.maxY;y++)for(let x=rg.minX;x<=rg.maxX;x++){
    const key=tileKey(m,x,y),entry=cache.get(key);
    if(!entry)continue;
    if(entry.state==='error'||entry.state==='loading'&&entry.due<=now){
      cache.delete(key);
      entry.cancel?.();
      tile(m,x,y,true);retried++;
    }
  }
  $('#retryMap').hidden=true;
  basePending=true;schedulePaint();
  if(retried)toast('重试 '+retried+' 块底图，仍缺失请重新打开 EXE');
}
function tile(m,x,y,retry=false){
  const folder=mode==='occupy'?m.occupyFolder:m.folder,key=tileKey(m,x,y);
  const cached=cache.get(key);
  if(cached){
    cache.delete(key);cache.set(key,cached);
    return cached;
  }
  const image=new Image(),entry={image,state:'loading',frame:-1,due:Date.now()+imageWaitMs};
  entry.promise=new Promise(resolve=>{
    entry.cancel=()=>{finish('error');image.removeAttribute?.('src')};
    function finish(state){
      if(entry.state!=='loading')return;
      entry.cancel=null;
      image.onload=image.onerror=null;
      entry.state=state;
      resolve(entry);
      // Export and old views still get their image, but only visible tiles repaint.
      if(entry.frame===tileFrame&&cache.get(key)===entry){
        basePending=true;
        schedulePaint();
      }
    }
    image.onload=()=>finish('ready');
    image.onerror=()=>finish('error');
  });
  image.src=`${ROOT}/${folder}/4_${x}_${y}.jpg`+(retry?'?retry='+Date.now():'');
  cache.set(key,entry);
  if(cache.size>512)cache.delete(cache.keys().next().value);
  return entry;
}
function flatten(value,out=[]){if(Array.isArray(value))value.forEach(item=>flatten(item,out));else if(value&&typeof value==='object')out.push(value);return out}
function poiCategory(icon){return LAYERS.find(layer=>layer.match?.test(icon))?.id}
function gameToWorld(item,info){let x=Number(item.x),y=Number(item.y),xb=info.width/128,yb=info.height/128,px,py;if(info.rotate===90){px=128-(info.centerY+y)/yb;py=-128+(info.centerX-x)/xb}else if(info.rotate===-90){px=128+(info.centerY+y)/yb;py=-128-(info.centerX-x)/xb}else{px=128-(info.centerX-x)/xb;py=-128-(info.centerY+y)/yb}return{x:px*16,y:-py*16}}
function parseBorderPoint(value,info){let match=String(value).match(/X=([-\d.]+),Y=([-\d.]+)/);return match?gameToWorld({x:match[1],y:match[2]},info):null}
function splitBorder(border,info){if(!Array.isArray(border))return[];let polygons=[],points=[];border.forEach(value=>{let point=parseBorderPoint(value,info);if(!point)return;points.push(point);if(points.length>3&&Math.hypot(point.x-points[0].x,point.y-points[0].y)<1){polygons.push(points);points=[]}});if(points.length>2)polygons.push(points);return polygons}
function uniquePolygons(entries,info){let seen=new Set(),polygons=[];entries.forEach(entry=>splitBorder(entry.border||entry,info).forEach(points=>{let first=points[0],key=`${points.length}:${Math.round(first.x)}:${Math.round(first.y)}`;if(seen.has(key))return;seen.add(key);polygons.push({points,name:entry.name||''})}));return polygons}
function extractBoundaries(records,info){let primaryBorder=Array.isArray(info.border2)&&info.border2.length>2?info.border2:info.border,mapEntries=[primaryBorder].filter(border=>Array.isArray(border)&&border.length>2),regionEntries=records.filter(item=>(item.isRegion==='true'||String(item.icon).startsWith('g_qy'))&&Array.isArray(item.border)),objectiveEntries=records.filter(item=>poiCategory(item.icon)==='objective'&&Array.isArray(item.border));return{map:uniquePolygons(mapEntries,info),regions:uniquePolygons(regionEntries,info),objectives:uniquePolygons(objectiveEntries,info)}}
function extractStage(source,info){let records=flatten(source),seen=new Set(),items=records.filter(item=>item.x!=null&&item.x!==''&&item.y!=null&&item.y!==''&&item.icon&&item.isRegion!=='true').map(item=>{let category=poiCategory(item.icon);if(!category)return null;let point=gameToWorld(item,info),key=`${item.name}:${Math.round(point.x)}:${Math.round(point.y)}`;if(seen.has(key)||!Number.isFinite(point.x+point.y)||point.x<0||point.y<0||point.x>SIZE||point.y>SIZE)return null;seen.add(key);return{...point,name:item.sub_name||item.name||'地图点位',icon:item.name==='防守方基地'?'f_jdbsd_g':item.name==='进攻方基地'?'g_jdbsd_r':item.icon,category,region:item.region||''}}).filter(Boolean);return{items,boundaries:extractBoundaries(records,info)}}
function combineStageSets(sets){let itemSeen=new Set(),polygonSeen=new Set(),items=[],boundaries={map:[],regions:[],objectives:[]};sets.forEach(set=>{set.items.forEach(item=>{let key=`${item.icon}:${item.name}:${Math.round(item.x)}:${Math.round(item.y)}`;if(!itemSeen.has(key)){itemSeen.add(key);items.push(item)}});Object.keys(boundaries).forEach(type=>set.boundaries[type].forEach(polygon=>{let first=polygon.points[0]||{},key=`${type}:${polygon.points.length}:${Math.round(first.x||0)}:${Math.round(first.y||0)}`;if(!polygonSeen.has(key)){polygonSeen.add(key);boundaries[type].push(polygon)}}))});return{items,boundaries}}
const poiKey=id=>`${id}:${mode}`;
function stageIndex(){
  const key=poiKey(current),info=phaseInfo(),event=activeScene().event;
  if(event&&info)return event==='after'?info.end:info.start;
  if(!poiCache.has(key))return 0;
  const count=poiCache.get(key).length,index=Math.max(0,Math.min(count-1,Number(project.stages[key])||0));
  project.stages[key]=index;return index;
}
const comparisons=new Set();
function displayKey(){
  const key=poiKey(current);
  return mode!=='king'&&comparisons.has(key)&&vehicleTables.has(key+'-ref')?key+'-ref':key;
}
function currentPois(){const layer=eventLayer();if(layer)return BattleTables.placeSpawns(layer.items,eventRows());let sets=poiCache.get(displayKey())||[];return sets[stageIndex()]||[]}
function currentBoundaries(){if(eventLayer())return eventLayer().boundaries;let sets=boundaryCache.get(poiKey(current))||[];return sets[stageIndex()]||{map:[],regions:[],objectives:[]}}
const modeName={attack:'攻防',occupy:'占领',king:'胜者为王'};
function cleanMode(m){return m==='king'||m==='occupy'?m:'attack'}
const vehicleTables=new Map();
const noGroups=[];
let battlePanel,spotTimer;
function clearFocus(){$('#focusSpot').hidden=true;clearTimeout(spotTimer)}
function focusWorld(point){
  if(!point||!Number.isFinite(point.x+point.y))return;
  closePanel();clearFocus();
  if(tool==='gadget'||tool==='unit')select('hand');
  view.scale=Math.max(view.fit*2.1,view.scale);
  view.x=wrap.clientWidth/2-point.x*view.scale;
  view.y=wrap.clientHeight/2-point.y*view.scale;
  clamp();queue();
  const spot=$('#focusSpot'),p=w2s(point);
  spot.style.left=p.x+'px';spot.style.top=p.y+'px';spot.hidden=false;
  spotTimer=setTimeout(clearFocus,3500);
}
let squadPanel,pickCallback;
const activeScene=()=>project.scenes[poiKey(current)]||{floor:'',event:''};
const activeFloor=()=>SceneData.floors[current]?.find(f=>f.id===activeScene().floor);
const phaseInfo=()=>FieldScenes.phase(current,mode);
const currentPlan=()=>project.playbooks[poiKey(current)]||'';
const currentScope=()=>({mode,...activeScene(),plan:currentPlan()});
let prepPanel;
function finishBoardEdit(){
  commitText();cancelGesture();cancelCallout();finishPick();clearFocus();setSelection();
}
function choosePlaybook(id){
  if(!canEdit()||id===currentPlan()||id&&!Prep.side(id))return;
  finishBoardEdit();
  if(id)project.playbooks[poiKey(current)]=id;
  else delete project.playbooks[poiKey(current)];
  resetHistory();counts();renderCalloutList();renderStage();renderLayers();draw();save(true);
}
// Revisit the selected scope in the current project. Never restore old drawings.
function canReviewRound({id,at,plan}){
  if(!at||!Prep.side(plan)||!MAPS.some(m=>m.id===id))return false;
  const scene=FieldScenes.scene(id,'king',at),phase=FieldScenes.phase(id,'king');
  if(scene.floor!==at.floor||scene.event!==at.event)return false;
  if(phase&&at.event&&at.stage!==(at.event==='before'?phase.start:phase.end))return false;
  return at.stage<=(window.KingMaps?.[id]?.length||0);
}
// Open a pick or review a round in one save, including in a shared Pro room.
function openMatchPlan(id,plan,at){
  const map=MAPS.find(m=>m.id===id);
  if(!map||!canEdit()||!(at?canReviewRound({id,plan,at}):['attack','defense'].includes(plan)))return;
  const same=id===current&&mode==='king'&&plan===currentPlan();
  if(same&&!at){closePanel();return}
  finishBoardEdit();
  current=project.currentMap=id;
  mode=project.mode='king';
  const key=poiKey(current);
  project.playbooks[key]=plan;
  if(at){
    project.stages[key]=at.stage;
    if(at.floor||at.event){
      project.scenes[key]={floor:at.floor,event:at.event};
      $('#showCommon').checked=at.shared;
    }else delete project.scenes[key];
  }
  $("#currentMapTitle").textContent=map.name;
  $$('#modeSwitch button').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
  list();if(!same)resetHistory();
  if(!same)$("#loadingState").classList.remove('hidden');
  fitted=false;fit();loadPois(current);
  counts();renderCalloutList();
  if(activeFloor()||at?.event)focusScene();
  save(true);queue();closePanel();
}
function attachPrep(){
  prepPanel=Prep.attach({
    finishRound:id=>battlePanel?.resetTimers(id),
    maps:MAPS,openPlan:openMatchPlan,canReview:canReviewRound,focus:focusWorld,editable:canEdit,choose:choosePlaybook,finish:finishBoardEdit,
    makeId:()=>window.crypto?.randomUUID?.()||'prep-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),
    state(withRoutes=false){
      const scene=activeScene(),stage=stageIndex(),viewLabel=sceneDescription(stage);
      const data={project,id:current,mode,plan:currentPlan(),text:project.lineup.text||'',
        viewLabel,
        ...scene,shared:(!scene.floor&&!scene.event)||$('#showCommon').checked,
        title:MAPS.find(m=>m.id===current).name+' · '+scopeDescription(viewLabel),cards:sceneCards(),stage};
      if(withRoutes){
        const pois=currentPois(),enemy=$('#enemyColor').value;
        data.goals=pois.filter(p=>p.category==='objective');
        data.targets=Tactics.analyze({mode,stage,pois,meters:MAP_METERS[current],side:$('#planSide').value,
          objects:objects().filter(o=>o.type==='arrow').map(o=>({...o,
            team:enemy&&String(o.color).toLowerCase()===enemy?'enemy':'friendly'}))}).targets||[];
      }
      return data;
    },
    save(text){
      if(!canEdit())return;
      project.lineup=text.trim()?{text}:{};
      save(true);
    },
    toast
  });
}
function scopedItems(list,task=false){
  const scope=currentScope();
  if(task||scope.plan)scope.stage=stageIndex();
  const shared=!scope.floor&&!scope.event||$('#showCommon').checked;
  return (list||[]).filter(item=>FieldScenes.visible(item,scope,shared));
}
function sceneCallouts(){return scopedItems(project.callouts[current])}
function sceneCards(){return scopedItems(project.squads[current],true)}
function tagDrawing(o){
  const s=currentScope();
  if(s.plan)s.stage=stageIndex();
  if(s.floor||s.event||s.plan)o.scope=s;else delete o.scope;
  return o;
}
function eventName(event){
  if(!event)return '';
  const phaseLabel=phaseInfo()?.[event];
  if(phaseLabel)return phaseLabel;
  const pair=current==='yz'?['震前','震后']:current==='dsc'?['卫星坠落前','卫星坠落后']:
    current==='wmsyh'?['大仓 · 地形参考','巨坑 · 地形参考']:current==='ljd'?['监视区 · 事件前','监视区 · 事件后']:[];
  return event==='before'?pair[0]||'事件前 · 标绘':pair[1]||'事件后 · 标绘';
}
function sceneDescription(stage=stageIndex()){
  const {event,floor}=activeScene(),info=phaseInfo();
  const phase=eventName(event);
  const stageName=stage?'S'+stage:'全部阶段';
  let stageText=$('#stageLabel').textContent;
  if(phase&&info)stageText=stageName;
  else if(mode==='king'){
    if(stage)stageText=activeGroups()[stage-1]?.label||stageName;
    else stageText=window.KingMaps?.[current]?.length?'全部阶段':'暂无模式资料';
  }
  const layer=floor&&FieldScenes.floors(current).find(f=>f.id===floor)?.label;
  return [stageText,phase,layer,(floor||event)&&!$('#showCommon').checked?'隐藏公共标注':''].filter(Boolean).join(' · ');
}
function scopeDescription(viewLabel=sceneDescription()){
  return [modeName[mode],currentPlan()&&Prep.label(currentPlan()),viewLabel].filter(Boolean).join(' · ');
}
function eventLayer(){
  return mode==='attack'&&SceneData.events[current]?.[activeScene().event];
}
function eventRows(){
  if(current!=='tjg')return [];
  const after=activeScene().event==='after';
  return (window.AttackReference?.tjg?.[2]||[]).filter(r=>(r.phase==='after')===after);
}
function activeGroups(){
  const groups=vehicleTables.get(displayKey())||noGroups,scene=eventLayer();
  if(!scene||!groups.length)return groups;
  const objectives=scene.items.filter(p=>p.category==='objective').map(p=>p.name.replace(/^据点/,''));
  const index=stageIndex();
  const group={index,label:'S'+index+' · '+objectives.join(' / '),objectives,rows:eventRows()};
  const result=groups.slice(0,index-1);
  if(current==='tjg'&&index===4&&result[2]){
    result[2]={...result[2],label:'S3 · C1 / C2',objectives:['C1','C2'],rows:window.AttackReference.tjg[2].filter(r=>!r.phase)};
  }
  result[index-1]=group;
  return result;
}
let floorWatch=null,watchedImage=null;
function updateFloorRetry(image){
  if(watchedImage!==image){
    if(floorWatch!==null)clearTimeout(floorWatch);
    floorWatch=null;watchedImage=image;
    if(image?.status==='loading'){
      floorWatch=setTimeout(()=>{
        floorWatch=null;
        if(watchedImage===image&&image.status==='loading')$('#retryFloor').hidden=false;
      },imageWaitMs);
    }
  }else if(image?.status!=='loading'&&floorWatch!==null){
    clearTimeout(floorWatch);floorWatch=null;
  }
  $('#retryFloor').hidden=!(image?.status==='error'||image?.status==='loading'&&floorWatch===null);
}
function floorImage(){
  const f=activeFloor();
  if(Structures.wantsPlan(f))return FieldScenes.image(f,()=>{if(f===activeFloor()){renderScene();requestPaint()}});
}
function focusScene(){
  const f=activeFloor(),points=currentPois().filter(p=>p.category==='objective');
  if(!f&&(!activeScene().event||!phaseInfo()||!points.length))return fit();
  const X=points.map(p=>p.x),Y=points.map(p=>p.y);
  const x=f?f.x+f.w/2:(Math.max(...X)+Math.min(...X))/2,y=f?f.y+f.h/2:(Math.max(...Y)+Math.min(...Y))/2;
  const w=f?f.w:Math.max(620,Math.max(...X)-Math.min(...X)+420);
  const h=f?f.h:Math.max(530,Math.max(...Y)-Math.min(...Y)+420);
  view.scale=Math.max(view.fit,Math.min(f?.marks?Math.max(2.4,view.fit*12):2.4,wrap.clientWidth*.76/w,wrap.clientHeight*.69/h));
  view.x=wrap.clientWidth/2-x*view.scale;view.y=wrap.clientHeight/2-y*view.scale;
  clearFocus();clamp();queue();closePanel();
}
function renderScene(){
  const {floor,event}=activeScene(),info=phaseInfo(),fl=$('#floorSwitch'),ev=$('#eventSwitch'),f=activeFloor();
  const key=poiKey(current);
  if(fl.dataset.key!==key){
    fl.dataset.key=key;
    fl.replaceChildren(new Option('公共层',''));
    for(const item of FieldScenes.floors(current)){
      if(!FieldScenes.available(item,mode))continue;
      fl.add(new Option((item.model?'':item.file?'室内 · ':'标绘 · ')+item.label,item.id));
    }
    ev.replaceChildren(new Option('常规视图',''),new Option(eventName('before'),'before'),new Option(eventName('after'),'after'));
  }
  fl.value=floor;ev.value=event;
  fl.title=fl.selectedOptions[0]?.text||'';ev.title=ev.selectedOptions[0]?.text||'';fl.disabled=ev.disabled=!canEdit();
  const count=SceneData.floors[current]?.filter(i=>FieldScenes.available(i,mode)).length;
  const image=floorImage(),failed=image?.status==='error';
  updateFloorRetry(image);
  const msg=failed?(f?.model?'缺图 · 已用剖线':'室内图缺失'):image?.status==='loading'?'载入室内图…':
    f?.model?Structures.caption(f):f?'社区室内图':
    floor?'手动分层 · 共用底图':event&&info?(mode==='king'?'社区阶段参考':eventLayer()?'社区点位与边界':'腾讯阶段点位'):
    event?'手动方案 · 共用底图':count?count+' 张结构图':'手动分层标绘';
  $('#sceneNote').textContent=msg;
  $('#sceneNote').title=scopeDescription()+' · '+msg;
  $('#floorOpacity').hidden=!f;
  Structures.render(current,f,canEdit(),mode,failed);
  $('#sceneCommon').hidden=!floor&&!event;
  $('#locateScene').hidden=!f&&!(info&&event);
  const notice=$('#eventNotice');
  const tips=mode==='attack'&&current==='tjg'&&event==='after';
  notice.hidden=!tips;
  if(tips)notice.textContent='C3 据守 5 分钟 · 剩 2 分钟出现巡线鱼鹰';
  const planSide=$('#planSide'),lockedSide=Prep.side(currentPlan());
  if(lockedSide)planSide.value=lockedSide;
  planSide.disabled=!!lockedSide;
  planSide.title=lockedSide?'阵营跟随左上角的战术方案':'选择建议面板的我方阵营';
  const picker=$('#playbook');
  picker.value=currentPlan();picker.disabled=!canEdit();
  if($('#prepSheet').open)prepPanel?.refresh();
  squadPanel?.render();
}
function selectScene(next){
  if(!canEdit())return;
  commitText();cancelCallout();finishPick();clearFocus();
  const key=poiKey(current),info=phaseInfo(),old=activeScene();
  const previous=activeFloor();
  const chosen=FieldScenes.scene(current,mode,next);
  const layer=SceneData.floors[current]?.find(f=>f.id===chosen.floor);
  if(layer?.stage&&mode!=='occupy')project.stages[key]=layer.stage;
  if(info&&old.event!==chosen.event&&(!layer?.stage||chosen.event))project.stages[key]=chosen.event==='before'?info.start:chosen.event==='after'?info.end:0;
  if(chosen.event||chosen.floor)project.scenes[key]=chosen;else delete project.scenes[key];
  resetHistory();counts();renderCalloutList();renderLayers();renderStage();refreshRecommendations();
  if(previous?.pair&&previous.pair===layer?.pair)closePanel();
  else if(activeFloor()||info&&chosen.event)focusScene();
  else if(old.floor&&!chosen.floor||info&&old.event&&!chosen.event)fit();
  draw();save(true);
}
function finishPick(point,reopen=false){
  const cb=pickCallback;
  pickCallback=null;$('#pickBanner').hidden=true;drawCanvas.classList.remove('pick-task');
  if(!cb)return;
  if(reopen&&$('#mapPanel').inert)$('#mapPanelButton').click();
  cb(point||null);
}
function attachScenes(){
  const choose=floor=>{
    const target=SceneData.floors[current]?.find(f=>f.id===floor);
    const last=activeFloor()?.only&&!phaseInfo()?'':activeScene().event;
    selectScene({floor,event:FieldScenes.eventFor(current,mode,target,last)});
  };
  $('#floorSwitch').onchange=e=>choose(e.target.value);
  Structures.attach({get:activeFloor,map:()=>current,mode:()=>mode,focus:focusWorld,choose,draw,refresh:renderScene});
  $('#eventSwitch').onchange=e=>{
    const event=e.target.value,f=activeFloor();
    const peer=activeScene().floor&&!f?null:Structures.paired(current,f,event);
    const matched=peer?peer.id:(!activeScene().floor&&event==='after'&&current==='tjg'&&mode!=='occupy'?'tjg-c3-212':'');
    const reset=f&&(f.only&&f.only!==event||phaseInfo()&&event&&FieldScenes.eventFor(current,mode,f,event)!==event);
    selectScene({event,floor:matched||(reset?'':activeScene().floor)});
  };
  $('#locateScene').onclick=focusScene;
  $('#retryFloor').onclick=()=>{
    if($('#retryFloor').hidden||watchedImage!==floorImage())return;
    if(FieldScenes.retryImage(activeFloor())){
      renderScene();requestPaint();
    }
  };
  $('#floorOpacity').oninput=()=>draw();
  $('#showCommon').onchange=()=>{
    commitText();cancelCallout();resetHistory();renderCalloutList();counts();squadPanel?.render();battlePanel?.render(true);draw();
  };
  $('#pickBanner').onclick=()=>finishPick(null,true);
  $('#eventNotice').onclick=()=>{
    document.querySelector('.topbar [data-bench="dmPatches"]').click();
    const search=$('#dmPatches input[type=search]');
    if(search){search.value='天际港';search.dispatchEvent(new Event('input',{bubbles:true}))}
  };
  squadPanel=Squads.attach($('#squadPane'),{
    state:()=>({id:current,name:MAPS.find(m=>m.id===current).name,...currentScope(),stage:stageIndex(),
      stageName:$('#stageLabel').textContent,scopeLabel:scopeDescription(),editable:canEdit(),cards:sceneCards(),
      goals:currentPois().filter(p=>p.category==='objective')}),
    put(card){
      if(!canEdit())return;
      const cards=project.squads[current]||=[],i=cards.findIndex(c=>c.id===card.id);
      const scope=cards[i]?.scope||{...currentScope(),stage:stageIndex()};
      const value=Squads.normalize({...card,scope});
      if(i<0)cards.push(value);else cards[i]=value;
      save(true);draw();squadPanel.render();
    },
    remove(id){
      if(!canEdit())return;
      project.squads[current]=(project.squads[current]||[]).filter(c=>c.id!==id);
      save(true);draw();squadPanel.render();
    },
    focus:focusWorld,toast,
    pick(cb){
      if(!canEdit())return;
      commitText();cancelGesture();finishPick();closePanel();pickCallback=cb;
      $('#pickBanner').hidden=false;drawCanvas.classList.add('pick-task');
    }
  });
}
function attachBattlePanel(){
  battlePanel=BattlePanel.attach({
    state:()=>({id:current,name:MAPS.find(m=>m.id===current).name,mode,stage:stageIndex(),
      plan:currentPlan(),cards:sceneCards(),text:project.lineup.text||'',
      groups:activeGroups(),event:activeScene().event,floor:activeScene().floor,eventGeometry:!!eventLayer(),loading:poiLoading.has(current),
      comparable:!eventLayer()&&mode!=='king'&&vehicleTables.has(poiKey(current)+'-ref'),reference:!eventLayer()&&displayKey()!==poiKey(current),
      pois:currentPois(),objects:objects(),callouts:sceneCallouts(),meters:MAP_METERS[current]}),
    compare(){
      if(mode==='king'||!vehicleTables.has(poiKey(current)+'-ref'))return;
      const key=poiKey(current);
      if(!comparisons.delete(key))comparisons.add(key);
      clearFocus();renderStage();renderLayers();refreshRecommendations();draw();
    },
    stage:setStage,focus:focusWorld,units:UNIT_TYPES,unitFor,glyph:unitGlyph,iconNote,canEdit,
    commit:commitText,choose(id){
      if(!canEdit())return;
      select('unit');$('#unitPalette [data-group="全部"]').click();
      unitType=id;refreshRecommendations();updateStyleBar();$('#unitPalette').classList.remove('open');closePanel();
      toast('点击地图放置'+unitFor(id).name);
    }
  });
  $('#stageHome').onclick=()=>setStage(0);
  for(const name of ['wheel','pointerdown'])drawCanvas.addEventListener(name,clearFocus,{passive:true});
  $('#fitView').addEventListener('click',clearFocus);
  $('#zoomIn').addEventListener('click',clearFocus);
  $('#zoomOut').addEventListener('click',clearFocus);
  window.addEventListener('resize',clearFocus);
}
function renderStage(){
  const idx=stageIndex(),count=(poiCache.get(poiKey(current))||[]).length;
  const group=activeGroups()[idx-1];
  const loading=poiLoading.has(current),disabled=count<=2;
  $('#stageLabel').textContent=loading?'载入中':!count||count===1?'暂无模式资料':disabled?'全图':group?.label||'全部阶段';
  $('#stageSwitch').classList.toggle('disabled',disabled);
  $('#prevStage').disabled=disabled;$('#nextStage').disabled=disabled;
  $('.mode-label').textContent=modeName[mode];
  const source=$('.layer-source span');
  renderScene();
  if(source)source.textContent=eventLayer()?'社区事件参考 · 共用底图':mode==='king'?BattleTables.status(current):displayKey()!==poiKey(current)?modeName[mode]+' · 社区对照':'腾讯地图与版本调整';
  battlePanel?.queue();
}
function setStage(index){
  if(!canEdit())return;
  const key=poiKey(current),count=poiCache.get(key)?.length||0;
  if(index<0||index===stageIndex())return;
  const phase=phaseInfo();
  if(activeScene().event&&phase&&(index===phase.start||index===phase.end)){
    const event=index===phase.end?'after':'before';
    const f=activeFloor(),peer=f&&Structures.paired(current,f,event);
    return selectScene({event,floor:peer?.id||(f?.only?'':activeScene().floor)});
  }
  if(index>=count)return;
  clearFocus();finishPick();
  if(activeScene().event&&phaseInfo()||activeFloor()?.stage&&index!==activeFloor().stage){
    commitText();cancelCallout();
    delete project.scenes[key];resetHistory();counts();renderCalloutList();fit();
  }
  if(currentPlan()){commitText();cancelCallout();resetHistory()}
  project.stages[key]=index;
  if(currentPlan()){counts();renderCalloutList()}
  renderStage();renderLayers();refreshRecommendations();draw();save();
}
function changeStage(delta){
  const count=poiCache.get(poiKey(current))?.length||0;
  if(count>2){
    const n=activeScene().event&&phaseInfo()?Math.max(count,phaseInfo().end+1):count;
    setStage((stageIndex()+delta+n)%n);
  }
}
function cacheStages(key,stageSets,groups){
  const sets=[combineStageSets(stageSets),...stageSets];
  poiCache.set(key,sets.map(set=>set.items));
  boundaryCache.set(key,sets.map(set=>set.boundaries));
  vehicleTables.set(key,groups);
}
function loadPois(id){
  const key=poiKey(id);
  if(poiCache.has(key)){renderLayers();renderStage();refreshRecommendations();requestPaint();return}
  if(mode==='king'){
    const records=window.KingMaps?.[id]||[];
    const groups=BattleTables.prepare(id,'king',records);
    cacheStages(key,BattleTables.kingStages(records,groups,poiCategory),groups);
    if(currentPlan()){counts();renderCalloutList()}
    renderLayers();renderStage();refreshRecommendations();requestPaint();return;
  }
  if(poiLoading.has(id)){renderLayers();renderStage();refreshRecommendations();requestPaint();return}
  poiLoading.add(id);renderLayers();renderStage();refreshRecommendations();requestPaint();
  const script=document.createElement('script');
  script.src=`${DATA_ROOT}/map_${id}.js`;
  script.onload=script.onerror=()=>{
    const info=window[id]?.info;
    for(const variant of ['attack','occupy']){
      const key=id+':'+variant,source=window[id+'_pc'+(variant==='occupy'?'_s':'')];
      try{
        if(!info||!Array.isArray(source?.mapArticle))throw new Error('未找到点位记录');
        const stages=variant==='attack'&&source.mapArticle.some(Array.isArray)?source.mapArticle:[source.mapArticle];
        const stageSets=stages.map(stage=>extractStage(stage,info));
        const groups=BattleTables.prepare(id,variant,VehicleData.parse(source,info,variant,gameToWorld));
        const alternate=variant==='attack'?window.AttackReference?.[id]:window.OccupyReference?.[id];
        if(alternate&&alternate.length===groups.length){
          const refs=groups.map((g,i)=>({...g,rows:alternate[i]}));
          const layers=stageSets.map((set,i)=>({...set,items:BattleTables.placeSpawns(set.items,refs[i].rows)}));
          cacheStages(key+'-ref',layers,refs);
        }
        for(const [i,set] of stageSets.entries())set.items=BattleTables.placeSpawns(set.items,groups[i].rows);
        cacheStages(key,stageSets,groups);
      }catch(error){
        console.warn('地图点位读取失败',key,error);
        if(key===poiKey(current))toast('无法读取当前模式的点位数据');
      }
    }
    for(const suffix of ['','_pc','_pc_s','_mobile','_mobile_s'])delete window[id+suffix];
    script.remove();poiLoading.delete(id);
    if(current===id){counts();renderCalloutList();renderLayers();renderStage();refreshRecommendations();requestPaint()}
  };
  document.head.appendChild(script);
}

function renderLayers(){let items=currentPois(),boundaries=currentBoundaries(),loading=poiLoading.has(current);$("#layerSummary").textContent=loading?'正在载入点位':`${items.length} 个${mode==='king'?'参考':'地图'}点位`;$("#layerList").innerHTML=LAYERS.map(layer=>{let count=layer.id==='boundary'?boundaries.map.length+boundaries.regions.length:items.filter(item=>item.category===layer.id).length,unit=layer.id==='boundary'?' 个区域':' 个点位',enabled=project.layers[layer.id];return`<button class="layer-item${enabled?' enabled':''}" data-layer="${layer.id}"><span class="layer-symbol">${layerSymbols[layer.id]?`<img src="${ICON_ROOT}/${layerSymbols[layer.id]}.png" alt="" draggable="false">`:`<i data-lucide="${layer.icon}"></i>`}</span><span class="layer-copy"><b>${layer.name}</b><small>${loading?'载入中':count+unit}</small></span><span class="layer-toggle"></span></button>`}).join('');window.lucide?.createIcons();let all=LAYERS.every(layer=>project.layers[layer.id]);$("#toggleAllLayers").textContent=all?'全部隐藏':'全部显示'}
function escapeHtml(value){let node=document.createElement('span');node.textContent=String(value||'');return node.innerHTML}
function renderCalloutList(){let callouts=sceneCallouts(),allAreasHidden=callouts.length&&callouts.every(item=>item.showArea===false),allNamesHidden=callouts.length&&callouts.every(item=>item.showName===false),allHidden=allAreasHidden&&allNamesHidden;$("#calloutList").innerHTML=callouts.length?callouts.map(item=>`<article class="callout-item" data-callout-id="${item.id}"><div class="callout-item-head"><span class="callout-dot"></span><b>${escapeHtml(item.name)}</b><button class="callout-delete" data-callout-action="delete" title="删除地名"><i data-lucide="trash-2"></i></button></div><div class="callout-switches"><button class="callout-switch${item.showArea!==false?' enabled':''}" data-callout-action="area">范围</button><button class="callout-switch${item.showName!==false?' enabled':''}" data-callout-action="name">名称</button></div></article>`).join(''):'<div class="callout-empty">当前地图还没有地名<br>使用画布左侧的地名工具圈定</div>';$("#toggleAllCalloutAreas").textContent=allAreasHidden?'显示全部范围':'关闭全部范围';$("#toggleAllCalloutNames").textContent=allNamesHidden?'显示全部名称':'关闭全部名称';$("#toggleAllCallouts").textContent=allHidden?'显示所有地名':'关闭所有地名';[$("#toggleAllCalloutAreas"),$("#toggleAllCalloutNames"),$("#toggleAllCallouts")].forEach(button=>button.disabled=!callouts.length);window.lucide?.createIcons()}
function getPoiIcon(name){
  if(poiIcons.has(name))return poiIcons.get(name);
  const image=new Image(),entry={image,state:'loading'};
  entry.promise=new Promise(resolve=>{
    image.onload=image.onerror=e=>{entry.state=e.type==='load'?'ready':'error';requestPaint();resolve(entry)};
  });
  image.src=`${ICON_ROOT}/${name}.png`;poiIcons.set(name,entry);return entry;
}
function drawSymbol(ctx,image,x,y,size){
  const ratio=size/Math.max(image.naturalWidth,image.naturalHeight);
  const w=image.naturalWidth*ratio,h=image.naturalHeight*ratio;
  ctx.drawImage(image,x-w/2,y-h/2,w,h);
}
function drawUnit(ctx,o){
  const item=unitFor(o.unit);if(!item)return;
  const {x,y}=w2s(o.points[0]),size=unitSize(o),path=localSymbols[item.icon];
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle=o.color||'#efefef';
  ctx.shadowColor='#000';ctx.shadowBlur=3;
  if(path){
    ctx.save();ctx.scale(size/32,size/32);
    const shape=new Path2D(path);
    if(item.icon!=='person'&&item.icon!=='bunker')ctx.fillStyle='#fff';
    ctx.lineJoin='round';ctx.lineWidth=2;ctx.strokeStyle='#0b100f';
    ctx.stroke(shape);ctx.fill(shape,'evenodd');ctx.restore();
  }else{
    const icon=getPoiIcon(item.icon);
    if(icon.state==='ready'){
      drawSymbol(ctx,icon.image,0,0,size);
    }else{
      ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill();
    }
  }
  if(item.icon!=='person'&&item.icon!=='bunker'){
    ctx.shadowBlur=0;ctx.fillRect(-size*.23,size/2,size*.46,3);
  }
  ctx.restore();
}
function unitSize(o){return o.width>=9?34:o.width<=2?16:24}
function renderPolygons(ctx,polygons,{stroke,fill,dash=[],lineWidth=1.5}){ctx.save();ctx.strokeStyle=stroke;ctx.fillStyle=fill;ctx.lineWidth=lineWidth;ctx.lineJoin='round';ctx.setLineDash(dash);polygons.forEach(polygon=>{if(polygon.points.length<3)return;ctx.beginPath();polygon.points.forEach((point,index)=>{let p=w2s(point);index?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.closePath();if(fill)ctx.fill();ctx.stroke()});ctx.restore()}
function drawBoundaries(ctx){let data=currentBoundaries();if(project.layers.boundary){renderPolygons(ctx,data.map,{stroke:'rgba(213,242,73,.72)',fill:'rgba(213,242,73,.018)',dash:[9,6],lineWidth:1.8});renderPolygons(ctx,data.regions,{stroke:'rgba(201,240,74,.48)',fill:'rgba(201,240,74,.028)',dash:[5,5],lineWidth:1.3})}if(project.layers.objective)renderPolygons(ctx,data.objectives,{stroke:'rgba(255,255,255,.72)',fill:'rgba(255,255,255,.05)',lineWidth:1.5})}
function poiSize(){return Math.round(Math.min(30,Math.max(14,18*view.scale/.18)))}
function drawPois(ctx){let items=currentPois(),r=wrap.getBoundingClientRect(),size=poiSize();items.forEach(item=>{if(!project.layers[item.category])return;let p=w2s(item);if(p.x<-24||p.y<-24||p.x>r.width+24||p.y>r.height+24)return;if(item.unit){drawUnit(ctx,{unit:item.unit,points:[item],width:size<20?2:5,color:item.side==='attack'?'#82ceff':item.side==='defense'?'#ff958b':'#efefef'});return}let icon=getPoiIcon(item.icon);if(icon.state==='ready'){ctx.save();ctx.shadowColor='#000a';ctx.shadowBlur=4;drawSymbol(ctx,icon.image,p.x,p.y,size);ctx.restore()}else{ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fillStyle='#d5f249';ctx.fill()}})}
function hoverPoi(event){let tip=$("#poiTooltip");if(tool!=='hand'||pointer||textPoint||pickObject(pos(event))){tip.classList.remove('open');return}let s=pos(event),items=currentPois(),found=null;for(let i=items.length-1;i>=0;i--){let item=items[i];if(!project.layers[item.category])continue;let p=w2s(item);if(Math.hypot(s.x-p.x,s.y-p.y)<poiSize()/2+3){found=item;break}}if(!found){tip.classList.remove('open');return}let layer=LAYERS.find(entry=>entry.id===found.category);const source=found.unit?unitFor(found.unit)?.icon:found.icon,img=tip.querySelector('img');
img.hidden=!source||!!localSymbols[source];if(!img.hidden)img.src=`${ICON_ROOT}/${source}.png`;tip.querySelector('b').textContent=found.name;const faction=found.unit&&({attack:mode==='occupy'?'GTI':'进攻方',defense:mode==='occupy'?'哈夫克':'防守方',both:'双方共用',unknown:'阵营待核'})[found.side];tip.querySelector('small').textContent=[faction,found.condition||layer?.name||'地图点位'].filter(Boolean).join(' · ');tip.style.left=Math.min(wrap.clientWidth-200,s.x+14)+'px';tip.style.top=Math.min(wrap.clientHeight-54,s.y+14)+'px';tip.classList.add('open')}
function range(w,h){
  const size=TILE*view.scale;
  return {minX:Math.max(0,Math.floor(-view.x/size)),maxX:Math.min(15,Math.ceil((w-view.x)/size)-1),
    minY:Math.max(0,Math.floor(-view.y/size)),maxY:Math.min(15,Math.ceil((h-view.y)/size)-1)};
}
function renderMap(ctx=mc,w,h,tiles){
  const r=wrap.getBoundingClientRect(),live=ctx===mc;
  w=w||r.width;h=h||r.height;
  if(live)tileFrame++;
  ctx.clearRect(0,0,w,h);ctx.save();
  ctx.fillStyle='#080a08';ctx.fillRect(0,0,w,h);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  const m=MAPS.find(e=>e.id===current),rg=range(w,h),size=TILE*view.scale,s=Math.ceil(size)+1;
  const now=Date.now();
  let ready=0,failed=0,requested=0,stalled=0,due=0;
  for(let y=rg.minY;y<=rg.maxY;y++)for(let x=rg.minX;x<=rg.maxX;x++){
    requested++;
    const t=tiles?tiles[requested-1]:tile(m,x,y),sx=view.x+x*size,sy=view.y+y*size;
    if(t.state==='ready'){
      ready++;
      ctx.drawImage(t.image,sx,sy,s,s);
    }else{
      if(t.state==='error')failed++;
      else if(live){
        t.frame=tileFrame;
        if(t.due<=now)stalled++;
        else if(!due||t.due<due)due=t.due;
      }
      ctx.fillStyle=(x+y)%2?'#11140f':'#0f120e';
      ctx.fillRect(sx,sy,s,s);
    }
  }
  ctx.strokeStyle='#d5f24938';ctx.lineWidth=1;
  ctx.strokeRect(view.x-.5,view.y-.5,SIZE*view.scale+1,SIZE*view.scale+1);
  ctx.restore();
  if(!live)return;
  watchVisibleImages(due);
  const loading=$("#loadingState"),retry=$('#retryMap'),missing=failed+stalled;
  const unavailable=requested>0&&missing===requested;
  loading.classList.toggle('hidden',!requested||!!missing||ready>=Math.min(requested,2));
  loading.querySelector('.spinner').hidden=unavailable;
  loading.lastElementChild.textContent=unavailable?'无法读取底图，请重试':'正在载入地图';
  retry.hidden=!missing;
  if(missing){
    retry.textContent=(unavailable?'无法读取底图':'缺 '+missing+' 块底图')+' · 重试缺图';
    retry.title='只重试当前视野内失败或超时的底图。仍失败请重新打开 EXE。';
  }
}
const w2s=p=>({x:view.x+p.x*view.scale,y:view.y+p.y*view.scale}),s2w=p=>({x:(p.x-view.x)/view.scale,y:(p.y-view.y)/view.scale});
function drawGadget(ctx,o){let center=w2s(o.points[0]),metric=MAP_METERS[current]||[2000,2000],radius=(meters,axis)=>meters*SIZE/metric[axis]*view.scale,label=o.gadget==='dataKnife'?'数据飞刀 50+15m':'回响 75m / 120°';ctx.save();ctx.strokeStyle=o.color;ctx.fillStyle=o.color;ctx.lineWidth=2;ctx.setLineDash([8,6]);if(o.gadget==='dataKnife'){[50,65].forEach((meters,index)=>{ctx.beginPath();ctx.ellipse(center.x,center.y,radius(meters,0),radius(meters,1),0,0,Math.PI*2);ctx.globalAlpha=index?.12:.06;ctx.fill();ctx.globalAlpha=.9;ctx.stroke()});ctx.setLineDash([]);ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(center.x-9,center.y+8);ctx.lineTo(center.x+8,center.y-9);ctx.moveTo(center.x+3,center.y-10);ctx.lineTo(center.x+9,center.y-4);ctx.stroke()}else{let angle=Number.isFinite(o.angle)?o.angle:-Math.PI/2,start=angle-Math.PI/3,end=angle+Math.PI/3,rx=radius(75,0),ry=radius(75,1);ctx.beginPath();ctx.moveTo(center.x,center.y);for(let i=0;i<=32;i++){let a=start+(end-start)*i/32;ctx.lineTo(center.x+Math.cos(a)*rx,center.y+Math.sin(a)*ry)}ctx.closePath();ctx.globalAlpha=.13;ctx.fill();ctx.globalAlpha=.9;ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(center.x,center.y);ctx.lineTo(center.x+Math.cos(angle)*rx,center.y+Math.sin(angle)*ry);ctx.stroke()}ctx.setLineDash([]);ctx.globalAlpha=1;ctx.font='700 11px Inter,"Microsoft YaHei",sans-serif';ctx.textBaseline='middle';let tw=ctx.measureText(label).width;ctx.fillStyle='#0a0c09df';ctx.fillRect(center.x-tw/2-6,center.y-34,tw+12,22);ctx.fillStyle=o.color;ctx.fillText(label,center.x-tw/2,center.y-23);ctx.restore()}
function drawObject(ctx,o,alpha=1){ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=o.color;ctx.fillStyle=o.color;ctx.lineWidth=Math.max(1.5,o.width||5);ctx.lineCap='round';ctx.lineJoin='round';let p=o.points||[];
if(o.type==='gadget'&&p.length){drawGadget(ctx,o)}
else if(o.type==='pen'&&p.length){
  let prev=w2s(p[0]);ctx.beginPath();ctx.moveTo(prev.x,prev.y);
  for(let i=1;i<p.length;i++){
    const next=w2s(p[i]);
    ctx.quadraticCurveTo(prev.x,prev.y,(prev.x+next.x)/2,(prev.y+next.y)/2);
    prev=next;
  }
  ctx.lineTo(prev.x,prev.y);ctx.stroke();
}
else if((o.type==='line'||o.type==='arrow'||o.type==='measure')&&p.length>1){let a=w2s(p[0]),b=w2s(p[1]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();if(o.type==='arrow'){let angle=Math.atan2(b.y-a.y,b.x-a.x),s=Math.max(12,ctx.lineWidth*3.2);ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-s*Math.cos(angle-Math.PI/6),b.y-s*Math.sin(angle-Math.PI/6));ctx.lineTo(b.x-s*.65*Math.cos(angle),b.y-s*.65*Math.sin(angle));ctx.lineTo(b.x-s*Math.cos(angle+Math.PI/6),b.y-s*Math.sin(angle+Math.PI/6));ctx.closePath();ctx.fill()}if(o.type==='measure'){[a,b].forEach(q=>{ctx.beginPath();ctx.arc(q.x,q.y,4.5,0,Math.PI*2);ctx.fill()});let metric=MAP_METERS[current]||[1000,1000],dx=(p[1].x-p[0].x)*metric[0]/SIZE,dy=(p[1].y-p[0].y)*metric[1]/SIZE,distance=Math.hypot(dx,dy),label=`${distance<100?distance.toFixed(1):Math.round(distance)} m`,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;ctx.font='700 12px Inter,"Microsoft YaHei",sans-serif';ctx.textBaseline='middle';let tw=ctx.measureText(label).width;ctx.fillStyle='#0a0c09df';ctx.fillRect(mx-tw/2-6,my-13,tw+12,26);ctx.strokeStyle=o.color;ctx.lineWidth=1;ctx.strokeRect(mx-tw/2-6,my-13,tw+12,26);ctx.fillStyle=o.color;ctx.fillText(label,mx-tw/2,my)}}
else if(o.type==='rect'&&p.length>1){let a=w2s(p[0]),b=w2s(p[1]);ctx.globalAlpha=alpha*.14;ctx.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.globalAlpha=alpha;ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y)}
else if(o.type==='circle'&&p.length>1){let a=w2s(p[0]),b=w2s(p[1]),r=Math.hypot(b.x-a.x,b.y-a.y);ctx.beginPath();ctx.arc(a.x,a.y,r,0,Math.PI*2);ctx.globalAlpha=alpha*.14;ctx.fill();ctx.globalAlpha=alpha;ctx.stroke()}
else if(o.type==='marker'&&p.length){let q=w2s(p[0]),s=Math.max(13,(o.width||5)*2.8);ctx.shadowColor='#0008';ctx.shadowBlur=5;ctx.shadowOffsetY=2;ctx.beginPath();ctx.arc(q.x,q.y-s*.36,s*.62,Math.PI*.08,Math.PI*.92,true);ctx.lineTo(q.x,q.y+s);ctx.closePath();ctx.fill();ctx.shadowColor='transparent';ctx.beginPath();ctx.arc(q.x,q.y-s*.36,s*.2,0,Math.PI*2);ctx.fillStyle='#182018';ctx.fill()}
else if(o.type==='unit'&&p.length)drawUnit(ctx,o);
else if(o.type==='text'&&p.length)drawText(ctx,o);
ctx.restore()}
function calloutCenter(item){if(Array.isArray(item.points)&&item.points.length){return{x:item.points.reduce((sum,p)=>sum+p.x,0)/item.points.length,y:item.points.reduce((sum,p)=>sum+p.y,0)/item.points.length}}return{x:item.x,y:item.y}}
function drawCalloutArea(ctx,item){ctx.beginPath();if(Array.isArray(item.points)&&item.points.length){item.points.forEach((point,index)=>{let p=w2s(point);index?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});if(item.points.length>2){ctx.closePath();ctx.fill()}ctx.stroke()}else{let p=w2s(item);ctx.arc(p.x,p.y,item.radius*view.scale,0,Math.PI*2);ctx.fill();ctx.stroke()}}
function drawCallouts(ctx){let callouts=sceneCallouts();if(!callouts.length&&!pendingCallout)return;ctx.save();[...callouts,...(pendingCallout?[{...pendingCallout,showName:false}]:[])].forEach(item=>{let p=w2s(calloutCenter(item));if(item.showArea!==false){ctx.strokeStyle='rgba(80,220,210,.85)';ctx.fillStyle='rgba(45,190,180,.09)';ctx.lineWidth=2;ctx.setLineDash([8,6]);drawCalloutArea(ctx,item)}if(item.showName!==false){ctx.setLineDash([]);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 13px Inter,"Microsoft YaHei",sans-serif';let labelWidth=ctx.measureText(item.name).width;ctx.fillStyle='#071514dc';ctx.fillRect(p.x-labelWidth/2-7,p.y-13,labelWidth+14,26);ctx.strokeStyle='rgba(80,220,210,.75)';ctx.lineWidth=1;ctx.strokeRect(p.x-labelWidth/2-7,p.y-13,labelWidth+14,26);ctx.fillStyle='#74eee5';ctx.fillText(item.name,p.x,p.y)}});ctx.restore()}
function draw(ctx=dc,w,h,clear=true){
  if(ctx===dc&&document.hidden){overlayPending=true;return}
  const r=wrap.getBoundingClientRect(),live=ctx===dc;
  if(clear)ctx.clearRect(0,0,w||r.width,h||r.height);
  const floor=activeFloor(),opacity=Number($("#floorOpacity").value)/100;
  Structures.paint(ctx,floor,floorImage(),view,opacity);
  drawBoundaries(ctx);drawPois(ctx);
  if(floor?.marks)Structures.labels(ctx,floor,w2s,opacity,currentPois().filter(p=>project.layers[p.category]).map(w2s),mode);
  drawCallouts(ctx);
  for(const o of objects()){
    if(live&&pointer?.removed?.has(o))continue;
    drawObject(ctx,live&&pointer?.target===o&&pointer.preview?pointer.preview:o);
  }
  FieldScenes.flags(ctx,sceneCards(),w2s);
  if(!live)return;
  if(draft){
    if(draft.callout){
      ctx.save();ctx.strokeStyle='#50dcd2';ctx.fillStyle='rgba(45,190,180,.09)';
      ctx.lineWidth=2;ctx.setLineDash([8,6]);drawCalloutArea(ctx,{points:draft.points});ctx.restore();
    }else drawObject(ctx,draft,.72);
  }
  drawSelection(ctx,pointer?.preview||selectedObject());
}
function battleUnits(side,color){let units=[];(side?.infantry||[]).forEach(([x,y])=>units.push({type:'unit',unit:'person',points:[{x,y}],color,width:5}));(side?.vehicles||[]).forEach(([x,y,unit])=>units.push({type:'unit',unit,points:[{x,y}],color,width:5}));return units}
function drawBattleOverlay(ctx){if(current!==window.DELTAMAP_BATTLE?.map||!battlePoint)return;let round=window.DELTAMAP_BATTLE.rounds[battleRound];ctx.save();ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.setLineDash([10,7]);ctx.shadowColor='#000';ctx.shadowBlur=5;ctx.beginPath();battlePoint.front.forEach((point,index)=>{let p=w2s({x:point[0],y:point[1]});index?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.stroke();ctx.restore();battleUnits(battlePoint.attack,round.attackColor).forEach(unit=>drawObject(ctx,unit));battleUnits(battlePoint.defense,round.defenseColor).forEach(unit=>drawObject(ctx,unit));drawBattleLabel(ctx,battlePoint.attack,round.attack,round.attackColor);drawBattleLabel(ctx,battlePoint.defense,round.defense,round.defenseColor)}
function drawBattleLabel(ctx,side,name,color){let all=[...(side.infantry||[]),...(side.vehicles||[])];if(!all.length)return;let x=all.reduce((sum,p)=>sum+p[0],0)/all.length,y=all.reduce((sum,p)=>sum+p[1],0)/all.length,p=w2s({x,y});ctx.save();ctx.font='700 12px "Microsoft YaHei",sans-serif';let label=`${name} ${side.infantry.length}人 / ${side.vehicles.length}载具`,tw=ctx.measureText(label).width;ctx.fillStyle='#0a0c09df';ctx.fillRect(p.x-tw/2-6,p.y-42,tw+12,24);ctx.strokeStyle=color;ctx.strokeRect(p.x-tw/2-6,p.y-42,tw+12,24);ctx.fillStyle=color;ctx.fillText(label,p.x-tw/2,p.y-25);ctx.restore()}
function battleTime(seconds){let value=Math.max(0,Number(seconds)||0);return`${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`}
function selectBattlePoint(time){let round=window.DELTAMAP_BATTLE?.rounds?.[battleRound];if(!round)return;let best=round.points[0];round.points.forEach(point=>{if(point.time<=time)best=point});battlePoint=best;$("#battleClock").textContent=`回合 ${battleTime(time)} · 视频 ${battleTime(best.videoTime)}`;$("#battleSummary").textContent=`${round.attack} 进攻 / ${round.defense} 防守`;$("#battleAttackStats").style.color=round.attackColor||'#42a5ff';$("#battleDefenseStats").style.color=round.defenseColor||'#ffb43b';$("#battleAttackStats").textContent=`${round.attack} 兵力 ${best.attackForce}`;$("#battleDefenseStats").textContent=`${round.defense} 兵力 ${best.defenseForce}`;$("#battleObjectives").innerHTML=(best.objectives||[]).map(objective=>{let owner=objective.owner==='attack'?(round.attackColor||'#42a5ff'):objective.owner==='defense'?(round.defenseColor||'#ffb43b'):'#8b9387',progress=Math.max(0,Math.min(100,Number(objective.progress)||0));return`<div class="battle-objective" title="${objective.id} 占领进度 ${progress}%"><i class="battle-objective-fill" style="height:${progress}%;--owner:${owner}"></i><span>${objective.id}</span></div>`}).join('')}
function clearBattleReview(silent=false){window.DELTAMAP_BATTLE=null;battlePoint=null;battleRound=0;localStorage.removeItem('deltamap-battle-review-v1');$("#battleRounds").innerHTML='';$("#battleSummary").textContent='未导入复盘';$("#battleClock").textContent='';$("#battleAttackStats").textContent='';$("#battleDefenseStats").textContent='';$("#battleObjectives").innerHTML='';$("#battleScrubber").max=1;$("#battleScrubber").value=0;if(!silent)toast('复盘已清除')}
function renderBattleRounds(){let rounds=window.DELTAMAP_BATTLE?.rounds||[];$("#battleRounds").innerHTML=rounds.map((round,index)=>`<button class="${index===battleRound?'active':''}" data-battle-round="${index}">第 ${round.round} 轮</button>`).join('');let round=rounds[battleRound];if(!round)return clearBattleReview();$("#battleScrubber").max=round.duration;$("#battleScrubber").value=round.points[0].time;selectBattlePoint(round.points[0].time)}
async function importBattleReview(file){try{let data=JSON.parse(await file.text());if(data.schema!=='deltamap-force-review/v1'||!Array.isArray(data.rounds))throw 0;data.rounds=data.rounds.map(round=>({...round,points:Array.isArray(round.points)?round.points.filter(point=>Number.isFinite(point.attackForce)&&Number.isFinite(point.defenseForce)):[]})).filter(round=>round.points.length);if(!data.rounds.length)throw 0;window.DELTAMAP_BATTLE=data;battleRound=0;localStorage.setItem('deltamap-battle-review-v1',JSON.stringify(data));renderBattleRounds();toast('复盘 JSON 已导入')}catch{toast('没有可用的清晰兵力记录')}}
function setBattleVisible(visible){$("#battleTimeline").classList.toggle('review-hidden',!visible);$("#battleToggle").classList.toggle('battle-toggle-active',visible);$("#battleToggle").setAttribute('aria-pressed',String(visible));$("#battleToggle").title=visible?'隐藏复盘':'显示复盘';localStorage.setItem('deltamap-review-visible-v2',visible?'1':'0')}
function bindBattle(){$("#battleRounds").onclick=event=>{let button=event.target.closest('[data-battle-round]');if(!button)return;battleRound=Number(button.dataset.battleRound);renderBattleRounds()};$("#battleScrubber").oninput=event=>selectBattlePoint(Number(event.target.value));$("#importBattleReview").onclick=()=>$("#battleReviewFile").click();$("#clearBattleReview").onclick=()=>clearBattleReview();$("#battleToggle").onclick=()=>setBattleVisible($("#battleTimeline").classList.contains('review-hidden'));$("#battleReviewFile").onchange=event=>{if(event.target.files[0])importBattleReview(event.target.files[0]);event.target.value=''};setBattleVisible(localStorage.getItem('deltamap-review-visible-v2')==='1');window.DELTAMAP_BATTLE?renderBattleRounds():clearBattleReview(true)}
function pos(e){let r=drawCanvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
let selected=null,spaceHeld=false;
function selectedObject(){return selected&&objects().includes(selected)?selected:null}
function setSelection(o=null){
  if(!o&&!selected)return;
  selected=o;
  updateStyleBar();
  draw();
}
function deleteSelection(){
  const o=selectedObject();
  if(!o||pointer||!canEdit())return;
  project.drawings[current].splice(project.drawings[current].indexOf(o),1);
  setSelection();
  snapshot();save();counts();
}
function duplicateSelection(){
  const o=selectedObject();
  if(!o||pointer||!canEdit())return;
  const copy={...o,points:translatePoints(o.points,20,20)};
  delete copy.id;
  add(copy);setSelection(copy);
}
function translatePoints(points,dx,dy){
  return points.map(p=>({x:p.x+dx/view.scale,y:p.y+dy/view.scale}));
}
function screenDistance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function handlesFor(o){
  if(!o||o.points.length<2)return [];
  const a=w2s(o.points[0]),b=w2s(o.points[1]);
  if(o.type==='rect')return [a,b,{x:a.x,y:b.y},{x:b.x,y:a.y}];
  if(o.type==='circle')return [b];
  if(['line','arrow','measure'].includes(o.type))return [a,b];
  return [];
}
function handleAt(s,tolerance){
  return handlesFor(selectedObject()).findIndex(p=>screenDistance(p,s)<=tolerance);
}
function objectBounds(o){
  if(o.type==='text')return textBounds(o);
  if(o.type==='unit'){
    const size=unitSize(o),p=w2s(o.points[0]);
    return {x:p.x-size/2,y:p.y-size/2,w:size,h:size+3};
  }
  const a=w2s(o.points[0]);
  if(['marker','circle','gadget'].includes(o.type)){
    const r=o.type==='circle'&&o.points[1]?screenDistance(a,w2s(o.points[1])):
      o.type==='marker'?Math.max(13,(o.width||5)*2.8):21;
    return {x:a.x-r,y:a.y-r,w:r*2,h:r*2};
  }
  let x=a.x,y=a.y,right=x,bottom=y;
  for(const point of o.points){
    const p=w2s(point);
    x=Math.min(x,p.x);y=Math.min(y,p.y);right=Math.max(right,p.x);bottom=Math.max(bottom,p.y);
  }
  return {x,y,w:right-x,h:bottom-y};
}
function drawSelection(ctx,o){
  if(!o?.points?.length)return;
  const {x,y,w,h}=objectBounds(o),pad=5+(o.width||0)*.5;
  ctx.save();
  ctx.lineWidth=1.5;ctx.strokeStyle='#d5f249';ctx.fillStyle='#10150e';
  ctx.shadowBlur=3;ctx.shadowColor='#060900';
  ctx.setLineDash([5,4]);ctx.strokeRect(x-pad,y-pad,w+2*pad,h+2*pad);ctx.setLineDash([]);
  for(const p of handlesFor(o)){
    ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  ctx.restore();
}
function constrainPoint(type,a,b,shift){
  if(!shift)return b;
  const dx=b.x-a.x,dy=b.y-a.y;
  if(type==='rect'){
    const edge=Math.max(Math.abs(dx),Math.abs(dy));
    return {x:a.x+(dx<0?-edge:edge),y:a.y+(dy<0?-edge:edge)};
  }
  if(!['line','measure','arrow'].includes(type))return b;
  const step=Math.PI/4,angle=Math.round(Math.atan2(dy,dx)/step)*step,length=Math.hypot(dx,dy);
  return {x:a.x+Math.cos(angle)*length,y:a.y+Math.sin(angle)*length};
}
function editPoints(o,handle,dx,dy,shift){
  if(handle<0){
    if(shift){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0}
    return translatePoints(o.points,dx,dy);
  }
  const points=o.points.slice(),[a,b]=points;
  // Rectangle corners 2 and 3 combine coordinates from opposite ends of the diagonal.
  const ix=o.type==='circle'||handle===1||handle===3?1:0,iy=o.type==='circle'||handle===1||handle===2?1:0;
  const anchor={x:points[1-ix].x,y:points[1-iy].y};
  const next=constrainPoint(o.type,anchor,{x:points[ix].x+dx/view.scale,y:points[iy].y+dy/view.scale},shift);
  if(screenDistance(next,anchor)*view.scale<3)return [a,b];
  points[ix]={...points[ix],x:next.x};points[iy]={...points[iy],y:next.y};
  return points;
}

function down(e){
  if(e.button!==0&&e.button!==1)return;
  if(textPoint){commitText();return}
  const s=pos(e),world=s2w(s),touch=e.pointerType==='touch';
  if(pickCallback&&e.button===0){
    if(world.x<0||world.y<0||world.x>SIZE||world.y>SIZE)return toast('请点在地图范围内');
    finishPick(world,true);return;
  }
  if(pointer){
    if(!touch||!pointer.touch||pointer.pinch)return;
    // A second finger discards the uncommitted stroke or drag and starts navigation.
    const first=pointer.last;
    pointer={id:pointer.id,other:e.pointerId,touch:true,pinch:true,first,second:s,
      distance:Math.max(1,screenDistance(first,s)),scale:view.scale,
      anchor:s2w({x:(first.x+s.x)/2,y:(first.y+s.y)/2})};
    draft=null;
    drawCanvas.setPointerCapture(e.pointerId);
    draw();return;
  }
  closeMenu();if(pendingCallout){cancelCallout();draw()}
  if(e.button===1)e.preventDefault();
  const pan=spaceHeld||e.button===1;
  if(!canEdit()&&tool!=='hand'&&!pan){toast('当前以观察者身份加入，不能编辑');return}
  const action=pan?'pan':tool;
  if(action==='unit'&&!unitType){toast($('#unitNote').textContent);return}
  pointer={id:e.pointerId,start:s,last:s,world,touch,action};
  drawCanvas.setPointerCapture(e.pointerId);
  if(action==='pan'||action==='hand'){
    const handle=pan||!canEdit()?-1:handleAt(s,touch?16:9);
    const target=pan||!canEdit()?null:handle>=0?selectedObject():pickObject(s);
    if(!pan)setSelection(target);
    if(target){pointer.target=target;pointer.handle=handle}
    else pointer.origin={x:view.x,y:view.y};
    drawCanvas.style.cursor=target?'move':'grabbing';
    return;
  }
  setSelection();
  if(action==='text')return;
  if(action==='eraser'){pointer.removed=new Set();erase(s);return}
  if(action==='marker'||action==='unit'||action==='gadget'){
    draft={type:action,points:[world],color,width};
    if(action==='unit')draft.unit=unitType;
    if(action==='gadget'){draft.gadget=gadgetType;if(gadgetType==='echoUltimate')draft.angle=-Math.PI/2}
  }else{
    const free=action==='pen'||action==='callout';
    draft={type:free?'pen':action,points:free?[world]:[world,world],color,width};
    if(action==='callout')draft.callout=true;
  }
  draw();
}
function move(e){
  const s=pos(e);
  if(!pointer){
    if(e.pointerType==='mouse'&&!spaceHeld&&tool==='hand'&&canEdit())
      drawCanvas.style.cursor=handleAt(s,9)>=0?'crosshair':pickObject(s)?'move':'';
    return;
  }
  if(pointer.pinch){
    if(e.pointerId===pointer.id)pointer.first=s;
    else if(e.pointerId===pointer.other)pointer.second=s;
    else return;
    const {first,second,scale,distance,anchor}=pointer;
    const cx=(first.x+second.x)/2,cy=(first.y+second.y)/2;
    zoom(scale*screenDistance(first,second)/(distance*view.scale),cx,cy);
    view.x=cx-anchor.x*view.scale;view.y=cy-anchor.y*view.scale;clamp();return;
  }
  if(e.pointerId!==pointer.id)return;
  const {start,origin,target,action,handle,world}=pointer;
  // Captured pointer events may be outside the viewport. Keep the drop reachable.
  if(!origin){
    s.x=Math.max(0,Math.min(drawCanvas.clientWidth,s.x));
    s.y=Math.max(0,Math.min(drawCanvas.clientHeight,s.y));
  }
  const dx=s.x-start.x,dy=s.y-start.y;
  if(origin){
    view.x=origin.x+dx;view.y=origin.y+dy;clamp();queue();
  }else if(target){
    // Keep the project immutable until pointerup, including during autosave and collaboration.
    pointer.preview=screenDistance(s,start)>2?{...target,points:editPoints(target,handle,dx,dy,e.shiftKey)}:null;
    requestPaint();
  }else if(action==='eraser'){
    if(screenDistance(s,pointer.last)>1)erase(s);
  }else if(draft){
    if(action==='gadget'&&draft.gadget==='echoUltimate'){
      if(Math.hypot(dx,dy)>2)draft.angle=Math.atan2(dy,dx);
    }else if(action==='pen'||action==='callout'){
      const samples=e.getCoalescedEvents?.()||[];
      for(const sample of samples)appendStrokePoint(pos(sample));
      appendStrokePoint(s);
    }else if(draft.points.length===1)draft.points[0]=s2w(s);
    else draft.points[1]=constrainPoint(action,world,s2w(s),e.shiftKey);
    requestPaint();
  }
  pointer.last=s;
}
function appendStrokePoint(s){
  if(s.x<0||s.x>drawCanvas.clientWidth||s.y<0||s.y>drawCanvas.clientHeight)return;
  const point=s2w(s),points=draft.points;
  if(screenDistance(point,points[points.length-1])*view.scale>=1.25)points.push(point);
}
function endPointer(){
  const active=pointer;
  pointer=null;draft=null;
  drawCanvas.style.cursor=spaceHeld?'grab':'';
  for(const id of [active.id,active.other]){
    if(id!=null&&drawCanvas.hasPointerCapture(id))drawCanvas.releasePointerCapture(id);
  }
}
function cancelGesture(e){
  if(e&&e.pointerId!==pointer?.id&&e.pointerId!==pointer?.other)return;
  if(pointer){endPointer();draw()}
  else drawCanvas.style.cursor=spaceHeld?'grab':'';
}
function up(e){
  if(!pointer||e.pointerId!==pointer.id&&e.pointerId!==pointer.other)return;
  if(pointer.pinch){cancelGesture();return}
  move(e);
  const {target,preview,removed,last,action,start}=pointer,shape=draft;
  endPointer();
  if(!canEdit()){draw();return}
  if(target&&preview&&objects().includes(target)){
    target.points=preview.points;snapshot();save();
  }else if(removed?.size){
    project.drawings[current]=project.drawings[current].filter(o=>!removed.has(o));
    snapshot();save();counts();
  }else if(action==='text'){
    const item=pickObject(last,'text');
    if(item){setSelection(item);showText(last,item.points[0],item)}
    else showText(last,s2w(last));
  }else if(shape){
    if(shape.callout){
      if(shape.points.length>2){pendingCallout={points:shape.points};showCalloutEditor(last)}
      else toast('请拖动圈出一个完整范围');
    }else if(shape.type==='pen'?shape.points.length>1:shape.points.length===1||screenDistance(start,last)>3){
      add(shape);return;
    }
  }
  draw();
}
function add(o){project.drawings[current].push(tagDrawing(o));snapshot();save();counts();draw()}
function seg(p,a,b){let dx=b.x-a.x,dy=b.y-a.y;if(!dx&&!dy)return Math.hypot(p.x-a.x,p.y-a.y);let t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)}
function hit(o,s,inside=false){
  if(!o.points?.length)return false;
  const [a,b]=o.points,p=s2w(s),r=screenDistance(p,a)*view.scale;
  const tol=(7+(o.width||5)/2)/view.scale;
  if(o.type==='text'){
    const box=textBounds(o);
    return s.x>=box.x-4&&s.x<=box.x+box.w+4&&s.y>=box.y-4&&s.y<=box.y+box.h+4;
  }
  if(o.type==='marker')return r<Math.max(18,(o.width||5)*2.8+4);
  if(o.type==='unit')return r<Math.max(14,unitSize(o)/2+4);
  if(o.type==='gadget')return r<24||Math.abs(s.x-w2s(a).x)<50&&Math.abs(s.y-w2s(a).y+23)<11;
  if(!b)return false;
  if(o.type==='circle'){
    const delta=screenDistance(p,a)-screenDistance(a,b);
    return inside?delta<=0:Math.abs(delta)<=tol;
  }
  if(o.type==='rect'){
    const x=Math.max(Math.min(a.x,b.x)-p.x,p.x-Math.max(a.x,b.x));
    const y=Math.max(Math.min(a.y,b.y)-p.y,p.y-Math.max(a.y,b.y));
    return inside?Math.max(x,y)<=0:Math.abs(Math.max(x,y))<=tol;
  }
  if(o.type==='measure'&&Math.abs(p.x-(a.x+b.x)/2)*view.scale<26&&Math.abs(p.y-(a.y+b.y)/2)*view.scale<13)return true;
  for(let i=1;i<o.points.length;i++)if(seg(p,o.points[i-1],o.points[i])<=tol)return true;
  return false;
}
function pickObject(s,type){
  const items=objects();
  let fill=null;
  for(let i=items.length-1;i>=0;i--){
    const o=items[i];
    if(type&&type!==o.type||pointer?.removed?.has(o))continue;
    if(hit(o,s))return o;
    // Prioritize strokes and labels inside an area over the area's translucent fill.
    if(!fill&&tool==='hand'&&(o.type==='circle'||o.type==='rect')&&hit(o,s,true))fill=o;
  }
  return fill;
}
function erase(s){
  const o=pickObject(s);
  if(o){pointer.removed.add(o);requestPaint()}
}
function canvasKey(e){
  if($('#workbench').open||$('#prepSheet').open)return;
  if(pickCallback&&e.key==='Escape'){finishPick(null,true);return}
  if(e.defaultPrevented||e.isComposing||e.altKey)return;
  const focused=document.activeElement;
  if(focused?.isContentEditable||focused?.matches('input,textarea,select')||
     $('#clearDialog.open,#collabPanel.open,#textEditor.open,#calloutEditor.open'))return;
  const key=e.key.toLowerCase(),command=e.ctrlKey||e.metaKey;
  if(key==='escape'){
    if(pointer)cancelGesture();
    else if(selectedObject())setSelection();
    else select('hand');
    closeMenu();return;
  }
  if(pointer)return;
  if(command){
    if(key==='z'||key==='y'){
      e.preventDefault();
      if(canEdit())restore(hIndex+(key==='y'||e.shiftKey?1:-1));
    }else if(key==='d'&&selectedObject()){
      e.preventDefault();if(!e.repeat)duplicateSelection();
    }
    return;
  }
  if(e.code==='Space'&&!focused?.matches('button:focus-visible')){
    e.preventDefault();spaceHeld=true;drawCanvas.style.cursor='grab';return;
  }
  const keys={1:'hand',2:'pen',3:'arrow',4:'marker',5:'text',6:'eraser'};
  if(keys[key]){if(canEdit()||key==='1')select(keys[key]);return}
  const o=selectedObject();
  if(!o||!canEdit())return;
  if(key==='delete'||key==='backspace'){e.preventDefault();deleteSelection();return}
  const delta={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key];
  if(delta){
    e.preventDefault();
    const step=e.shiftKey?10:1;
    o.points=translatePoints(o.points,delta[0]*step,delta[1]*step);snapshot();save();draw();
  }
}
function bindCanvasEditing(){
  drawCanvas.addEventListener('pointerdown',down);
  drawCanvas.addEventListener('pointermove',move);
  drawCanvas.addEventListener('pointerup',up);
  drawCanvas.addEventListener('pointercancel',cancelGesture);
  drawCanvas.addEventListener('lostpointercapture',cancelGesture);
  drawCanvas.addEventListener('dblclick',e=>{
    if(tool!=='hand'||!canEdit()||textPoint||pointer||spaceHeld)return;
    const s=pos(e),target=pickObject(s,'text');
    if(target){setSelection(target);showText(s,target.points[0],target)}
  });
  drawCanvas.addEventListener('wheel',e=>{
    e.preventDefault();if(pointer)return;
    const p=pos(e);zoom(e.deltaY<0?1.14:.875,p.x,p.y);
  },{passive:false});
  document.addEventListener('keydown',canvasKey);
  document.addEventListener('keyup',e=>{
    if(e.code==='Space'){spaceHeld=false;if(!pointer)drawCanvas.style.cursor=''}
  });
  window.addEventListener('blur',()=>{spaceHeld=false;cancelGesture()});
}
function select(t){
  if(!canEdit()&&t!=='hand'){toast('当前为观看模式');return}
  if(textPoint)commitText();
  cancelGesture();setSelection();tool=t;drawCanvas.dataset.tool=t;
  $$('.tool-btn').forEach(b=>{
    const active=b.dataset.tool===t;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
  });
  $('#unitPalette').classList.toggle('open',t==='unit');
  $('#gadgetPalette').classList.toggle('open',t==='gadget');
  if(t!=='callout'&&pendingCallout){cancelCallout();draw()}
  updateStyleBar();
}
function renderUnitPalette(){
  const categories=['全部','本图','地面','空中','水上','工事'];
  $('#unitPalette').innerHTML=`<div class="palette-heading"><strong>战术标识</strong><button class="icon-btn" data-close aria-label="关闭"><i data-lucide="x"></i></button></div>
    <div class="unit-tabs">${categories.map((group,i)=>`<button data-group="${group}" aria-pressed="${!i}" class="${i?'':'active'}">${group}</button>`).join('')}</div>
    <div class="unit-grid">${UNIT_TYPES.map(item=>`<button class="unit-option" data-unit="${item.id}" title="${item.name} · ${iconNote(item)}" aria-label="${item.name}">
      <span class="unit-glyph">${unitGlyph(item)}</span><span>${item.name}</span></button>`).join('')}</div>
    <small id="unitNote"></small>`;
  refreshRecommendations();
}
function refreshRecommendations(){
  const panel=$('#unitPalette'),filter=panel.querySelector('[data-group].active')?.dataset.group;
  if(!filter)return;
  const available=new Set();
  const addId=id=>{const item=unitFor(id);if(item)available.add(item.id)};
  for(const group of vehicleTables.get(displayKey())||[])for(const row of group.rows)addId(row.icon);
  for(const point of poiCache.get(displayKey())?.[0]||[])addId(point.icon);
  const matches=item=>filter==='本图'?available.has(item.id):filter==='全部'||item.group===filter;
  if(!unitType||!matches(unitFor(unitType))){
    unitType=UNIT_TYPES.find(matches)?.id||null;
    if(tool==='unit')updateStyleBar();
  }
  for(const b of panel.querySelectorAll('[data-unit]')){
    const item=unitFor(b.dataset.unit);
    b.hidden=!matches(item);
    b.classList.toggle('active',item.id===unitType);b.setAttribute('aria-pressed',String(item.id===unitType));
  }
  $('#unitNote').textContent=filter==='本图'?(poiLoading.has(current)?'正在读取本图载具':available.size?'本模式各阶段的部署载具与固定点位':'该模式没有载具或工事记录'):'拖到地图上，或点选后连续放置';
}
function bindUnitPalette(){
  renderUnitPalette();
  const panel=$('#unitPalette');
  panel.onclick=e=>{
    const tab=e.target.closest('[data-group]');
    if(tab){
      for(const b of panel.querySelectorAll('[data-group]')){
        b.classList.toggle('active',b===tab);b.setAttribute('aria-pressed',String(b===tab));
      }
      refreshRecommendations();panel.querySelector('.unit-grid').scrollTop=0;return;
    }
    if(e.target.closest('[data-close]'))return select('hand');
    const button=e.target.closest('[data-unit]');if(!button)return;
    unitType=button.dataset.unit;refreshRecommendations();select('unit');
    if(matchMedia('(max-width:760px)').matches)panel.classList.remove('open');
  };
  bindPaletteDrag(panel);
}
function renderGadgetPalette(){
  $('#gadgetPalette').innerHTML=GADGET_TYPES.map(item=>`<button class="unit-option${item.id===gadgetType?' active':''}" data-gadget="${item.id}" title="${item.name}"><span class="gadget-option-icon"><i data-lucide="${item.icon}"></i></span><span>${item.name}</span></button>`).join('');
  window.lucide?.createIcons();
}
function bindGadgetPalette(){
  const panel=$('#gadgetPalette');
  renderGadgetPalette();
  panel.onclick=e=>{
    const button=e.target.closest('[data-gadget]');if(!button)return;
    gadgetType=button.dataset.gadget;renderGadgetPalette();select('gadget');
    if(matchMedia('(max-width:760px)').matches)panel.classList.remove('open');
  };
  bindPaletteDrag(panel);
}
function bindPaletteDrag(panel){
  let drag=null,blockClick=false;
  panel.addEventListener('click',e=>{
    if(blockClick&&e.detail){e.stopImmediatePropagation();e.preventDefault();blockClick=false}
  },true);
  function finish(e){
    if(!drag||e?.pointerId!=null&&drag.id!==e.pointerId)return;
    const {button,id,ghost}=drag;drag=null;
    if(button.hasPointerCapture(id))button.releasePointerCapture(id);
    if(!ghost)return;
    blockClick=true;setTimeout(()=>{blockClick=false},0);
    ghost.remove();const onMap=e?.type==='pointerup'&&document.elementFromPoint(e.clientX,e.clientY)===drawCanvas;
    panel.classList.remove('placing');
    if(!onMap||button.hidden||!canEdit()||!panel.classList.contains("open"))return;
    const world=s2w(pos(e));
    if(world.x<0||world.y<0||world.x>SIZE||world.y>SIZE){toast('请拖到地图范围内');return}
    const {unit,gadget}=button.dataset;
    const entry={type:unit?'unit':'gadget',points:[world],color,width};
    if(unit){entry.unit=unitType=unit;refreshRecommendations()}
    else{entry.gadget=gadgetType=gadget;renderGadgetPalette()}
    add(entry);select('hand');setSelection(entry);
  }
  panel.addEventListener('pointerdown',e=>{
    const button=e.target.closest('[data-unit],[data-gadget]');
    if(!button||e.button!==0||drag||pointer||!canEdit())return;
    blockClick=false;drag={button,id:e.pointerId,x:e.clientX,y:e.clientY};
    button.setPointerCapture(e.pointerId);
  });
  panel.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.ghost){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
      const ghost=drag.ghost=drag.button.firstElementChild.cloneNode(true);
      ghost.classList.add('placement-ghost');ghost.style.color=color;document.body.appendChild(ghost);
      panel.classList.add('placing');
    }
    drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(event,finish);
  window.addEventListener('blur',()=>finish());
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag){finish();e.preventDefault()}},true);
}
let textSize=18,textDraft=null;
const toolNames={hand:'选择与移动',pen:'画笔',line:'直线',arrow:'箭头',measure:'测距',rect:'矩形',circle:'圆形',marker:'标记',text:'文字',unit:'战术标识',gadget:'干员道具',eraser:'橡皮擦',callout:'地名'};
const toolTips={
  hand:'拖动标注或地图 · 双击文字编辑',pen:'按住拖动绘制 · 空格平移地图',
  line:'按住 Shift 锁定方向',arrow:'按住 Shift 锁定方向',measure:'拖动测距 · Shift 锁定方向',
  rect:'按住 Shift 绘制正方形',circle:'从圆心向外拖动',marker:'点击放置 · 拖动调整落点',
  text:'点击地图输入 · 点击文字修改',unit:'拖入地图或点选后放置',gadget:'拖入道具 · 使用回响时拖动指定方向',
  eraser:'拖动擦除标注 · Esc 取消',callout:'沿区域边缘拖动，松开后输入地名'
};
function fontSizeFor(o){return Math.max(12,Math.min(48,Number(o.fontSize)||Math.max(14,12+(o.width||5))))}
function textLayout(o){
  const size=fontSizeFor(o),font=`600 ${size}px Inter,"Microsoft YaHei",sans-serif`;
  const lineHeight=Math.ceil(size*1.35),lines=String(o.text||'').split(/\r?\n/),anchor=w2s(o.points[0]);
  dc.save();dc.font=font;
  let longest=0;for(const line of lines)longest=Math.max(longest,dc.measureText(line).width);
  dc.restore();
  return {font,lines,lineHeight,x:anchor.x-7,y:anchor.y-lineHeight/2-4,w:longest+14,h:lineHeight*lines.length+8};
}
function textBounds(o){return textLayout(o)}
function drawText(ctx,o){
  const {font,lines,lineHeight,x,y,w,h}=textLayout(o);
  ctx.fillStyle='#090e0be0';ctx.fillRect(x,y,w,h);
  ctx.fillStyle=o.color;ctx.font=font;ctx.textBaseline='middle';
  lines.forEach((line,i)=>ctx.fillText(line,x+7,y+4+(i+.5)*lineHeight));
}
function positionTextEditor(){
  if(!textPoint)return;
  const ed=$('#textEditor'),p=w2s(textPoint);
  let left=p.x+12,top=p.y+16;
  if(left+ed.offsetWidth>wrap.clientWidth-8)left=p.x-ed.offsetWidth-12;
  if(top+ed.offsetHeight>wrap.clientHeight-8)top=p.y-ed.offsetHeight-16;
  ed.style.left=Math.max(8,Math.min(wrap.clientWidth-ed.offsetWidth-8,left))+'px';
  ed.style.top=Math.max(8,Math.min(wrap.clientHeight-ed.offsetHeight-8,top))+'px';
}
function showText(s,w,target=null){
  if(!canEdit())return;
  textPoint=w;
  textDraft={target,fontSize:target?fontSizeFor(target):textSize,color:target?.color||color};
  const input=$('#textInput');input.value=target?.text||'';
  $('#textEditor').classList.add('open');
  updateStyleBar();positionTextEditor();input.focus({preventScroll:true});
  input.setSelectionRange(input.value.length,input.value.length);
}
function hideText(){
  if(!textPoint)return;
  textPoint=null;textDraft=null;
  $('#textEditor').classList.remove('open');
  updateStyleBar();
}
function commitText(){
  if(!textPoint)return;
  const text=$('#textInput').value.trim(),point=textPoint,{target,fontSize,color:tint}=textDraft;
  hideText();
  if(!text||!canEdit())return;
  const changes={text,fontSize,color:tint};
  if(target){
    if(!objects().includes(target))return;
    if(text===target.text&&fontSize===fontSizeFor(target)&&tint===target.color)return;
    Object.assign(target,changes);snapshot();save();draw();updateStyleBar();
  }else{
    add({type:'text',points:[point],width,...changes});
  }
}
function updateStyleBar(){
  const selection=selectedObject(),kind=textPoint?'text':selection?.type||tool;
  const tint=textDraft?.color||selection?.color||color,lineWidth=selection?.width||width;
  const size=textDraft?.fontSize??(selection?.type==='text'?fontSizeFor(selection):textSize);
  const style=$('#styleBar'),hasStyle=!['hand','callout','eraser'].includes(kind);
  style.hidden=!canEdit()||kind==='hand';
  $('#toolLabel').textContent=kind==='unit'?(unitFor(selection?.unit||unitType)?.name||'战术标识'):toolNames[kind];
  $('#toolHint').textContent=selection&&!textPoint?'方向键微调 · Ctrl+D 复制 · Del 删除':toolTips[tool];
  $('#colorRow').hidden=!hasStyle;
  $('.style-divider').hidden=!hasStyle||kind==='gadget';
  $('#widthControl').hidden=!hasStyle||kind==='text'||kind==='gadget';
  $('#fontControl').hidden=kind!=='text';
  $('#fontValue').value=size;
  $('#smallerText').disabled=size<=12;$('#largerText').disabled=size>=48;
  $('#selectionActions').hidden=!selection||!!textPoint;
  $('#editText').hidden=kind!=='text';
  for(const b of $$('.color-swatch')){
    const active=b.dataset.color===tint;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
  }
  for(const b of $$('#widthControl button')){
    const active=Number(b.dataset.width)===lineWidth;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
    const label=kind==='unit'||kind==='marker'?({2:'小',5:'中',9:'大'})[b.dataset.width]+'号标记':b.dataset.width+' px';
    b.title=label;b.setAttribute('aria-label',label);
  }
  for(const panel of $$('.unit-palette'))panel.style.setProperty('--unit-color',tint);
  if(textDraft){
    $('#textInput').style.color=tint;
    $('#textInput').style.fontSize=size+'px';positionTextEditor();
  }
}
function applyStyle(key,value){
  if(!canEdit()||pointer)return;
  const selection=selectedObject();
  if(textDraft){
    textDraft[key]=value;
    if(!textDraft.target){if(key==='fontSize')textSize=value;if(key==='color')color=value}
    $('#textInput').focus({preventScroll:true});
  }else if(selection){
    if(selection[key]===value)return;
    selection[key]=value;snapshot();save();draw();
  }else if(key==='width')width=value;
  else if(key==='color')color=value;
  else if(key==='fontSize')textSize=value;
  updateStyleBar();
}
function bindStyleBar(){
  $('#colorRow').onclick=e=>{
    const b=e.target.closest('.color-swatch');if(b)applyStyle('color',b.dataset.color);
  };
  $('#widthControl').onclick=e=>{
    const b=e.target.closest('[data-width]');if(b)applyStyle('width',Number(b.dataset.width));
  };
  $('#smallerText').onclick=()=>applyStyle('fontSize',Math.max(12,Number($('#fontValue').value)-2));
  $('#largerText').onclick=()=>applyStyle('fontSize',Math.min(48,Number($('#fontValue').value)+2));
  $('#deleteItem').onclick=deleteSelection;
  $('#duplicateItem').onclick=duplicateSelection;
  $('#editText').onclick=()=>{
    const o=selectedObject();if(o?.type==='text')showText(w2s(o.points[0]),o.points[0],o);
  };
  $('#confirmText').onclick=commitText;$('#cancelText').onclick=hideText;
  $('#textInput').onkeydown=e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();commitText()}
    else if(e.key==='Escape'){e.preventDefault();hideText()}
  };
  updateStyleBar();
}
function showCalloutEditor(screen){let editor=$("#calloutEditor"),left=Math.max(8,Math.min(wrap.clientWidth-Math.min(340,wrap.clientWidth-20)-8,screen.x+10));editor.style.left=left+'px';editor.style.top=Math.max(8,Math.min(wrap.clientHeight-50,screen.y-20))+'px';editor.classList.add('open');$("#calloutInput").value='';setTimeout(()=>$("#calloutInput").focus())}
function cancelCallout(){pendingCallout=null;$("#calloutEditor").classList.remove('open')}
function commitCallout(){if(!canEdit())return;let name=$("#calloutInput").value.trim();if(!name||!pendingCallout)return;project.callouts[current].push(tagDrawing({id:`c${Date.now().toString(36)}`,name,...pendingCallout,showArea:true,showName:true}));cancelCallout();renderCalloutList();save();draw();toast('地名已保存')}
function toast(msg){let e=$("#toast");e.textContent=msg;e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),2200)}function closeMenu(){$("#exportMenu").classList.remove('open')}function closePanel(){
  $('#mapPanel').classList.remove('open');$('#scrim').classList.remove('open');
  if(matchMedia('(max-width:760px)').matches){
    $('#mapPanel').inert=true;$('#mapPanelButton').setAttribute('aria-expanded','false');
  }
}
async function png(){
  const scope=scopeDescription(),floor=floorImage(),pausedView=JSON.stringify(view);
  const r=wrap.getBoundingClientRect(),m=MAPS.find(e=>e.id===current),rg=range(r.width,r.height);
  const wait=[],tiles=[];
  if(floor)wait.push(floor.ready);
  for(let y=rg.minY;y<=rg.maxY;y++)for(let x=rg.minX;x<=rg.maxX;x++){
    const entry=tile(m,x,y);
    tiles.push(entry);wait.push(entry.promise);
  }
  if(!tiles.length)return toast('视图内没有底图，请先回到地图');
  const now=Date.now();
  if(tiles.some(t=>t.state==='error'||t.state==='loading'&&t.due<=now)){
    if($('#retryMap').hidden){basePending=true;schedulePaint()}
    return toast('底图不完整，点「重试缺图」后再导出');
  }
  toast('正在生成图片…');
  for(const o of objects()){
    if(o.type!=='unit')continue;
    const name=unitFor(o.unit)?.icon;
    if(name&&!localSymbols[name])wait.push(getPoiIcon(name).promise);
  }
  for(const item of currentPois())if(project.layers[item.category]){
    const p=w2s(item);
    if(p.x<-24||p.y<-24||p.x>r.width+24||p.y>r.height+24)continue;
    const icon=item.unit?unitFor(item.unit)?.icon:item.icon;
    if(icon&&!localSymbols[icon])wait.push(getPoiIcon(icon).promise);
  }
  let timer;
  const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(false),imageWaitMs)});
  let loaded;
  try{loaded=await Promise.race([Promise.all(wait),timeout])}
  finally{clearTimeout(timer)}
  if(current!==m.id||scope!==scopeDescription()||JSON.stringify(view)!==pausedView)return toast('视图已切换，请重新导出');
  if(floor!==floorImage())return toast('室内图显示已改变，请重新导出');
  if(tiles.some(t=>t.state!=='ready'))return toast('底图不完整，点「重试缺图」后再导出');
  if(floor&&floor.status!=='ready'&&!activeFloor()?.model)return toast('室内图未载入，请重试室内图');
  if(!loaded)return toast('图片载入超时，请稍后重试');
  let ratio=Math.min(2,devicePixelRatio||1),out=document.createElement('canvas');out.width=Math.round(r.width*ratio);out.height=Math.round(r.height*ratio);let ctx=out.getContext('2d');ctx.scale(ratio,ratio);renderMap(ctx,r.width,r.height,tiles);draw(ctx,r.width,r.height,false);ctx.fillStyle='#0a0c09c7';ctx.fillRect(14,14,Math.min(385,r.width-28),43);ctx.fillStyle='#d5f249';ctx.font='700 11px sans-serif';ctx.fillText('DELTAMAP',25,31);ctx.fillStyle='#f1f4ed';ctx.font='600 13px "Microsoft YaHei",sans-serif';ctx.fillText(m.name+" · "+scope,25,49,Math.min(362,r.width-50));out.toBlob(blob=>{if(!blob)return toast('导出失败');download(blob,`DeltaMap-${m.name}-${stamp()}.png`);toast('PNG 已导出')},'image/png')}
function json(){save(true);download(new Blob([JSON.stringify({...project,exportedAt:Date.now()},null,2)],{type:'application/json'}),`DeltaMap-战术方案-${stamp()}.json`);toast('战术文件已导出')}function download(blob,name){let u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1e3)}function stamp(){let n=new Date(),p=v=>String(v).padStart(2,'0');return`${n.getFullYear()}${p(n.getMonth()+1)}${p(n.getDate())}-${p(n.getHours())}${p(n.getMinutes())}`}
async function importFile(file){if(!canEdit())return;hideText();cancelCallout();try{let p=JSON.parse(await file.text());if(!canEdit())return;if(p.version!==1||!p.drawings)throw 0;let next=blank();MAPS.forEach(m=>{next.drawings[m.id]=Array.isArray(p.drawings[m.id])?p.drawings[m.id]:[];next.callouts[m.id]=Array.isArray(p.callouts?.[m.id])?p.callouts[m.id]:[]});next.layers={...defaultLayers(),...(p.layers||{})};next.stages=p.stages||{};FieldScenes.hydrate(next,p);Prep.hydrate(next,p);next.mode=cleanMode(p.mode);next.currentMap=MAPS.some(m=>m.id===p.currentMap)?p.currentMap:current;prepPanel?.reset();battlePanel?.resetTimers();project=next;current=next.currentMap;mode=next.mode;finishPick();squadPanel?.reset();list();$$('#modeSwitch button').forEach(button=>button.classList.toggle('active',button.dataset.mode===mode));$("#currentMapTitle").textContent=MAPS.find(m=>m.id===current).name;resetHistory();counts();renderLayers();renderCalloutList();renderStage();loadPois(current);save(true);fitted=false;fit();if(activeFloor())focusScene();toast('战术文件已恢复')}catch{toast('无法读取该战术文件')}}
function reviewTime(seconds){let value=Math.max(0,Number(seconds)||0);return`${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`}
function parseReviewTime(value){let parts=String(value||'').trim().split(':').map(Number);return parts.length===2&&parts.every(Number.isFinite)?Math.max(0,parts[0]*60+Math.min(59,parts[1])):0}
function reviewEscape(value){let node=document.createElement('span');node.textContent=String(value||'');return node.innerHTML}
function reviewValue(value){return Number.isFinite(value)?value:'--'}
function reviewDelta(value,previous){if(!Number.isFinite(value)||!Number.isFinite(previous))return'';let delta=value-previous;if(!delta)return'<span class="review-delta">0</span>';return`<span class="review-delta ${delta>0?'up':'down'}">${delta>0?'+':''}${delta}</span>`}
function reviewForce(units,color){let selected=(units||[]).filter(unit=>unit.color?.toLowerCase()===color?.toLowerCase());return{infantry:selected.filter(unit=>unit.unit==='person').length,vehicles:selected.filter(unit=>unit.unit!=='person').length}}
function pointForTime(time){return[...(project.review.points||[])].sort((a,b)=>a.time-b.time).filter(point=>point.time<=time).pop()||null}
function renderReview(){let review=project.review||defaultReview(),points=[...(review.points||[])].sort((a,b)=>a.time-b.time),duration=Math.max(1,(review.videoEndSecond||0)-(review.videoStartSecond||0),points.at(-1)?.time||0);$("#reviewRound").value=review.round||1;$("#reviewAttack").value=review.attack||'';$("#reviewDefense").value=review.defense||'';$("#reviewAttackColor").value=review.attackColor||'#42a5ff';$("#reviewDefenseColor").value=review.defenseColor||'#ffb43b';$("#reviewVideoStart").value=review.videoStartSecond?reviewTime(review.videoStartSecond):'';$("#reviewVideoEnd").value=review.videoEndSecond?reviewTime(review.videoEndSecond):'';$("#reviewScrubber").max=duration;$("#reviewCount").textContent=`${points.length} 个快照`;$("#reviewTimeline").innerHTML=points.length?points.map((point,index)=>{let previous=points[index-1],attack=reviewEscape(review.attack||'攻方'),defense=reviewEscape(review.defense||'守方'),videoTime=Number.isFinite(point.videoTime)?point.videoTime:(review.videoStartSecond||0)+point.time;return`<article class="review-point${reviewPlayback?.id===point.id?' active':''}" data-review-id="${point.id}"><button class="review-delete" data-delete-review="${point.id}" title="删除快照"><i data-lucide="x"></i></button><div class="review-point-head"><span class="review-point-time">回合 ${reviewTime(point.time)}</span><span class="review-point-stage">比赛 ${reviewTime(videoTime)}</span>${point.stage?`<span class="review-point-stage">${reviewEscape(point.stage)}</span>`:''}</div><div class="review-forces"><div class="review-force attack"><b>${attack}</b><span>步兵 ${reviewValue(point.attackInfantry)}${reviewDelta(point.attackInfantry,previous?.attackInfantry)} · 载具 ${reviewValue(point.attackVehicles)}${reviewDelta(point.attackVehicles,previous?.attackVehicles)}</span></div><div class="review-force defense"><b>${defense}</b><span>步兵 ${reviewValue(point.defenseInfantry)}${reviewDelta(point.defenseInfantry,previous?.defenseInfantry)} · 载具 ${reviewValue(point.defenseVehicles)}${reviewDelta(point.defenseVehicles,previous?.defenseVehicles)}</span></div></div>${point.note?`<p class="review-note">${reviewEscape(point.note)}</p>`:''}</article>`}).join(''):'<div class="review-empty">在地图上摆放双方单位，然后保存当前兵力分布</div>';window.lucide?.createIcons()}
function reviewNumber(id,max=999){return Math.max(0,Math.min(max,Number($(id).value)||0))}
function addReviewPoint(){reviewPlayback=null;let minute=reviewNumber('#reviewMinute',99),second=reviewNumber('#reviewSecond',59),time=minute*60+second,units=objects().filter(object=>object.type==='unit').map(object=>JSON.parse(JSON.stringify(object))),attack=reviewForce(units,project.review.attackColor),defense=reviewForce(units,project.review.defenseColor),point={id:Date.now().toString(36),time,videoTime:(project.review.videoStartSecond||0)+time,stage:$("#reviewStage").value.trim(),attackInfantry:attack.infantry,attackVehicles:attack.vehicles,defenseInfantry:defense.infantry,defenseVehicles:defense.vehicles,units,note:$("#reviewNote").value.trim()};project.review.points=project.review.points.filter(item=>item.time!==time);project.review.points.push(point);project.review.points.sort((a,b)=>a.time-b.time);$("#reviewNote").value='';renderReview();save();draw();toast(`已保存 ${units.length} 个单位的分布快照`)}
function loadReviewPoint(point){$("#reviewMinute").value=Math.floor(point.time/60);$("#reviewSecond").value=point.time%60;$("#reviewStage").value=point.stage||'';$("#reviewNote").value=point.note||'';$("#reviewTimeLabel").textContent=reviewTime(point.time);$("#reviewScrubber").value=point.time;playReviewAt(point.time)}
function playReviewAt(time){let point=pointForTime(time);reviewPlayback=point;$("#reviewPlayTime").textContent=`回合 ${reviewTime(time)} · 比赛 ${reviewTime((project.review.videoStartSecond||0)+time)}`;$("#reviewActivePoint").textContent=point?`${reviewTime(point.time)} ${point.stage||''} · ${point.units?.length||0} 个单位`:'该时间之前没有分布快照';renderReview();draw()}
function bindReview(){let syncMeta=()=>{project.review.round=reviewNumber('#reviewRound',99)||1;project.review.attack=$("#reviewAttack").value.trim();project.review.defense=$("#reviewDefense").value.trim();project.review.attackColor=$("#reviewAttackColor").value;project.review.defenseColor=$("#reviewDefenseColor").value;project.review.videoStartSecond=parseReviewTime($("#reviewVideoStart").value);project.review.videoEndSecond=parseReviewTime($("#reviewVideoEnd").value);renderReview();save()};['#reviewRound','#reviewAttack','#reviewDefense','#reviewAttackColor','#reviewDefenseColor','#reviewVideoStart','#reviewVideoEnd'].forEach(id=>$(id).addEventListener('change',syncMeta));['#reviewMinute','#reviewSecond'].forEach(id=>$(id).addEventListener('input',()=>$("#reviewTimeLabel").textContent=reviewTime(reviewNumber('#reviewMinute',99)*60+reviewNumber('#reviewSecond',59))));$("#reviewScrubber").oninput=event=>playReviewAt(Number(event.target.value));$("#exitReviewPlayback").onclick=()=>{reviewPlayback=null;$("#reviewActivePoint").textContent='已退出播放，可继续编辑地图单位';renderReview();draw()};$("#addReviewPoint").onclick=addReviewPoint;$("#reviewTimeline").onclick=event=>{let remove=event.target.closest('[data-delete-review]');if(remove){if(reviewPlayback?.id===remove.dataset.deleteReview)reviewPlayback=null;project.review.points=project.review.points.filter(point=>point.id!==remove.dataset.deleteReview);renderReview();save();draw();return}let entry=event.target.closest('[data-review-id]'),point=entry&&project.review.points.find(item=>item.id===entry.dataset.reviewId);if(point)loadReviewPoint(point)}}
function bindLayers(){$$('.side-tabs button').forEach(button=>button.onclick=()=>{$$('.side-tabs button').forEach(entry=>{let active=entry===button;entry.classList.toggle('active',active);entry.setAttribute('aria-selected',String(active))});$$('.panel-pane').forEach(pane=>pane.classList.toggle('active',pane.dataset.panelPane===button.dataset.panelTab));battlePanel?.render(true);squadPanel?.render()});$$('#modeSwitch button').forEach(button=>button.onclick=()=>switchMode(button.dataset.mode));$("#prevStage").onclick=()=>changeStage(-1);$("#nextStage").onclick=()=>changeStage(1);$("#layerList").onclick=event=>{let item=event.target.closest('.layer-item');if(!item)return;project.layers[item.dataset.layer]=!project.layers[item.dataset.layer];renderLayers();draw();save()};$("#toggleAllLayers").onclick=()=>{let enable=!LAYERS.every(layer=>project.layers[layer.id]);LAYERS.forEach(layer=>project.layers[layer.id]=enable);renderLayers();draw();save()};$("#calloutList").onclick=event=>{let entry=event.target.closest('[data-callout-id]'),action=event.target.closest('[data-callout-action]')?.dataset.calloutAction;if(!entry||!action||!canEdit())return;let callouts=project.callouts[current],item=callouts.find(value=>value.id===entry.dataset.calloutId);if(!item)return;if(action==='delete')project.callouts[current]=callouts.filter(value=>value!==item);if(action==='area')item.showArea=item.showArea===false;if(action==='name')item.showName=item.showName===false;renderCalloutList();save();draw()};drawCanvas.addEventListener('pointermove',hoverPoi);drawCanvas.addEventListener('pointerleave',()=>$("#poiTooltip").classList.remove('open'))}
function bind(){
  $('#retryMap').onclick=retryMap;
  $('#mapList').onclick=e=>{const item=e.target.closest('.map-item');if(item)switchMap(item.dataset.map)};
  $('#toolRail').onclick=e=>{
    const b=e.target.closest('.tool-btn');if(!b)return;
    const t=b.dataset.tool;
    if(t===tool&&['unit','gadget'].includes(t)&&$('#'+t+'Palette').classList.contains('open'))select('hand');
    else select(t);
  };
  bindStyleBar();bindCanvasEditing();
  $('#zoomIn').onclick=()=>zoom(1.25);$('#zoomOut').onclick=()=>zoom(.8);
  $('#fitView').onclick=fit;
  $('#undoButton').onclick=()=>restore(hIndex-1);$('#redoButton').onclick=()=>restore(hIndex+1);
  $('#exportButton').onclick=e=>{e.stopPropagation();commitText();$('#exportMenu').classList.toggle('open')};
  $('#exportMenu').onclick=e=>{
    const b=e.target.closest('[data-export]');if(!b)return;closeMenu();
    if(b.dataset.export==='png')png();
    if(b.dataset.export==='json')json();
    if(b.dataset.export==='import'&&canEdit())$('#fileInput').click();
  };
  document.addEventListener('click',closeMenu);
  $('#fileInput').onchange=e=>{if(e.target.files[0])importFile(e.target.files[0]);e.target.value=''};
  const narrow=matchMedia('(max-width:760px)'),toggle=$('#mapPanelButton');
  function syncPanel(){
    const open=narrow.matches?$('#mapPanel').classList.contains('open'):!document.body.classList.contains('map-collapsed');
    toggle.setAttribute('aria-expanded',String(open));$('#mapPanel').inert=!open;
  }
  toggle.onclick=()=>{
    if(narrow.matches){
      $('#mapPanel').classList.add('open');$('#scrim').classList.add('open');
    }else document.body.classList.toggle('map-collapsed');
    syncPanel();
  };
  $('#closeMapPanel').onclick=closePanel;$('#scrim').onclick=closePanel;
  narrow.addEventListener('change',()=>{closePanel();syncPanel()});syncPanel();
  $('#clearButton').onclick=()=>{
    if(!canEdit())return;
    commitText();
    if(objects().length)$('#clearDialog').classList.add('open');else toast('当前视图没有标注');
  };
  $('#cancelClear').onclick=()=>$('#clearDialog').classList.remove('open');
  $('#confirmClear').onclick=()=>{
    $('#clearDialog').classList.remove('open');if(!canEdit())return;
    cancelGesture();setSelection();const clearing=new Set(objects());project.drawings[current]=project.drawings[current].filter(o=>!clearing.has(o));snapshot();save();counts();draw();toast('已清空可见标注');
  };
  addEventListener('beforeunload',()=>{commitText();save(true)});
}
function toggleAllCallouts(field){if(!canEdit())return;let callouts=sceneCallouts(),allHidden=callouts.length&&callouts.every(item=>item[field]===false);callouts.forEach(item=>item[field]=allHidden);renderCalloutList();save();draw()}
function bindCalloutEditor(){$("#confirmCallout").onclick=commitCallout;$("#cancelCallout").onclick=cancelCallout;$("#calloutInput").onkeydown=event=>{if(event.isComposing||event.keyCode===229)return;if(event.key==='Enter')commitCallout();if(event.key==='Escape')cancelCallout()};$("#toggleAllCalloutAreas").onclick=()=>toggleAllCallouts('showArea');$("#toggleAllCalloutNames").onclick=()=>toggleAllCallouts('showName');$("#toggleAllCallouts").onclick=()=>{if(!canEdit())return;let callouts=sceneCallouts(),allHidden=callouts.length&&callouts.every(item=>item.showArea===false&&item.showName===false);callouts.forEach(item=>{item.showArea=allHidden;item.showName=allHidden});renderCalloutList();save();draw()}}
function init(){
  try{
    localStorage.removeItem('deltamap-battle-review-v1');
    localStorage.removeItem('deltamap-review-visible-v2');
  }catch{ /* Storage can be disabled in a local browser session. */ }
  $("#colorRow").innerHTML=COLORS.map((c,i)=>`<button class="color-swatch${i?'':' active'}" style="--swatch:${c}" data-color="${c}" aria-label="颜色 ${i+1}"></button>`).join('');list();$$('#modeSwitch button').forEach(button=>button.classList.toggle('active',button.dataset.mode===mode));$("#currentMapTitle").textContent=MAPS.find(m=>m.id===current).name;drawCanvas.dataset.tool=tool;resetHistory();counts();bind();bindLayers();attachScenes();attachPrep();attachBattlePanel();bindUnitPalette();bindGadgetPalette();bindCalloutEditor();window.lucide?.createIcons();renderLayers();renderCalloutList();renderStage();loadPois(current);new ResizeObserver(resize).observe(wrap);resize();if(activeFloor())focusScene();updateStyleBar()}init();
})();
