// Pure, local analysis of the current drawing. Locations use the same 4096-unit
// world as the editor. Distances are horizontal, never traversal times or ranges.
(() => {
  'use strict';
  const SIZE = 4096;
  const valid = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
  const point = ({x,y}) => ({x,y});
  const list = items => Array.isArray(items) ? items : [];
  const label = value => Array.from(String(value ?? '').trim().replace(/\s+/g,' ')).slice(0,18).join('');
  const midpoint = (a,b) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const anchor = o => o.type === 'rect' ? midpoint(o.points[0],o.points[1]) : o.points[0];
  const endpoint = o => o.points[o.points.length-1];
  const routeName = o => ({arrow:'箭头',line:'直线',pen:'手绘线'})[o.type];
  const metersText = n => (n > 0 && n < 1 ? '不足 1' : String(Math.round(n))) + ' 米';
  function nearest(items,score){
    let found = null, best = Infinity;
    for(const item of items){
      const n = score(item);
      if(n < best){best = n; found = item}
    }
    return found;
  }
  function calloutPoint(o){
    const ps = list(o.points).filter(valid);
    if(!ps.length)return valid(o) ? point(o) : null;
    const sum = ps.reduce((a,p)=>({x:a.x+p.x,y:a.y+p.y}),{x:0,y:0});
    return {x:sum.x/ps.length,y:sum.y/ps.length};
  }
  function contains(area,p){
    const [a,b] = area.points;
    if(area.type==='circle'){
      // Circles are drawn in world coordinates, even on a non-square metric map.
      return Math.hypot(p.x-a.x,p.y-a.y) <= Math.hypot(b.x-a.x,b.y-a.y);
    }
    return (p.x-a.x)*(p.x-b.x)<=0 && (p.y-a.y)*(p.y-b.y)<=0;
  }
  function analyze({mode='attack',side='attack',stage=0,pois,objects,callouts,meters,vehicles}={}){
    const defend = side==='defense', king = mode==='king', occupy = mode==='occupy';
    const combined = !occupy && !(Number(stage)>0);
    const context = occupy ? '占领全图' : combined ? '全部阶段' : `第 ${Number(stage)} 阶段`;
    const mapPoints = list(pois).filter(valid);
    const goals = mapPoints.filter(p=>p.category==='objective');
    const name = p => label(p.name) || '据点';
    const tips = [];
    function suggest(title,evidence,action,location,kind){
      tips.push({title,evidence,action,point:valid(location)?point(location):null,kind});
    }
    const data = list(objects).filter(o=>{
      const points = list(o?.points);
      return points.length && points.every(valid) &&
        (!['arrow','line','measure','rect','circle','pen'].includes(o.type) || points.length>1);
    });
    const isEnemy = o => o.team ? o.team==='enemy' : ['attack','defense'].includes(o.side)&&o.side!==side;
    const enemies = data.filter(isEnemy);
    const allies = data.filter(o=>!isEnemy(o) && o.team!=='neutral');
    const names = list(callouts).filter(c=>c && c.showName!==false && label(c.name))
      .map(c=>({text:label(c.name),p:calloutPoint(c)})).filter(c=>c.p);
    const count = data.length-allies.length-enemies.length;
    const summary = [context,`我方 ${allies.length} 条`,`敌方 ${enemies.length} 条`,
      count && `中立 ${count} 条`, names.length && `${names.length} 个地名`,
      goals.length && `${goals.length} 个据点`].filter(Boolean).join(' · ');
    const goal = goals[0];
    const objective = goal ? name(goal) : '目标位置';
    if(!data.length && !names.length){
      const start = combined && goals.length>1 ? '先选本轮阶段，再' : '';
      suggest(defend?'先标防守位置':'先定一个目标',
        goal ? `画布还没有标注，当前有${goals.slice(0,3).map(name).join('、')}${goals.length>3?'等据点':''}。` : '画布还没有标注。',
        defend ? `${start}圈出要守的区域，用箭头画出增援方向。` :
          `${start}从集合点画一支箭头指向${combined&&goals.length>1?'本阶段的据点':objective}，再标出负责的小队。`,goal);
      return {summary,tips};
    }
    if(!Array.isArray(meters)||![meters[0],meters[1]].every(n=>Number.isFinite(n)&&n>0)){
      suggest('核对地图比例尺','当前地图缺少有效的长宽数据。','先用文字标明集结点和分工，待比例尺可用后再核对距离。',goal);
      return {summary,tips};
    }
    const sx=meters[0]/SIZE,sy=meters[1]/SIZE;
    const distance=(a,b)=>Math.hypot((a.x-b.x)*sx,(a.y-b.y)*sy);
    const nearestGoal=p=>nearest(goals,g=>distance(g,p));
    const relative=p=>{
      const g=nearestGoal(p);
      return g ? `距${name(g)}中心${metersText(distance(p,g))}` : '';
    };
    const units=new Map(list(vehicles).filter(v=>v?.id).map(v=>[v.id,v]));
    const unitName=o=>label(units.get(o.unit)?.name)||'单位';
    const paths=allies.filter(o=>['arrow','line','pen'].includes(o.type));
    const areas=allies.filter(o=>o.type==='circle'||o.type==='rect');
    const people=allies.filter(o=>o.type==='unit'&&o.unit==='person');
    const mobile=allies.filter(o=>o.type==='unit'&&['地面','空中','水上'].includes(units.get(o.unit)?.group));
    const texts=allies.filter(o=>o.type==='text'&&label(o.text));
    const opposing=enemies.filter(o=>['unit','marker','arrow','text'].includes(o.type));
    const evidencePoint=o=>o.type==='arrow'?endpoint(o):anchor(o);
    const enemyName=o=>o.type==='unit'?unitName(o):o.type==='arrow'?'箭头尖':o.type==='text'?'文字标注':'标记';

    // Compare every route segment in metres. The closest point can be halfway
    // along a long line, far from either endpoint.
    let closest=null;
    for(const enemy of opposing){
      const e=evidencePoint(enemy);
      for(const route of paths){
        for(let i=1;i<route.points.length;i++){
          const a=route.points[i-1],b=route.points[i];
          const dx=(b.x-a.x)*sx,dy=(b.y-a.y)*sy;
          const dot=(e.x-a.x)*sx*dx+(e.y-a.y)*sy*dy;
          const t=Math.max(0,Math.min(1,dot/(dx*dx+dy*dy||1)));
          const p={x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)},gap=distance(p,e);
          if(!closest||gap<closest.gap)closest={p,gap,enemy,route};
        }
      }
    }
    if(closest){
      const {p,gap,enemy,route}=closest;
      suggest('核对双方标记的间隔',
        `敌方${enemyName(enemy)}到我方${routeName(route)}最近相隔${metersText(gap)}。`,
        defend?'在最近处标明谁负责观察，再画出增援方向。':'在最近处添一个确认点，标出遇阻后的备选走法。',p);
    }else if(enemies.length){
      const enemy=opposing[0]||enemies[0],p=evidencePoint(enemy);
      suggest('补上我方的应对',`敌方${enemyName(enemy)}${relative(p)||'已画在图上'}。`,
        defend?'标一名负责观察的队员，再从预备位置画出增援箭头。':'标出我方集合点，再用箭头区分主线和备选线。',p);
    }

    // An arrow is directional. For a plain line or pen stroke either end may
    // be the destination. Never infer movement from the order of its samples.
    const route=paths.find(o=>o.type==='arrow')||paths[0];
    let focus=route?endpoint(route):allies.length?anchor(allies[0]):null;
    if(route){
      const directed=route.type==='arrow',a=route.points[0],b=endpoint(route);
      const length=route.points.reduce((sum,p,i,ps)=>i?sum+distance(ps[i-1],p):0,0);
      if(!directed&&goals.length&&distance(a,nearestGoal(a))<distance(b,nearestGoal(b)))focus=a;
      const g=nearestGoal(focus);
      const end=g?`，${directed?'箭头尖':'较近一端'}${relative(focus)}`:'';
      const task=defend?'回防':'集合';
      suggest(directed?'标明到点后的任务':'补上线路方向',
        `我方${routeName(route)}${route.type==='pen'?'沿线约':'长'}${metersText(length)}${end}。`,
        !directed?`用箭头注明${task}方向，避免队友把两端看反。`:
        g&&distance(focus,g)>length/2?`若目标是${name(g)}，补画剩余路段，或注明这里是中转点。`:
        defend?'在箭头末端写明接防小队和交接信号。':'在箭头末端写明谁先到位、谁在后方接应。',focus);
    }
    const targets=new Set();
    if(!combined&&!occupy&&goals.length===1){
      for(const route of paths){
        if(route.type==='arrow'&&distance(endpoint(route),goal)<=45)targets.add(name(goal));
      }
    }
    if(focus&&goals.length>1&&!combined){
      const a=nearestGoal(focus),b=nearest(goals.filter(g=>name(g)!==name(a)),g=>distance(g,a));
      const arrows=paths.filter(o=>o.type==='arrow');
      if(b&&arrows.length&&!occupy){
        // Use disjoint circles of half the nearest inter-objective distance.
        // This estimates which way the plan goes, never actual capture radius.
        const assigned=new Map();
        for(const o of arrows){
          const end=endpoint(o),g=nearestGoal(end);
          const other=nearest(goals.filter(p=>name(p)!==name(g)),p=>distance(p,g));
          if(other&&distance(end,g)*2<=distance(g,other))assigned.set(name(g),(assigned.get(name(g))||0)+1);
        }
        for(const key of assigned.keys())targets.add(key);
        const missing=goals.filter(p=>!assigned.has(name(p)));
        const counts=goals.map(p=>name(p)+' '+(assigned.get(name(p))||0)+' 条').join('、');
        const target=missing[0],task=defend?'回防':'接应';
        const action=target?
          `若${name(target)}也在本轮分工内，补一条${task}箭头，或写清留守小队。`:
          defend?'各点都画了路线。在两点间标出预备队位置，约定第一支援目标。':
          '各点都画了路线。标出同步进点口令，先到的队伍留人守点。';
        suggest(target?'检查未标路线的据点':'核对各点到位时间',
          `按我方箭头终点估算，${counts}。以相邻点间距的一半为参考。`,action,target||midpoint(a,b),'coverage');
      }else if(b){
        const action=occupy?`标出从${name(a)}转到${name(b)}的路线，写明谁留守。`:
          defend?'在两点之间标出机动组，注明先支援哪一边。':
          king?'给各据点分别标出负责小队，约定同时进点的信号。':'给两点分别写上主攻和接应分工，标出换组时机。';
        suggest(occupy?'规划相邻据点转场':'安排同阶段分工',
          `${name(a)}与${name(b)}中心直线相距${metersText(distance(a,b))}。`,action,midpoint(a,b));
      }
    }
    if(areas.length){
      const area=areas[0],p=anchor(area),[a,b]=area.points,inside=goals.filter(g=>contains(area,g));
      const size=area.type==='circle'?`圆心到圈上标点${metersText(distance(a,b))}`:
        `矩形宽${metersText(Math.abs(a.x-b.x)*sx)}、高${metersText(Math.abs(a.y-b.y)*sy)}`;
      const detail=inside.length?`，含${inside.slice(0,3).map(name).join('、')}的中心`:
        goals.length?`，区域中心${relative(p)}`:'';
      suggest('写清圈定范围的用途',`我方${size}${detail}。`,
        defend?'标明这里是留守区还是回防集合区，并写上小队名。':'给区域标注集合、接应或进点任务，补上执行小队。',p);
    }
    if(mobile.length){
      const vehicle=mobile[0],p=anchor(vehicle),person=nearest(people,o=>distance(anchor(o),p));
      const station=nearest(mapPoints.filter(q=>q.category==='supply'),q=>distance(q,p));
      const dist=person?`到最近的我方人员标记${metersText(distance(p,anchor(person)))}`:
        station?`到最近的载具补给站直线${metersText(distance(p,station))}`:relative(p)||'已标出位置';
      suggest('安排载具接应',`我方${unitName(vehicle)}${dist}。`,
        king?'提前确认司机和载具申请，标出接应位置与出发信号。':
        person?'分别给司机和接应小队标明会合位置与出发信号。':'补上负责接应的队员标记，注明会合位置。',p);
    }
    if(texts.length||names.length){
      const o=texts[0],p=o?anchor(o):names[0].p,text=o?label(o.text):names[0].text;
      const relation=route?`距${route.type==='arrow'?'箭头尖':'线路参考端'}${metersText(distance(p,focus))}`:relative(p);
      suggest('让队友能按图报点',`${o?'我方文字':'地名'}「${text}」${relation||'已标出'}。`,
        route?'若这是会合位置，把对应线路连到这里，并写明出发口令。':'从这处标注画出行动方向，再写上负责的小队。',p);
    }
    if(!paths.length&&allies.length&&!texts.length&&!mobile.length&&!areas.length){
      const o=allies[0],p=anchor(o);
      const what=o.type==='unit'?unitName(o):o.type==='measure'?'测距起点':o.type==='gadget'?'道具中心':'标记';
      suggest('把位置连成路线',`我方${what}${relative(p)||'已标出'}，尚无我方路线。`,
        defend?'从预备位置画到接防点，再标出触发回防的信号。':'用箭头标明从集合点到目标的方向，并标出途中会合点。',p);
    }
    if(!tips.length)suggest('标明双方分工','画布上只有未归队的标注。','先指定己方和敌方的标记，再补上行动箭头。',goal);
    return {summary,targets:[...targets],tips:tips.slice(0,5),nearestObjective:route?.type==='arrow'&&goals.length?name(nearestGoal(focus)):null};
  }
  window.Tactics=Object.freeze({analyze});
})();
