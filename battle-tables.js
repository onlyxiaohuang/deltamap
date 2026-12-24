(() => {
  'use strict';
  // Public changes to PC deployments take precedence over the older map tool.
  // Keep unconfirmed quantities, timers and locations empty.
  function reconcile(map,mode,group){
    const king=mode==='king',i=group.index;
    let rows=group.rows.map(r=>({...r,source:king?'社区':'地图'}));
    if(mode==='occupy'){
      for(const r of rows){
        const letter=r.location?.match(/^据点([A-Z])$/)?.[1];
        if(!letter||group.objectives.includes(letter))continue;
        const parts=group.objectives.filter(name=>name.startsWith(letter)&&/^.[0-9]+$/.test(name));
        if(parts.length>1){
          r.appliesTo=parts;
          r.location=letter+' 区合计（未细分至 '+parts.join(' / ')+'）';
        }
      }
      return rows;
    }
    const announced=(side,icon,name,condition,values={})=>{
      const kind=values.kind||'deploy';
      const existing=rows.find(r=>r.side===side&&r.icon===icon&&r.kind===kind);
      if(existing)return existing;
      const row={side,icon,name,condition,kind,source:'公告',location:'位置待核',points:[],...values};
      rows.push(row);return row;
    };
    const remove=(...icons)=>{rows=rows.filter(r=>!icons.includes(r.icon))};
    const lsv=()=>announced('attack','q_lqqdxc','LSV 两栖全地形车','攻方低兵力触发',{kind:'spawn'});
    const transport=(side,condition,extra)=>announced(side,'deploy_csv35','CSV-35 运输直升机',condition,extra);
    if(map==='dc'){
      if(i===1){
        remove('deploy_f45azdj','q_fkc','q_orvtjc','deploy_orvtjc','deploy_losvjpc');
        announced('attack','deploy_tjzsj','突击直升机','基地部署',{count:1});
        announced('defense','deploy_aakfc','LAV-AA 防空车','基地部署',{count:1});
        announced('unknown','q_lqqdxc','LSV 两栖全地形车','区域 A 场景刷新',{kind:'spawn'});
      }
      if(i===2){
        rows=rows.filter(r=>r.icon!=='q_zczsj'&&!(r.side==='defense'&&['deploy_xnzsj','deploy_lstjp'].includes(r.icon)));
        if(!king){remove('deploy_tjzsj');transport('attack','替换原突击直升机')}
      }
      if(i===2||i===3)for(const side of ['attack','defense'])
        announced(side,'deploy_f45azdj','F-45A 战斗机','基地部署');
    }
    if(map==='pc'&&!king&&i===4)for(const side of ['attack','defense'])transport(side,'消耗积分部署');
    if(map==='wmsyh'&&i===2){
      rows=rows.filter(r=>!(r.kind==='spawn'&&/突击车/.test(r.name)&&r.side==='attack'));
      transport('attack','攻方低兵力触发',{kind:'spawn'});
    }
    if(map==='wmsyh'&&i===4){
      rows=rows.filter(r=>!(r.side==='defense'&&r.icon==='deploy_orvtjc'));
      announced('defense','deploy_aakfc','LAV-AA 防空车','基地部署',{count:1});
    }
    if(map==='mgjcq'&&(i===2||i===3)){
      for(const r of rows)if(r.icon==='q_lqqdxc'){r.side='attack';r.source=king?'社区＋公告':'地图＋公告'}
      lsv();
    }
    if(map==='hdz'&&[1,2,5].includes(i)){
      for(const r of rows)if(r.icon==='q_lqqdxc'){
        r.name='LSV 两栖全地形车';r.side='attack';r.source=king?'社区＋公告':'地图＋公告';
        if(king)r.note='车型据公告，兵力阈值及冷却为社区参考';
      }
      lsv();
    }
    for(const r of rows){
      if(r.kind==='spawn'&&r.side==='attack'){
        r.sideLabel='进攻方';
        r.points=(r.points||[]).map(p=>({...p,side:r.side}));
      }
      const aircraft=['deploy_f45azdj','deploy_xnzsj','deploy_tjzsj'].includes(r.icon);
      if(aircraft&&r.kind==='deploy'){
        r.cd=100;
        if(!r.source.includes('公告'))r.source+='＋公告';
      }
      const dynamic=(['dc','ljd'].includes(map)&&(aircraft||r.icon==='deploy_csv35'))||
        (map==='pc'&&i===1&&r.icon==='deploy_aakfc');
      if(dynamic&&r.kind==='deploy'){
        r.note='动态部署，落点会变化';r.point=null;r.points=[];r.location='动态位置';
      }
      if(map==='hdz'&&i===1&&r.side==='defense'&&r.icon==='deploy_aakfc'){
        r.note='位置已调整，待核实';r.point=null;r.points=[];r.location='位置待核';
      }
      if(!r.cd&&/损毁后(\d+)\s*秒/.test(r.condition||''))r.cd=Number(r.condition.match(/损毁后(\d+)/)[1]);
    }
    return rows;
  }

  function prepare(id,mode,groups){
    return groups.map((group,i)=>{
      const index=i+1;
      const objectives=mode==='king'?group.objectives.map(o=>o.name.replace(/^据点/,'')):group.objectives;
      const label=mode==='occupy'?'全图':`S${index} · ${objectives.join(' / ')}`;
      const rows=reconcile(id,mode,{...group,index});
      return {index,label,objectives,rows};
    });
  }
  function kingStages(groups,table,category){
    return groups.map((g,i)=>{
      const items=g.objectives.map(({bounds,...p})=>({...p,category:'objective'}));
      for(const p of g.bases)items.push({...p,category:'base',icon:p.side==='attack'?'g_jdbsd_r':'f_jdbsd_g'});
      for(const p of g.props)if(category(p.icon))items.push({...p,category:category(p.icon)});
      const polygons=g.objectives.filter(p=>p.bounds.length>=3).map(p=>({points:p.bounds}));
      const boundaries={map:g.front.length>=3?[{points:g.front}]:[],regions:[],objectives:polygons};
      return {items:placeSpawns(items,table[i].rows),boundaries};
    });
  }
  function placeSpawns(items,rows){
    const result=items.filter(p=>p.category!=='vehicle'||p.icon==='q_mjz');
    for(const r of rows)if(r.kind==='spawn'&&r.point){
      result.push({...r.point,icon:r.icon,category:'vehicle',name:r.name,unit:r.icon,side:r.side,condition:r.condition});
    }
    return result;
  }
  const status=id=>({
    gc:'暂无胜者为王数据',df:'暂无胜者为王数据',wmsyh:'历史配置 · 已下架',
    tjg:'社区草稿 · 待核实',jzt:'社区底稿 · 待核实',mgjcq:'部分点位待核实',
    dsc:'大事件阶段待核实',hdz:'部分位置待核实',yz:'大事件阶段待核实'
  })[id]||'社区参考';
  window.BattleTables={prepare,kingStages,placeSpawns,status};
})();
