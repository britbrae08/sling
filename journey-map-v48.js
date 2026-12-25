(() => {
  'use strict';
  const palettes = [
    ['Sunrise Valley','#f6ddba','#9bbb89','#6c976a','#4d7354','#f2d09a'],
    ['Cedar Forest','#d9e8cf','#83b49a','#56896f','#365e50','#e9d1a0'],
    ['Desert Trail','#f7dfb9','#dda77b','#bd855a','#89593d','#f9e1b0'],
    ['Galilee Shore','#cce7ed','#99bfba','#6b9e99','#457f81','#f4dcaa'],
    ['Dusk Mountains','#e4d8ee','#b2a6c5','#8586ad','#5b648b','#f4d5ae'],
    ['Olive Grove','#e7eccf','#a8be85','#77995c','#537449','#f3d7aa'],
    ['Highland Pass','#d8eaf3','#a2b9cc','#7c9db4','#536f89','#f3e0be'],
    ['Golden Hills','#f5e2c4','#c9b68b','#a39665','#786c46','#f5dfb1'],
    ['River Garden','#d8efe3','#8fbca9','#5c9d8c','#397568','#f4dfb1'],
    ['Starlight Ridge','#e4ddf0','#aea6cf','#8588b4','#5c608e','#f5dbb8']
  ];
  // Coordinates are shared by the SVG route and the real accessible buttons.
  const stops = [[112,504],[270,467],[299,398],[135,362],[88,292],[252,253],[302,190],[151,154],[92,88],[252,57]];
  const mapPath = stops.map(([x,y],i)=>i===0?'M'+x+' '+y:'C'+stops[i-1][0]+' '+((stops[i-1][1]+y)/2)+' '+x+' '+((stops[i-1][1]+y)/2)+' '+x+' '+y).join(' ');
  function groupFor(index,length) {
    return Math.min(Math.max(0,Math.ceil(length/10)-1),Math.max(0,Math.floor((Number(index)||0)/10)));
  }
  function progressState(progress,levels,index) {
    const next = levels.findIndex((_,n)=>!progress?.completed?.[n]);
    if (progress?.completed?.[index]) return 'completed';
    return index===next?'next':'locked';
  }
  function normalSnapshot(fallback) {
    try { const backup=JSON.parse(localStorage.getItem('faithWordsSpecialBackupV32')||'null'); return backup?.progress||fallback; }
    catch { return fallback; }
  }
  function scenery(group) {
    const [name,sky,ground,hill,dark,sand]=palettes[group%palettes.length];
    const mountain=[2,4,6,9].includes(group%palettes.length);
    const water=[3,8].includes(group%palettes.length);
    let svg='<svg class="journey-map-art" viewBox="0 0 400 560" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><linearGradient id="journey-sky" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset="1" stop-color="'+ground+'"/></linearGradient><linearGradient id="journey-land" x2=".25" y2="1"><stop stop-color="'+ground+'"/><stop offset="1" stop-color="'+hill+'"/></linearGradient></defs>';
    svg+='<rect width="400" height="560" fill="url(#journey-sky)"/><circle cx="324" cy="38" r="28" fill="#fff5ce" opacity=".9"/><path d="M0 108L45 33 91 91 153 20 218 105 288 50 355 90 400 44V230H0Z" fill="'+hill+'" opacity=".55"/>';
    if(mountain)svg+='<path d="M45 33L91 91 59 72 45 82 28 65Z M153 20L218 105 170 74 153 85 127 65Z" fill="#f8f1e7" opacity=".85"/>';
    svg+='<path d="M0 145Q120 89 202 116T400 115V560H0Z" fill="url(#journey-land)"/>';
    svg+='<path d="M0 330Q90 271 0 188V560H400V479Q326 512 400 390V560H0Z" fill="'+dark+'" opacity=".18"/>';
    if(water)svg+='<path d="M0 170Q56 207 32 267T0 340Z M400 300Q355 359 374 420T400 480Z" fill="#7dbdc9"/><path d="M8 210h19M8 245h14M378 395h15M380 426h12" stroke="#e7faf7" stroke-width="2" stroke-linecap="round"/>';
    for(let j=0;j<12;j++){
      const x=j%2?365-(j%3)*14:21+(j%3)*12;
      const y=117+j*35, scale=.55+y/1050;
      svg+='<g transform="translate('+x+' '+y+') scale('+scale+')"><ellipse cy="10" rx="16" ry="6" fill="'+dark+'" opacity=".22"/>';
      if(group%palettes.length===2)svg+='<path d="M-13 8L-7-8 5-12 15 6 8 12H-8Z" fill="'+dark+'"/><path d="M-7-8L5-12 4 5-13 8Z" fill="'+sand+'"/>';
      else svg+='<path d="M-3 0H3V12H-3Z" fill="#7d624d"/><path d="M0-37L-15-11H-8L-20 5H20L8-11H15Z" fill="'+dark+'"/><path d="M0-37V5H20L8-11H15Z" fill="'+hill+'"/></g>';
      if(group%palettes.length===2)svg+='</g>';
    }
    svg+='<path d="'+mapPath+'" fill="none" stroke="'+dark+'" opacity=".3" stroke-width="30" stroke-linecap="round" transform="translate(0 5)"/><path d="'+mapPath+'" fill="none" stroke="'+sand+'" stroke-width="23" stroke-linecap="round"/><path d="'+mapPath+'" fill="none" stroke="#fff5dc" stroke-width="2" stroke-dasharray="4 8" opacity=".8" stroke-linecap="round"/>';
    svg+='<g transform="translate(252 18)"><path d="M0 0V28" stroke="#6f5941" stroke-width="3"/><path d="M2 1H27L20 8 27 15H2Z" fill="#d3a653"/></g></svg>';
    return {name,svg};
  }
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  let snapshot=null, group=0, observer=null;
  function draw() {
    if(!snapshot)return;
    const {host,levels,progress,index}=snapshot;
    const normal=normalSnapshot(progress);
    const current=Number(normal?.lastLevel??index)||0;
    const count=Math.ceil(levels.length/10);
    group=Math.min(count-1,Math.max(0,group));
    const first=group*10,end=Math.min(first+10,levels.length);
    const completed=levels.slice(first,end).filter((_,n)=>normal?.completed?.[first+n]).length;
    const {name,svg}=scenery(group);
    host.replaceChildren();
    host.classList.add('journey-map-picker');
    const nav=el('div','journey-map-nav');
    const prev=el('button','journey-map-arrow','‹');prev.type='button';prev.disabled=group===0;prev.setAttribute('aria-label','Previous journey section');
    const next=el('button','journey-map-arrow','›');next.type='button';next.disabled=group===count-1;next.setAttribute('aria-label','Next journey section');
    const select=el('select','journey-map-select');select.setAttribute('aria-label','Choose journey section');
    for(let n=0;n<count;n++){const option=el('option','', 'Levels '+(n*10+1)+'–'+Math.min((n+1)*10,levels.length));option.value=String(n);select.append(option);}
    select.value=String(group);
    prev.addEventListener('click',()=>{group--;draw();host.querySelector('.journey-map-arrow:not(:disabled)')?.focus({preventScroll:true});});
    next.addEventListener('click',()=>{group++;draw();});
    select.addEventListener('change',()=>{group=Number(select.value);draw();host.querySelector('.journey-map-select')?.focus({preventScroll:true});});
    nav.append(prev,select,next);
    const heading=el('div','journey-map-heading');
    const title=el('h3','',name);
    const detail=el('span','journey-map-count',completed+' / '+(end-first)+' completed');
    heading.append(title,detail);
    const map=el('div','journey-map');map.setAttribute('role','group');map.setAttribute('aria-label',name+' journey, levels '+(first+1)+' to '+end);map.innerHTML=svg;
    for(let n=first;n<end;n++){
      const state=progressState(normal,levels,n);
      const active=n===current;
      const hard=!!window.FaithWordsConfig?.isHardLevel?.(n+1);
      const button=el('button','journey-stop '+state+(active?' current':'')+(hard?' hard':''));
      button.type='button';button.disabled=state==='locked';
      button.dataset.level=String(n+1);
      button.style.left=(stops[n-first][0]/4)+'%';
      button.style.top=(stops[n-first][1]/5.6)+'%';
      button.setAttribute('aria-label','Level '+(n+1)+', '+(levels[n].theme||'')+', '+state+(active?', current level':'')+(hard?', hard':''));
      if(active)button.setAttribute('aria-current','step');
      const number=el('strong','journey-stop-number',String(n+1));
      const marker=el('span','journey-stop-marker',state==='completed'?'✓':state==='next'?'▶':'🔒');marker.setAttribute('aria-hidden','true');
      button.append(number,marker);
      if(hard){const tag=el('span','journey-stop-hard','HARD');tag.setAttribute('aria-hidden','true');button.append(tag);}
      if(state!=='locked')button.addEventListener('click',()=>{
        const latest=normalSnapshot(window.FaithWordsGame?.exportProgress?.()||normal);
        if(progressState(latest,levels,n)==='locked')return;
        if(['daily','mini','challenge'].includes(window.FaithWordsSessionMode)) window.FaithWordsReturnToJourney?.();
        if(['daily','mini','challenge'].includes(window.FaithWordsSessionMode))return;
        window.FaithWordsGame?.openLevel(n);
        document.getElementById('levelPickerButton')?.setAttribute('aria-expanded','false');
      });
      map.append(button);
    }
    const legend=el('div','journey-map-legend');
    for(const [cls,label] of [['completed','Completed'],['next','Next'],['locked','Locked']]){const item=el('span','journey-legend-item');item.append(el('i','journey-dot '+cls),el('span','',label));legend.append(item);}
    const hint=el('p','journey-map-hint','Choose an unlocked stop to play.');
    host.append(nav,heading,map,legend,hint);
    host.scrollTop=0;
  }
  function render(data) {
    const oldIndex=snapshot?.index;
    snapshot=data;
    if(oldIndex!==data.index || !data.host.classList.contains('journey-map-picker')) group=groupFor(normalSnapshot(data.progress)?.lastLevel??data.index,data.levels.length);
    draw();
    if(!observer){
      const drawer=document.getElementById('levelDrawer');
      if(drawer){observer=new MutationObserver(()=>{if(drawer.classList.contains('open')&&snapshot){group=groupFor(normalSnapshot(snapshot.progress)?.lastLevel??snapshot.index,snapshot.levels.length);draw();}});
      observer.observe(drawer,{attributes:true,attributeFilter:['class']});}
    }
  }
  window.FaithWordsJourneyMap={render,groupFor,progressState};
})();
