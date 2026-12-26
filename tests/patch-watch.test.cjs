'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sandbox = vm.createContext({window:{},URL});
for(const file of ['assets/data/armory-data.js','assets/data/patches.js','patch-watch.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),sandbox,{filename:file});
}
const {PatchWatch:tracker,PatchNotes:notes} = sandbox.window;

test('scope boundaries keep unrelated balance notes out of the PC list',()=>{
  const raw = [
    '● unscoped','○ M4A1 调整',
    '【全模式】','● SVCH 射手步枪：','○ SVCH扩容弹匣：容量 20 → 25',
    '【烽火地带】','● PSG-1','○ 精确扳机调整',
    '〖全面战场〗','● M14 射手步枪','○ 27 米伤害倍率调整',
    '黑潮爆破：','● MK4 冲锋枪：','○ 枪管伤害调整',
    '【天际港-攻防】','● 触发事件后 C3 据守时间调整为 5 分钟',
    '【胜者为王】','● 堑壕战上架频率提升',
    '【未知分区】','● 不适用的调整'
  ].join('\r\n');
  const data=tracker.parseAnnouncement(raw);
  assert.equal(data.length,4);
  assert.deepEqual(Array.from(data,r=>r.mode),['all','mp','attack','king']);
  assert.equal(data[0].weapon,'SVCH');
  assert.equal(data[0].part,'SVCH扩容弹匣');
  assert.equal(data[1].weapon,'M14');
  assert.equal(data[2].title,'天际港');
});

test('saved plans match the declared weapon and part, without prefix collisions',()=>{
  const changes=tracker.parseAnnouncement('【全面战场】\n● M700 狙击步枪：\n○ 改动\n● M14 射手步枪：\n○ 改动');
  assert.equal(changes[0].weapon,'M700');
  assert.equal(tracker.affected(changes[0],[{weapon:'M7'}]).length,0);
  assert.equal(tracker.affected(changes[1],[{weapon:'M-14 射手步枪'},{weapon:'Mini-14'}]).length,1);
  const mag=notes.find(r=>r.weapon==='SVCH');
  const plans=[{weapon:'SVCH',parts:[]},{weapon:'M14',parts:['扩容弹匣']},{weapon:'SVCH',parts:['SVCH扩容弹匣']}];
  assert.deepEqual(tracker.affected(mag,plans),plans.slice(2));
  assert.equal(tracker.affected(notes.find(r=>r.type==='地图'),plans).length,0);
});

test('backup retains reviewed rows, rejects invalid dates and untrusted links',()=>{
  const entries=tracker.merge([],notes);
  const done=tracker.key(entries[0]);
  const prior={entries,done:new Set()};
  const restored=tracker.restore({format:'deltamap-patches-v1',entries,done:[done,'unknown']},prior);
  assert.equal(restored.entries.length,notes.length);
  assert.equal(restored.done.size,1);assert(restored.done.has(done));
  assert.equal(tracker.safeSource('https://df.qq.com.bad.example/'),'');
  assert.equal(tracker.safeSource('javascript:alert(1)'),'');
  assert.ok(entries.every(r=>r.source));
  assert.throws(()=>tracker.merge(entries,[{...entries[0],date:'2026-02-31'}]));
  assert.throws(()=>tracker.merge(entries,[{...entries[0],mode:'operations'}]));
  assert.throws(()=>tracker.readRSS('<!DOCTYPE x><rss/>'));
});

test('Match notices preserve mode, distinguish observer seats and keep deployment checks manual',()=>{
  const king=notes.filter(r=>r.mode==='king');
  assert(king.some(r=>r.title.includes('地图禁用')));
  assert(king.some(r=>r.title.includes('训练人数')&&r.detail.includes('游戏内观战位')));
  const aa=notes.filter(r=>r.title.includes('A 区守方 LAV-AA'));
  assert.deepEqual(Array.from(aa,r=>r.mode).sort(),['attack','king']);
  assert(king.some(r=>r.title.includes('部署申请')&&r.action.includes('损毁')));
  assert(aa.every(r=>r.source.startsWith('https://apps.apple.com/')));
});
