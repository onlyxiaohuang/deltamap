(() => {
  const dlg=document.getElementById('workbench');
  const panel=id=>document.getElementById(id);
  const toast=msg=>{
    const el=panel('benchToast');
    clearTimeout(toast.timer);el.textContent=msg;el.hidden=false;
    toast.timer=setTimeout(()=>el.hidden=true,2600);
  };
  const api={toast,range:name=>show('dmRange',name),armory:name=>show('dmArmory',name),updates:()=>show('dmPatches'),
    plans:()=>window.Armory.getPlans(true)};
  function show(id,weapon){
    const root=panel(id);
    if(!dlg.open)dlg.showModal();
    if(id!=='dmRange')pauseRange();
    if(id!=='dmArmory')window.Armory?.flushDraft();
    dlg.querySelectorAll('[data-bench]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.bench===id)));
    dlg.querySelectorAll('.bench-content').forEach(p=>p.hidden=p!==root);
    const wasMounted=!!root.dataset.mounted;
    if(!wasMounted){
      if(id==='dmArmory')Armory.mount(root,api);
      if(id==='dmPatches')PatchWatch.mount(root,api);
      if(id==='dmRange'){
        root.addEventListener('load',()=>root.dataset.ready='true',{once:true});
        root.src='range.html';
      }
      root.dataset.mounted='true';
    }
    if(weapon&&id==='dmRange'){
      const pick=()=>root.contentWindow.postMessage({action:'weapon',name:weapon},'*');
      if(root.dataset.ready)pick();else root.addEventListener('load',pick,{once:true});
    }
    if(weapon&&id==='dmArmory')Armory.openWeapon(weapon);
    if(id==='dmPatches'&&wasMounted)window.dispatchEvent(new Event('dm-plans'));
    panel('benchBody').scrollTop=0;
  }
  document.querySelectorAll('[data-bench]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.bench)));
  panel('returnMap').onclick=()=>dlg.close();
  function pauseRange(){
    const frame=panel('dmRange');
    if(frame.dataset.ready)frame.contentWindow.postMessage({action:'pause'},'*');
  }
  dlg.addEventListener('close',()=>{window.Armory?.flushDraft();panel('benchToast').hidden=true;pauseRange()});
})();
