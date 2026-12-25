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
  }
  const cache=new WeakMap();
  function section(f){
    if(!cache.has(f)){
      const paths={};
      for(const k of ['surface','lines','zone'])if(f[k])paths[k]=new Path2D(f[k]);
      cache.set(f,paths);
    }
    return cache.get(f);
  }
  function paint(ctx,f,view,opacity){
    if(!f?.model||opacity<=0)return;
    const {surface,lines,zone}=section(f),s=view.scale;
    const {x,y,w,h}=f;
    ctx.save();
    ctx.translate(view.x,view.y);ctx.scale(s,s);
    ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.globalAlpha=opacity;
    ctx.fillStyle='#061417db';ctx.fillRect(x,y,w,h);
    ctx.lineWidth=1.15/s;ctx.lineCap='round';ctx.lineJoin='round';
    if(surface){
      ctx.fillStyle='#286e6d';ctx.fill(surface,'evenodd');
      ctx.strokeStyle='#72e1d6c7';ctx.stroke(surface);
    }
    if(lines){ctx.strokeStyle='#ffcf79dc';ctx.stroke(lines)}
    if(zone){
      ctx.setLineDash([5/s,4/s]);ctx.strokeStyle='#f6f4bf';ctx.stroke(zone);ctx.setLineDash([]);
    }
    if(f.guides){
      ctx.strokeStyle='#ffcd77';ctx.lineWidth=2/s;
      for(const [x1,y1,x2,y2] of f.guides){
        ctx.save();ctx.translate(x1,y1);ctx.rotate(Math.atan2(y2-y1,x2-x1));
        const len=Math.hypot(x2-x1,y2-y1);
        ctx.setLineDash([7/s,5/s]);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len,0);ctx.stroke();
        ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(len-10/s,-6/s);ctx.lineTo(len,0);ctx.lineTo(len-10/s,6/s);ctx.stroke();
        ctx.restore();
      }
    }
    if(f.elevations){
      ctx.lineWidth=1.4/s;ctx.strokeStyle='#afd9ff';ctx.fillStyle='#103770';
      for(const [px,py] of f.elevations){
        ctx.beginPath();ctx.arc(px,py,3/s,0,2*Math.PI);ctx.fill();ctx.stroke();
      }
    }
    ctx.lineWidth=2/s;ctx.strokeStyle='#79d5c5b0';ctx.strokeRect(x,y,w,h);
    ctx.restore();
  }
  function labels(ctx,f,project,opacity,avoid){
    if(!f?.marks||!opacity||!document.getElementById('indoorNames').checked)return;
    const scale=ctx.getTransform().a,W=ctx.canvas.width/scale,H=ctx.canvas.height/scale;
    const points=f.marks.map(([x,y,name,type])=>({...project({x,y}),name,type}));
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
    if(f?.pair)return floors[id]?.find(v=>v.pair===f.pair&&v.only===event);
    if(!f||f.model)return floors[id]?.find(v=>v.pair&&v.only===event);
  }
  function render(id,f,canEdit,mode){
    const root=document.getElementById('indoorPanel');
    root.hidden=!f?.marks;
    if(root.hidden)return;
    const all=SceneData.floors[id].filter(i=>i.marks&&(!i.kingOnly||mode==='king'));
    for(const button of root.querySelectorAll('[data-indoor-move]'))button.disabled=!canEdit||all.length<2;
    if(root.dataset.floor===f.id)return;
    root.dataset.floor=f.id;
    root.scrollTop=0;
    root.querySelector('strong').textContent=f.label;
    const legend=root.querySelector('.indoor-legend');
    legend.hidden=!f.model;
    legend.querySelector('.indoor-gold').hidden=!f.lines;
    legend.querySelector('.indoor-blue').hidden=!f.elevations;
    root.querySelector('.indoor-note').textContent=f.note;
    const list=root.querySelector('.indoor-locations');
    list.replaceChildren(...f.marks.map(([x,y,name,type],idx)=>{
      const b=document.createElement('button');
      b.type='button';b.textContent=name;b.dataset.indoorPlace=idx;b.title='定位到'+name;
      if(type)b.className='indoor-'+type;
      return b;
    }));
  }
  function attach({get,map,mode,choose,focus,draw}){
    document.getElementById('indoorNames').onchange=()=>draw();
    document.getElementById('indoorPanel').onclick=e=>{
      const b=e.target.closest('button'),f=get();
      if(!b||!f)return;
      if(b.dataset.indoorMove){
        const list=SceneData.floors[map()].filter(item=>item.marks&&(!item.kingOnly||mode()==='king'));
        choose(list[(list.indexOf(f)+Number(b.dataset.indoorMove)+list.length)%list.length].id);
      }else if(b.dataset.indoorPlace!=null){
        const [x,y]=f.marks[Number(b.dataset.indoorPlace)];focus({x,y});
      }
    };
  }
  function caption(f){
    if(f.model==='surface')return '约 '+Math.round(f.level)+' m · 采样';
    if(f.model)return '约 '+Math.round(f.level)+' m · 剖面';
    return '';
  }
  window.Structures={paint,labels,paired,render,attach,caption};
})();
