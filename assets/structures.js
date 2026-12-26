// Everything here works from file://. Scene state contains only map, phase and floor IDs.
(() => {
  'use strict';
  const {floors,landmarks}=window.IndoorAtlas;
  for(const [id,extra] of Object.entries(floors)){
    const list=SceneData.floors[id]??=[];
    for(const floor of list){
      if(!landmarks[floor.id])continue;
      floor.marks=landmarks[floor.id];
      floor.stage=floor.id.includes('-c-')?3:4;
      floor.note='社区室内图上的结构路标。点选路标定位，桥面和下方水道分层判读。';
    }
    list.push(...extra);
    if(list.every(f=>f.stage))list.sort((a,b)=>a.stage-b.stage);
  }
  let style='plan';
  function wantsPlan(f){
    return Boolean(f?.file&&(!f.model||style==='plan'));
  }
  function guides(ctx,f,s){
    if(!f.guides)return;
    for(const [x1,y1,x2,y2] of f.guides){
      ctx.save();ctx.translate(x1,y1);ctx.rotate(Math.atan2(y2-y1,x2-x1));
      const len=Math.hypot(x2-x1,y2-y1);
      for(const [color,width] of [['#1e201dd9',4],['#ffcd77',2]]){
        ctx.strokeStyle=color;ctx.lineWidth=width/s;
        ctx.setLineDash([7/s,5/s]);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len,0);ctx.stroke();
        ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(len-10/s,-6/s);ctx.lineTo(len,0);ctx.lineTo(len-10/s,6/s);ctx.stroke();
      }
      ctx.restore();
    }
  }
  // Draw rising flights separately from horizontal landings. A repeated
  // projected flight shares its footprint with the stairs directly above.
  function drawStairs(ctx,f,s){
    const paths=IndoorAtlas.stairs[f.id];
    if(!paths)return;
    for(const points of paths){
      const width=f.id.startsWith('tjg-')?4.5:4;
      for(let i=1;i<points.length;i++){
        const [x,y,z]=points[i-1],[u,v,h]=points[i];
        const len=Math.hypot(u-x,v-y);
        if(!len)continue;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x));
        ctx.fillStyle='#d1d1c2';ctx.fillRect(0,-width/2,len,width);
        if(h>z){
          ctx.lineWidth=Math.max(.28,.8/s);ctx.strokeStyle='#34494c';ctx.strokeRect(0,-width/2,len,width);
          const n=Math.max(3,Math.floor(len*s/3.2));
          ctx.beginPath();
          for(let j=1;j<n;j++){
            ctx.moveTo(j*len/n,-width/2);ctx.lineTo(j*len/n,width/2);
          }
          ctx.stroke();
          const tip=Math.min(3.2,len*.32);
          ctx.beginPath();ctx.moveTo(.6,0);ctx.lineTo(len-.4,0);ctx.moveTo(len-tip,-1.4);ctx.lineTo(len-.4,0);ctx.lineTo(len-tip,1.4);
          ctx.lineJoin='round';ctx.strokeStyle='#122529';ctx.lineWidth=Math.max(1.75,2.8/s);ctx.stroke();
          ctx.strokeStyle='#fed686';ctx.lineWidth=Math.max(.64,1.25/s);ctx.stroke();
        }
        ctx.restore();
      }
    }
  }
  const cache=new WeakMap();
  function section(f){
    if(!cache.has(f)){
      const paths={};
      for(const k of ['surface','lines','zone','outline'])if(f[k])paths[k]=new Path2D(f[k]);
      cache.set(f,paths);
    }
    return cache.get(f);
  }
  function paint(ctx,f,entry,view,opacity){
    if(!f||opacity<=0)return;
    const s=view.scale,{x,y,w,h}=f;
    if(wantsPlan(f)&&entry?.status==='ready'){
      FieldScenes.overlay(ctx,f,entry,view,opacity);
      if(!f.guides&&!IndoorAtlas.stairs[f.id])return;
      ctx.save();ctx.translate(view.x,view.y);ctx.scale(s,s);ctx.globalAlpha=opacity;
      guides(ctx,f,s);drawStairs(ctx,f,s);ctx.restore();return;
    }
    if(!f.model||entry?.status==='loading')return;
    const {surface,lines,zone,outline}=section(f);
    ctx.save();
    ctx.translate(view.x,view.y);ctx.scale(s,s);
    ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.globalAlpha=opacity;
    ctx.fillStyle='#061417db';ctx.fillRect(x,y,w,h);
    ctx.lineWidth=1.15/s;ctx.lineCap='round';ctx.lineJoin='round';
    if(outline){
      ctx.fillStyle='#88bebb47';ctx.fill(outline,'evenodd');
      ctx.strokeStyle='#a4cdd1';ctx.setLineDash([5/s,4/s]);ctx.stroke(outline);ctx.setLineDash([]);
    }
    if(surface){
      ctx.fillStyle='#286e6d';ctx.fill(surface,'evenodd');
      ctx.strokeStyle='#72e1d6c7';ctx.stroke(surface);
    }
    if(lines){ctx.strokeStyle='#ffcf79dc';ctx.stroke(lines)}
    if(zone){
      ctx.setLineDash([5/s,4/s]);ctx.strokeStyle='#f6f4bf';ctx.stroke(zone);ctx.setLineDash([]);
    }
    guides(ctx,f,s);
    if(f.elevations){
      ctx.lineWidth=1.4/s;ctx.strokeStyle='#afd9ff';ctx.fillStyle='#103770';
      for(const [px,py] of f.elevations){
        ctx.beginPath();ctx.arc(px,py,3/s,0,2*Math.PI);ctx.fill();ctx.stroke();
      }
    }
    ctx.lineWidth=2/s;ctx.strokeStyle='#79d5c5b0';ctx.strokeRect(x,y,w,h);
    ctx.restore();
  }
  // Keep original indices for location buttons while hiding other modes' labels.
  function inMode(name,mode){
    if(name.startsWith('攻防 '))return mode==='attack';
    if(name.startsWith('胜者 '))return mode==='king';
    return true;
  }
  function labels(ctx,f,project,opacity,avoid,mode){
    if(!f?.marks||!opacity||!document.getElementById('indoorNames').checked)return;
    const scale=ctx.getTransform().a,W=ctx.canvas.width/scale,H=ctx.canvas.height/scale;
    const points=f.marks.filter(m=>inMode(m[2],mode)).map(([x,y,name,type])=>({...project({x,y}),name,type}));
    const occupied=points.map(({x,y})=>[x-10,y-10,20,20]);
    for(const {x,y} of avoid)occupied.push([x-16,y-16,32,32]);
    const free=(x,y,w,h)=>x>=4&&x+w<W-4&&y>=5&&y+h<H-4&&
      !occupied.some(([i,j,a,b])=>x<i+a+3&&x+w+3>i&&y<j+b+2&&y+h+2>j);
    ctx.save();ctx.globalAlpha=Math.min(1,opacity*1.4);
    ctx.font='600 12px "Microsoft YaHei",sans-serif';ctx.textBaseline='middle';ctx.textAlign='left';
    const placed=[];
    for(const {x,y,name,type} of points){
      if(x<0||x>W||y<0||y>H)continue;
      const color=type==='hint'?'#ffca79':'#8ef2dd';
      const w=Math.ceil(ctx.measureText(name).width)+17,h=23;
      let pos;
      for(const r of [16,35,56,81,112]){
        const options=[[x+r,y-h-6],[x-w-r,y-h-6],[x+r,y+6],[x-w-r,y+6],
          [x-w/2,y-r-h],[x-w/2,y+r],[x+r,y-r-h],[x-w-r,y+r],[x-w-r,y-r-h],[x+r,y+r]];
        pos=options.find(([u,v])=>free(u,v,w,h));
        if(pos)break;
      }
      if(pos){
        const [l,t]=pos;
        occupied.push([l,t,w,h]);placed.push({l,t,w,h,color,name});
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(Math.min(l+w,Math.max(l,x)),Math.min(t+h,Math.max(t,y)));
        ctx.strokeStyle='#071214';ctx.lineWidth=3;ctx.stroke();ctx.lineWidth=1.2;ctx.strokeStyle=color;ctx.stroke();
      }
      if(avoid.some(p=>Math.hypot(p.x-x,p.y-y)<10))continue;
      ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#001619';ctx.lineWidth=1.6;ctx.stroke();
    }
    for(const {l,t,w,h,color,name} of placed){
      ctx.fillStyle='#041314f5';ctx.fillRect(l,t,w,h);
      ctx.fillStyle=color;ctx.fillRect(l,t,2,h);
      ctx.fillText(name,l+9,t+h/2+.5);
    }
    ctx.restore();
  }
  function paired(id,f,event){
    if(!event)return;
    const list=SceneData.floors[id]||[];
    if(f?.pair)return list.find(v=>v.pair===f.pair&&v.only===event);
    if(!f)return list.find(v=>v.pair&&v.only===event);
  }
  function render(id,f,canEdit,mode,failed=false){
    const root=document.getElementById('indoorPanel');
    root.hidden=!f?.marks;
    if(root.hidden)return;
    const all=SceneData.floors[id].filter(i=>i.marks&&FieldScenes.available(i,mode));
    for(const button of root.querySelectorAll('[data-indoor-move]'))button.disabled=!canEdit||all.length<2;
    const enabled=!!(f.model&&f.file),plan=wantsPlan(f)&&!failed;
    const picker=root.querySelector('.indoor-styles');
    picker.hidden=!enabled;
    for(const b of picker.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.indoorStyle===style));
    const legend=root.querySelector('.slice-key');
    legend.hidden=!f.model||plan;
    legend.querySelector('.indoor-gold').hidden=!f.lines;
    legend.querySelector('.indoor-blue').hidden=!f.elevations;
    const key=root.querySelector('.plan-key');
    key.hidden=!plan||(!enabled&&!IndoorAtlas.stairs[f.id]);
    key.querySelector('.plan-up').hidden=!IndoorAtlas.stairs[f.id];
    key.querySelector('.plan-outline').hidden=!f.traced;
    key.querySelector('.plan-gap').hidden=!f.hatched;
    key.querySelector('.plan-obstacle').hidden=!enabled;
    key.querySelector('span').hidden=!enabled;
    if(root.dataset.mode===mode&&root.dataset.floor===f.id&&root.dataset.display===String(plan)&&root.dataset.error===String(failed))return;
    root.dataset.floor=f.id;root.dataset.mode=mode;
    root.dataset.display=String(plan);
    root.dataset.error=String(failed);
    root.scrollTop=0;
    root.querySelector('strong').textContent=f.label;
    const note=plan&&f.hatched?'斜纹仅示历史据点缺面区。':failed&&f.model?'室内图缺失，已切回剖线。':'';
    root.querySelector('.indoor-note').textContent=note+f.note;
    const list=root.querySelector('.indoor-locations');
    list.replaceChildren(...f.marks.map(([x,y,name,type],idx)=>{
      const b=document.createElement('button');
      b.hidden=!inMode(name,mode);
      b.type='button';b.textContent=name;b.dataset.indoorPlace=idx;b.title='定位到'+name;
      if(type)b.className='indoor-'+type;
      return b;
    }));
  }
  function attach({get,map,mode,choose,focus,draw,refresh}){
    document.getElementById('indoorNames').onchange=()=>draw();
    document.getElementById('indoorPanel').onclick=e=>{
      const b=e.target.closest('button'),f=get();
      if(!b||!f)return;
      if(b.dataset.indoorStyle){
        style=b.dataset.indoorStyle;refresh();draw();
      }else if(b.dataset.indoorMove){
        const list=SceneData.floors[map()].filter(item=>item.marks&&FieldScenes.available(item,mode()));
        choose(list[(list.indexOf(f)+Number(b.dataset.indoorMove)+list.length)%list.length].id);
      }else if(b.dataset.indoorPlace!=null){
        const [x,y]=f.marks[Number(b.dataset.indoorPlace)];focus({x,y});
      }
    };
  }
  function caption(f){
    if(f.traced)return wantsPlan(f)?'俯视 · 含底图投影':'剖线 · 含底图投影';
    if(wantsPlan(f))return '约 '+Math.round(f.level)+' m · 俯视';
    if(f.model==='surface')return '约 '+Math.round(f.level)+' m · 采样';
    if(f.model)return '约 '+Math.round(f.level)+' m · 剖面';
    return '';
  }
  window.Structures={inMode,paint,labels,paired,render,attach,caption,wantsPlan};
})();
