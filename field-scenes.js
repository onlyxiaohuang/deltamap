// Shared by the desktop bundle and the browser editor. Never persist bitmaps in a project.
(() => {
  'use strict';
  const manual=['地下','一楼','二楼','三楼','屋顶'].map((label,i)=>({label,id:'manual-'+i}));
  const images=new Map();
  // Working set only. The full floor atlas stays in the offline package.
  // Two of the largest packaged floors fit side by side for event comparisons.
  const maxImages=10,maxPixels=20*1024*1024;
  let pixels=0;
  function trimImages(){
    while(images.size>1&&(images.size>maxImages||pixels>maxPixels)){
      const oldest=images.keys().next().value,entry=images.get(oldest);
      images.delete(oldest);
      pixels-=entry.pixels;
      entry.refresh=null;
    }
  }
  function floors(id){return [...(SceneData.floors[id]||[]),...manual]}
  function phase(id,mode){
    if(mode==='occupy')return null;
    if(id==='pc')return {start:4,end:5,before:'尖塔坍塌前 · D',after:'尖塔坍塌后 · D2'};
    if(id==='tjg')return {start:3,end:4,before:'大事件前 · C1 / C2',after:'大事件后 · C3'};
    if(id==='jq')return {start:3,end:4,before:'C1 炸毁前 · C1 / C2',after:'C1 炸毁后 · C2'};
    return null;
  }
  function available(f,mode){
    return (!f.kingOnly||mode==='king')&&(!f.attackOnly||mode==='attack');
  }
  // Picking an unrelated sector must release the previous event's stage lock.
  function eventFor(id,mode,f,old){
    if(f?.only)return f.only;
    if(!f?.stage||!old)return old||'';
    const p=phase(id,mode);
    if(!p)return '';
    if(f.sharedPhase||f.stage===(old==='before'?p.start:p.end))return old;
    return '';
  }
  function scene(id,mode,raw){
    const f=floors(id).find(f=>f.id===raw?.floor);
    const event=['before','after'].includes(raw?.event)?raw.event:'';
    return {floor:f&&available(f,mode)&&(!f.only||f.only===event)?f.id:'',event};
  }
  function hydrate(target,source=target){
    const scenes={},squads={};
    for(const id of Object.keys(target.drawings)){
      if(!/^[a-z0-9]+$/.test(id))continue;
      for(const m of ['attack','king','occupy']){
        const key=id+':'+m,value=scene(id,m,source.scenes?.[key]);
        if(value.floor||value.event)scenes[key]=value;
      }
      const cards=source.squads?.[id];
      if(Array.isArray(cards))squads[id]=cards.filter(c=>c?.id).map(Squads.normalize);
    }
    target.scenes=scenes;target.squads=squads;
    return target;
  }
  function visible(item,s,includeShared=true){
    const scope=item.scope||{};
    if((scope.plan||'')!==(s.plan||''))return false;
    if(scope.mode&&scope.mode!==s.mode)return false;
    if(scope.stage&&s.stage&&scope.stage!==s.stage)return false;
    return ['event','floor'].every(k=>scope[k]?scope[k]===s[k]:includeShared||!s[k]);
  }
  function retryImage(f){
    const old=images.get(f?.file);
    if(!old||old.status==='ready')return false;
    old.refresh=null;
    images.delete(f.file);
    old.cancel?.();
    image(f,undefined,true);
    return true;
  }
  function image(f,refresh,retry=false){
    const file=f?.file;
    if(!file)return;
    const cached=images.get(file);
    if(cached){
      images.delete(file);images.set(file,cached);
      if(cached.status==='loading')cached.refresh=refresh;
      return cached;
    }
    const img=new Image(),entry={img,status:'loading',pixels:0,refresh};
    images.set(file,entry);trimImages();
    entry.ready=new Promise(resolve=>{
      entry.cancel=()=>{finish('error');img.removeAttribute?.('src')};
      function finish(status){
        if(entry.status!=='loading')return;
        entry.cancel=null;
        img.onload=img.onerror=null;
        entry.status=status;
        // An export may hold the entry after eviction. Resolve it without
        // putting the old image back or redrawing a different floor.
        resolve(status);
        if(images.get(file)!==entry)return;
        if(status==='ready'){
          entry.pixels=(img.naturalWidth||0)*(img.naturalHeight||0);
          pixels+=entry.pixels;trimImages();
        }
        const notify=entry.refresh;
        entry.refresh=null;notify?.();
      }
      img.onload=()=>finish('ready');
      img.onerror=()=>finish('error');
    });
    img.src='assets/interiors/'+file+(retry?'?retry='+Date.now():'');
    return entry;
  }
  function overlay(ctx,f,entry,view,opacity){
    if(entry?.status!=='ready')return;
    const x=view.x+f.x*view.scale,y=view.y+f.y*view.scale,w=f.w*view.scale,h=f.h*view.scale;
    ctx.save();
    ctx.globalAlpha=opacity;
    ctx.drawImage(entry.img,x,y,w,h);
    ctx.strokeStyle='#8cf5dd98';ctx.setLineDash([5,5]);ctx.lineWidth=1;
    ctx.strokeRect(x,y,w,h);
    ctx.restore();
  }
  function flags(ctx,cards,project){
    const placed=[];
    ctx.save();ctx.font='bold 12px "Microsoft YaHei",sans-serif';
    ctx.textBaseline='middle';ctx.textAlign='left';
    for(const card of cards){
      if(!card.point)continue;
      const c=Squads.normalize(card);
      if(!c.point)continue;
      const p=project(c.point);
      const text=(c.status==='done'?'✓ ':c.status==='doing'?'▶ ':'')+c.squad+' · '+c.objective;
      const w=Math.min(176,Math.ceil(ctx.measureText(text).width)+18);
      let x=p.x+12,y=p.y-40;
      if(x+w>ctx.canvas.width/ctx.getTransform().a)x=p.x-12-w;
      if(y<0)y=p.y+14;
      while(placed.some(a=>a.x<x+w&&x<a.x+a.w&&Math.abs(a.y-y)<25))y+=26;
      placed.push({x,y,w});
      ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fillStyle=c.color;ctx.fill();
      ctx.lineWidth=1.5;ctx.strokeStyle=c.color;
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(x>p.x?x:x+w,y+11);ctx.stroke();
      ctx.fillStyle='#091310ef';ctx.fillRect(x,y,w,22);ctx.fillStyle=c.color;ctx.fillRect(x,y,3,22);
      ctx.fillText(text,x+9,y+11,w-15);
    }
    ctx.restore();
  }
  window.FieldScenes={available,eventFor,hydrate,visible,scene,floors,phase,image,retryImage,overlay,flags};
})();
