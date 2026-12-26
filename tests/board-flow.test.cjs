const {test}=require('node:test');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ids=new Map(),db=new Map();
let tick=0;
const noop=()=>{}, ctx=new Proxy({measureText:s=>({width:s.length*9}),getTransform:()=>({a:1}),createLinearGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]||noop});
class Elem{
 constructor(){Object.assign(this,{clientWidth:1140,clientHeight:880,offsetWidth:280,offsetHeight:42,value:'',hidden:false,disabled:false,style:{setProperty:noop,removeProperty:noop},dataset:{},children:[],classList:{contains:()=>false,add:noop,remove:noop,toggle:noop}})}
 set innerHTML(html){this.children=[];this.html=html}
 get innerHTML(){return this.html||''}
 get options(){return this.children}
 get selectedOptions(){return this.children.filter(i=>i.value===this.value)}
 appendChild(x){this.children.push(x)}
 add(x){this.children.push(x)}
 append(...x){this.children.push(...x)}
 prepend(...x){this.children.unshift(...x)}
 replaceChildren(...x){this.children=x;this.value=x[0]?.value||''}
 querySelector(s){return get(s)}
 querySelectorAll(){return []}
 addEventListener(){}
 setAttribute(){}
 removeAttribute(){}
 getAttribute(){return null}
 getContext(){return ctx}
 getBoundingClientRect(){return {top:0,left:0,width:1140,height:880,bottom:880,right:1140}}
 showModal(){this.open=true}
 close(){this.open=false}
 focus(){}
 blur(){}
 remove(){}
 matches(){return false}
 contains(){return false}
 click(){this.onclick?.({target:this})}
}
function get(s){if(!ids.has(s))ids.set(s,new Elem());return ids.get(s)}
const w={document:{body:get('body'),head:get('head'),activeElement:null,documentElement:get('root'),querySelector:get,querySelectorAll:()=>[],getElementById:s=>get('#'+s),createElement:()=>new Elem(),createDocumentFragment:()=>new Elem(),addEventListener:noop},console,Option:class{constructor(text,value){this.text=text;this.value=value}},navigator:{},devicePixelRatio:1,requestAnimationFrame:()=>++tick,cancelAnimationFrame:noop,innerWidth:1440,innerHeight:880,setTimeout:()=>++tick,clearTimeout:noop,clearInterval:noop,addEventListener:noop,dispatchEvent:noop,CustomEvent:class{},getComputedStyle:()=>({}),ResizeObserver:class{observe(){}},MutationObserver:class{observe(){}},Path2D:class{},Image:class{},matchMedia:()=>({matches:false,addEventListener:noop}),localStorage:{getItem:k=>db.get(k)||null,setItem:(k,x)=>db.set(k,x),removeItem:k=>db.delete(k)}};
w.window=w;vm.createContext(w);
const load=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');
for(const f of ['assets/data/king-maps','assets/data/attack-reference','vehicle-data','battle-tables','tactics','battle-panel','assets/data/scenes','assets/data/structures','assets/data/atlas-extension','assets/structures','field-scenes','squads','assets/prep']){
 vm.runInContext(load(f+'.js'),w,{filename:f});
}
function start(){
 const src=load('app.js').replace('}init();','}init();window.testBoard={switchMode,setStage,add,restore,selectScene,objects,sceneCards,importFile,save,scopeDescription,currentPlan,undoData:()=>JSON.parse(history[hIndex]),project:()=>project};');
 vm.runInContext(src,w,{filename:'app.js'});return w.testBoard;
}
get('#showCommon').checked=true;get('#planSide').value='attack';
test('Board workflow across plans, stages, imports, undo and reload',async()=>{
 let board=start();
 const choose=p=>{get('#playbook').value=p;get('#playbook').onchange()};
 board.switchMode('king');board.setStage(2);
 const arrow=()=>board.add({type:'arrow',color:'#d5f249',points:[{x:1100,y:1100},{x:1702,y:2004}]});
 arrow();assert.equal(board.objects().length,1);
 choose('attack');assert.equal(board.objects().length,0);
 arrow();assert.equal(board.objects().length,1);
 get('#prepOpen').click();assert(get('#prepSheet').open);
 assert(get('#prepIssues').children.some(x=>x.textContent.includes('箭头')));
 const names=get('#prepNames');names.value='A队 一 二 三\n教练 老王'; names.oninput();
 assert(get('#prepTeam').options.some(opt=>opt.value==='A'));
 get('#prepSave').click();assert.equal(board.project().lineup.text,names.value);
 get('#prepDuplicate').click();assert.equal(board.currentPlan(),'attackAlt');assert.equal(board.objects().length,1);
 arrow();assert.equal(board.objects().length,2);assert.equal(board.undoData().length,2);board.restore(0);assert.equal(board.objects().length,1);
 choose('defense');assert.equal(board.objects().length,0);assert.equal(get('#planSide').value,'defense');
 arrow();board.setStage(1);assert.equal(board.objects().length,0);board.setStage(2);assert.equal(board.objects().length,1);
 board.selectScene({floor:'pc-b2',event:''});arrow();assert.equal(board.objects().length,2);
 choose('attack');assert.equal(board.objects().length,1);
 choose('defense');board.save(true);
 board=start();assert.equal(board.currentPlan(),'defense');assert.equal(board.objects().length,2);
 const str=JSON.stringify(board.project());
 choose('');assert.equal(board.objects().length,1);
 await board.importFile({text:async()=>str});assert.equal(board.currentPlan(),'defense');assert.equal(board.objects().length,2);
 if(w.DeltaMapAPI){
  const api=w.DeltaMapAPI;
  api.applyOperation({type:'meta.set',payload:{playbooks:{'pc:king':'attackAlt'}}});
  assert.equal(board.currentPlan(),'attackAlt');assert.equal(board.objects().length,1);
  assert.equal(api.getState().lineup.text,names.value);
  api.replaceState(JSON.parse(str));assert.equal(board.currentPlan(),'defense');
  api.setReadOnly(true);get('#prepOpen').click();assert(names.readOnly);assert(get('#prepDuplicate').disabled);get('#prepClose').click();
  choose('attack');assert.equal(board.currentPlan(),'defense');
 }
 console.log('board smoke passed',w.DeltaMapAPI?'Pro':'Public');
});
