(() => {
  'use strict';

  // Tencent stores wheel deployments separately from vehicles placed in the world.
  // A base or objective coordinate locates the deployment menu, not a spawn position.
  const vehicleIcon = /^q_(cfz|lstjp|orvtjc|sxzjc|tjzsj|zczsj|fkc|qxtk|lqqdxc)$/;
  const sideNames = {attack:'进攻方', defense:'防守方', both:'双方', objective:'据点', unknown:'阵营未标明'};
  const clean = value => String(value ?? '').trim().replace(/^[-—]$/, '');
  const number = value => clean(value) && Number.isFinite(Number(value)) ? Number(value) : null;
  const records = value => Array.isArray(value) ? value.flat(Infinity).filter(row => row && typeof row === 'object') : [];
  const pc = row => !/手游/.test(row.平台 || row.端游手游) || /PC|端游/i.test(row.平台 || row.端游手游);
  const normalize = name => clean(name).toLowerCase();

  function sideOf(name) {
    if (/双方/.test(name)) return 'both';
    if (/进攻方|GTI/i.test(name)) return 'attack';
    if (/防守方|哈夫克|HAAVK/i.test(name)) return 'defense';
    if (/^据点[A-Z]\d*$/i.test(name)) return 'objective';
    return 'unknown';
  }

  function vehicleKey(row) {
    // Some official rows use a main battle tank image for a light tank, or no image.
    if (/轻型坦克/.test(row.name)) return 'deploy_qxtk';
    if (/两栖全地形车/.test(row.name)) return 'q_lqqdxc';
    if (row.icon === 'deploy_f45azztk') return 'deploy_f45azdj';
    return row.icon;
  }

  function activation(value) {
    return clean(value)
      .replace(/端游(\d+票)\/手游\d+票/, '$1')
      .replace(/(\d+票)端游\/\d+票手游/, '$1')
      .replace(/攻方少于X票触发/, '攻方票数触发（阈值未标明）')
      .replace(/(\d+)s刷新/, '$1 秒刷新')
      .replace(/,/, '，').replace(/\s+触发/g, '触发');
  }

  function coordinates(row, info, project) {
    if (number(row.x) === null || number(row.y) === null) return null;
    const point = project(row, info);
    if (!point || ![point.x,point.y].every(n => Number.isFinite(n) && n >= 0 && n <= 4096)) return null;
    return {x:point.x, y:point.y};
  }

  function deployment(row, anchors, info, project) {
    const faction = clean(row.阵营), remark = clean(row.备注);
    const objective = /^据点[A-Z]\d*$/i.test(faction);
    let side = sideOf(faction);
    if (objective && /占领/.test(remark) && /GTI|HAAVK|哈夫克/i.test(remark)) side = sideOf(remark);
    const location = objective ? faction : remark || faction.match(/^据点(.+集结)$/)?.[1] || '具体位置未标明';
    const names = [faction, remark].filter(Boolean).map(normalize);
    const matches = anchors.filter(p => {
      if (objective) return normalize(p.name) === normalize(faction);
      if (!/jdbsd/.test(p.icon)) return false;
      if (['attack','defense'].includes(side) && sideOf(p.name) !== side) return false;
      return [p.自定义区域, p.备注].some(field => names.includes(normalize(field)));
    });
    const points = [];
    for (const p of matches) {
      const pt = coordinates(p,info,project);
      if (pt && !points.some(q => q.x === pt.x && q.y === pt.y)) {
        points.push({...pt, side:objective ? side : sideOf(p.name)});
      }
    }
    if (side === 'unknown' && points.length === 1) side = points[0].side;
    const trigger = objective && /占领/.test(remark) ? remark : activation(row.投放机制);
    const baseConditions = [...new Set(matches.map(p => activation(p.激活条件)).filter(Boolean))];
    const baseCondition = baseConditions.length === 1 ? '部署点激活条件为' + baseConditions[0] : '';
    return {
      kind:'deploy', side, sideLabel:sideNames[side], location, name:clean(row.name), icon:vehicleKey(row),
      count:number(row.num), cd:number(row.CD), condition:trigger, method:clean(row.投放方式),
      note:[objective && remark.includes('&') ? remark : '', baseCondition].filter(Boolean).join(' · '),
      point:points.length === 1 ? points[0] : null, points
    };
  }

  function spawn(row, info, project, index) {
    const point = coordinates(row, info, project);
    // A trigger referring to the attacker's ticket count does not identify ownership.
    const side = sideOf(clean(row.阵营));
    return {
      kind:'spawn', side, sideLabel:sideNames[side], location:'场景点 ' + index, sourceRegion:clean(row.region),
      name:clean(row.name), icon:vehicleKey(row), count:number(row.num), cd:number(row.CD),
      condition:activation(row.激活条件), method:'在场景中刷新', note:clean(row.备注),
      point, points:point ? [{...point,side}] : []
    };
  }

  function parse(source, info, mode, gameToWorld) {
    if (!info || !Array.isArray(source?.mapArticle) || !['attack','occupy'].includes(mode)) return [];
    const attack = mode === 'attack';
    const stages = attack && source.mapArticle.some(Array.isArray) ? source.mapArticle : [source.mapArticle];
    return stages.map((stage, i) => {
      const items = records(stage).filter(pc);
      const anchors = items.filter(p => /jdbsd|^q_jd_/.test(p.icon));
      const objectives = [...new Set(anchors.filter(p => /^q_jd_/.test(p.icon)).map(p => p.name.replace(/^据点/, '')))];
      // The official UI indexes the nested array by stage. Sector can still say S1 in a later stage.
      const entries = records(attack ? source.deploy?.[i] : source.deploy).filter(pc);
      const unique = new Map();
      for (const entry of entries) {
        const key = JSON.stringify(entry);
        const existing = unique.get(key);
        if (existing) {
          existing.note = '官方清单有重复记录，数量未叠加';
          continue;
        }
        unique.set(key, deployment(entry,anchors,info,gameToWorld));
      }
      const rows = [...unique.values()];
      // Stage-local IDs follow the source order; they are not official objective names.
      items.filter(item => vehicleIcon.test(item.icon)).forEach((item, j) => {
        rows.push(spawn(item,info,gameToWorld,j + 1));
      });
      const label = attack ? ['S' + (i + 1), objectives.join(' / ')].filter(Boolean).join(' · ') : '全图';
      return {index:i + 1, label, objectives, rows};
    });
  }

  window.VehicleData = {parse};
})();
