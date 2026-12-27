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
    ['Starlight Ridge','#e4ddf0','#aea6cf','#8588b4','#5c608e','#f5dbb8'],
    ['Terrace Gardens','#e9ecd5','#b2c295','#82966f','#536e50','#f5e4b3'],
    ['Eden Passage','#d5e9cf','#9fbc99','#6f9e78','#49775b','#f6dfa5'],
    ['Copper Canyon','#f3d6bb','#d7a17b','#ba7653','#89523f','#ffe0b4'],
    ['Quiet Harbour','#d0e8ef','#91bfb9','#629b9d','#467982','#f2d8ad'],
    ['Snowcap Heights','#dce9f4','#aebccf','#819bb3','#536e89','#f1e6d0'],
    ['Wildflower Meadow','#f1dfd8','#bdc68d','#93a46a','#617c4c','#f8dfb3'],
    ['Clifftop Path','#e6d9cf','#c1ac9b','#9a8f86','#706d71','#f5dbb9'],
    ['Orchard of Peace','#e7eccd','#b5c18a','#829b65','#4c7151','#f2d6a3'],
    ['Waterfall Valley','#d6eceb','#97c5b5','#689e91','#467e75','#f3dfb5'],
    ['Promised Horizon','#f3e2ca','#b6bfa4','#899e93','#576e70','#f9dfab'],
    ["Living Waters","#d6edf1","#94c4be","#639e9c","#367377","#f8dfae"],
    ["Sunlit Highlands","#f9e4b8","#b7ca94","#8cac73","#597c54","#f5d6a0"],
    ["Vineyard Hills","#ebdddb","#c2bc91","#969f6c","#64784c","#f8dfb9"],
    ["Brook of Peace","#d9e8f3","#9bc6c1","#6aa49c","#407d7c","#f5dfbc"],
    ["Lantern Valley","#f3dfc9","#bfc79d","#8da27d","#596e60","#f8d9a5"],
    ["Pilgrim's Passage","#efe0cd","#c2ae96","#9b896e","#706351","#f9e2bd"],
    ["Green Pastures","#e5ecd0","#b6ca91","#80a96f","#487a53","#f7e3a8"],
    ["Cedar Heights","#dbe5ef","#a1b9c4","#73989c","#466f7b","#f4e2c5"],
    ["Crown Mountains","#e6deef","#b8b1c7","#8e91af","#59698c","#f8dbaf"],
    ["Garden of Promise","#f6e4d5","#b4c69c","#80a282","#4d7b61","#f7dcae"]
  ];
  // Every section has its own ten-stop route. Coordinates drive both the trail and buttons.
  const routes = [["Valley bend",[[80,502],[195,506],[306,466],[302,365],[179,340],[83,277],[93,178],[213,174],[312,113],[240,55]]],["Forest switchbacks",[[290,500],[105,484],[105,390],[295,368],[288,276],[105,253],[107,161],[291,146],[291,58],[180,60]]],["Desert zigzag",[[80,506],[190,474],[302,425],[212,379],[101,333],[195,282],[306,230],[218,178],[106,122],[202,58]]],["Shoreline sweep",[[85,502],[187,472],[285,413],[315,322],[260,237],[155,206],[82,144],[176,119],[283,117],[320,43]]],["Mountain hairpins",[[105,506],[224,477],[309,401],[209,350],[98,390],[83,285],[189,258],[302,202],[240,113],[117,65]]],["Grove horseshoe",[[75,507],[190,503],[303,485],[320,385],[310,280],[280,181],[196,116],[89,99],[97,208],[200,216]]],["Highland staircase",[[305,507],[212,455],[112,470],[74,368],[180,330],[291,285],[310,183],[192,203],[95,137],[176,54]]],["Rolling hills",[[92,506],[90,402],[200,428],[307,393],[302,289],[197,270],[85,231],[97,126],[209,101],[311,60]]],["River meander",[[200,508],[99,464],[82,367],[190,337],[305,379],[316,275],[202,236],[87,192],[160,105],[282,55]]],["Ridge ascent",[[295,505],[299,403],[192,374],[89,414],[78,307],[177,258],[285,221],[308,121],[195,142],[88,56]]],["Terraced steps",[[82,508],[82,401],[83,293],[194,306],[307,319],[312,218],[210,189],[103,171],[112,69],[233,62]]],["Garden spiral",[[300,508],[186,506],[78,470],[78,370],[190,371],[301,360],[299,255],[195,214],[100,151],[237,60]]],["Canyon bend",[[202,507],[309,458],[305,355],[200,309],[90,353],[82,252],[190,206],[302,154],[221,65],[105,60]]],["Harbour curve",[[75,505],[187,458],[300,500],[315,392],[215,352],[107,386],[83,285],[180,213],[295,151],[305,55]]],["Summit traverse",[[306,508],[196,480],[85,512],[80,401],[170,341],[291,359],[312,257],[207,207],[101,163],[115,57]]],["Meadow trail",[[92,508],[214,506],[315,452],[309,351],[198,366],[91,313],[82,208],[193,174],[304,125],[190,54]]],["Cliffside climb",[[309,507],[309,397],[309,287],[201,247],[91,279],[80,177],[185,129],[296,163],[299,61],[170,43]]],["Orchard switchback",[[77,507],[197,492],[317,505],[309,395],[199,349],[90,400],[91,290],[104,183],[211,129],[306,57]]],["Waterfall steps",[[190,507],[87,441],[87,336],[197,300],[313,325],[308,221],[202,180],[89,163],[103,59],[220,57]]],["Final pilgrimage",[[310,508],[205,467],[96,505],[78,396],[187,350],[303,385],[300,275],[194,215],[84,158],[205,57]]],["River crossing",[[198,510],[85,466],[85,360],[199,415],[315,464],[315,349],[207,298],[87,254],[201,159],[311,60]]],["Sunlit ridge",[[82,510],[198,470],[310,510],[316,400],[310,289],[195,244],[86,285],[82,182],[193,116],[308,65]]],["Vineyard terraces",[[306,510],[193,506],[80,510],[85,405],[200,405],[310,394],[315,284],[203,255],[93,172],[193,60]]],["Brookside bends",[[82,510],[83,400],[198,440],[309,399],[315,290],[200,337],[84,291],[82,181],[197,150],[310,55]]],["Lantern ascent",[[200,510],[310,465],[310,356],[200,300],[85,346],[82,237],[194,191],[310,200],[310,91],[185,56]]],["Pilgrim's bend",[[310,510],[193,467],[82,510],[82,399],[197,354],[310,301],[309,190],[190,227],[85,173],[82,60]]],["Pasture arc",[[82,510],[191,500],[308,465],[315,352],[202,310],[88,354],[82,240],[188,184],[310,172],[310,60]]],["Cedar summit",[[310,510],[310,396],[197,445],[82,400],[82,290],[196,245],[312,283],[312,169],[196,119],[83,55]]],["Crown ridge",[[82,510],[199,510],[313,510],[313,397],[200,345],[85,395],[85,282],[200,230],[310,174],[203,60]]],["Promised garden",[[200,510],[86,467],[83,353],[194,301],[310,350],[314,235],[199,188],[86,232],[86,115],[201,56]]]];
  function routeForGroup(group) {
    const [name,stops] = routes[group % routes.length];
    return {name,stops};
  }
  function pathForStops(stops) {
    // Soft bends without overshooting stop locations, including horizontal traverses.
    return stops.map(([x,y],i)=>{
      if(!i)return 'M'+x+' '+y;
      const [px,py]=stops[i-1];
      const mid=(py+y)/2;
      return 'C'+px+' '+mid+' '+x+' '+mid+' '+x+' '+y;
    }).join(' ');
  }
  function randomFor(group) {
    let seed=(group+1)*7919;
    return ()=>((seed=seed*16807%2147483647)/2147483647);
  }
  function ridgeFor(rand,mountain) {
    let d='M0 128';
    for(let x=0;x<=400;x+=50) {
      const height=Math.round(28+rand()*(mountain?80:55));
      d+=mountain?' L'+x+' '+height:' Q'+(x-25)+' '+(height-12)+' '+x+' '+height;
    }
    return d+' V230H0Z';
  }
  function edgeFor(rand,side) {
    const left=side==='left';
    const x=left?0:400, sign=left?1:-1;
    let d='M'+x+' 115';
    for(let y=145;y<=565;y+=70) {
      const bulge=Math.round(15+rand()*48);
      d+=' Q'+(x+sign*bulge)+' '+(y-35)+' '+(x+sign*Math.round(bulge*.55))+' '+y;
    }
    return d+' L'+x+' 560Z';
  }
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
    const {name:routeName,stops}=routeForGroup(group);
    const mapPath=pathForStops(stops);
    const rand=randomFor(group);
    const mountain=[2,4,6,9,12,14,16,19,21,25,27,28].includes(group%palettes.length);
    const water=[3,8,13,18,20,23,29].includes(group%palettes.length);
    const desert=[2,12].includes(group%palettes.length);
    const ridge=ridgeFor(rand,mountain);
    const leftEdge=edgeFor(rand,'left'), rightEdge=edgeFor(rand,'right');
    let svg='<svg class="journey-map-art" viewBox="0 0 400 560" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><linearGradient id="journey-sky" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset="1" stop-color="'+ground+'"/></linearGradient><linearGradient id="journey-land" x2=".25" y2="1"><stop stop-color="'+ground+'"/><stop offset="1" stop-color="'+hill+'"/></linearGradient></defs>';
    svg+='<rect width="400" height="560" fill="url(#journey-sky)"/><circle cx="'+Math.round(45+rand()*310)+'" cy="38" r="'+Math.round(19+rand()*12)+'" fill="#fff5ce" opacity=".9"/><path d="'+ridge+'" fill="'+hill+'" opacity=".6"/>';
    const crest=Math.round(85+rand()*35);
    svg+='<path d="M0 '+(crest+30)+' Q100 '+(crest-25)+' 200 '+crest+' T400 '+(crest-10)+' V560H0Z" fill="url(#journey-land)"/>';
    svg+='<path d="'+leftEdge+'" fill="'+dark+'" opacity=".24"/><path d="'+rightEdge+'" fill="'+dark+'" opacity=".22"/>';
    // A few individual contour terraces create different land profiles in every section.
    for(let n=0;n<4;n++){
      const x=25+rand()*350,y=135+rand()*380;
      if(stops.some(([sx,sy])=>Math.hypot(x-sx,y-sy)<42))continue;
      svg+='<ellipse cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" rx="'+(22+rand()*34).toFixed(1)+'" ry="'+(9+rand()*10).toFixed(1)+'" fill="none" stroke="'+dark+'" stroke-width="2" opacity=".24"/>';
    }
    if(water)svg+='<path d="M0 170Q56 207 32 267T0 340Z M400 300Q355 359 374 420T400 480Z" fill="#7dbdc9"/><path d="M8 210h19M8 245h14M378 395h15M380 426h12" stroke="#e7faf7" stroke-width="2" stroke-linecap="round"/>';
    for(let j=0;j<12;j++){
      const x=j%2?365-Math.round(rand()*18):21+Math.round(rand()*18);
      const y=Math.round(119+j*34+rand()*15), scale=.5+y/1050;
      if(stops.some(([sx,sy])=>Math.hypot(x-sx,y-sy)<37))continue;
      svg+='<g transform="translate('+x+' '+y+') scale('+scale+')"><ellipse cy="10" rx="16" ry="6" fill="'+dark+'" opacity=".22"/>';
      if(desert)svg+='<path d="M-13 8L-7-8 5-12 15 6 8 12H-8Z" fill="'+dark+'"/><path d="M-7-8L5-12 4 5-13 8Z" fill="'+sand+'"/>';
      else svg+='<path d="M-3 0H3V12H-3Z" fill="#7d624d"/><path d="M0-37L-15-11H-8L-20 5H20L8-11H15Z" fill="'+dark+'"/><path d="M0-37V5H20L8-11H15Z" fill="'+hill+'"/></g>';
      if(desert)svg+='</g>';
    }
    svg+='<path d="'+mapPath+'" fill="none" stroke="'+dark+'" opacity=".3" stroke-width="30" stroke-linecap="round" transform="translate(0 5)"/><path d="'+mapPath+'" fill="none" stroke="'+sand+'" stroke-width="23" stroke-linecap="round"/><path d="'+mapPath+'" fill="none" stroke="#fff5dc" stroke-width="2" stroke-dasharray="4 8" opacity=".8" stroke-linecap="round"/>';
    const [finishX,finishY]=stops[stops.length-1];
    // Destination flag follows the final stop, even on returning or looped routes.
    const flagX=finishX>285?finishX-46:finishX+40;
    const flagY=Math.max(13,finishY-36);
    svg+='<g transform="translate('+flagX+' '+flagY+')"><ellipse cx="0" cy="29" rx="9" ry="4" fill="'+dark+'" opacity=".25"/><path d="M0 0V28" stroke="#6f5941" stroke-width="3"/><path d="M2 1H27L20 8 27 15H2Z" fill="#d3a653"/></g></svg>';
    return {name,routeName,svg,stops};
  }
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  let snapshot=null, group=0, observer=null;
  let suppressClickUntil=0;
  const boundHosts=new WeakSet();
  const reduced=()=>document.body.classList.contains('reduced-motion') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function swipeDirection(dx,dy,elapsed,width) {
    if(Math.abs(dx)<Math.max(38,Math.min(76,width*.18)) && !(elapsed<250&&Math.abs(dx)>=32))return 0;
    if(Math.abs(dx)<Math.abs(dy)*1.35)return 0;
    return dx<0?1:-1;
  }
  function navigate(target, focusControl='') {
    if(!snapshot)return false;
    const next=Math.max(0,Math.min(Math.ceil(snapshot.levels.length/10)-1,target));
    if(next===group)return false;
    const direction=next>group?1:-1;
    group=next;draw(direction);
    if(focusControl)snapshot.host.querySelector(focusControl)?.focus({preventScroll:true});
    return true;
  }
  function bindSwipe(surface,host,count) {
    if(!boundHosts.has(host)){
      boundHosts.add(host);
      host.addEventListener('click',event=>{
        // Block synthesized taps from a drag; keyboard activation is still allowed.
        if(event.detail!==0 && Date.now()<suppressClickUntil){
          event.preventDefault();event.stopImmediatePropagation();
        }
      },true);
    }
    let gesture=null;
    function reset(){
      surface.classList.remove('journey-dragging');
      surface.style.removeProperty('--journey-drag-x');
      gesture=null;
    }
    surface.addEventListener('pointerdown',event=>{
      if(!event.isPrimary || (event.pointerType==='mouse'&&event.button!==0))return;
      suppressClickUntil=0;
      gesture={id:event.pointerId,x:event.clientX,y:event.clientY,at:Date.now(),axis:''};
    },{passive:true});
    surface.addEventListener('pointermove',event=>{
      if(!gesture||event.pointerId!==gesture.id)return;
      const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
      if(!gesture.axis&&Math.hypot(dx,dy)>10){
        if(Math.abs(dx)>Math.abs(dy)*1.25){
          gesture.axis='x';
          try{surface.setPointerCapture(event.pointerId);}catch{}
        }else if(Math.abs(dy)>Math.abs(dx)*1.15){gesture.axis='y';}
      }
      if(gesture.axis!=='x')return;
      if(event.cancelable)event.preventDefault();
      if(!reduced()){
        surface.classList.add('journey-dragging');
        const edge=(group===0&&dx>0)||(group===count-1&&dx<0);
        const offset=Math.max(-84,Math.min(84,dx*(edge?.16:.45)));
        surface.style.setProperty('--journey-drag-x',offset+'px');
      }
    },{passive:false});
    surface.addEventListener('pointerup',event=>{
      if(!gesture||event.pointerId!==gesture.id)return;
      const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
      const direction=gesture.axis==='y'?0:swipeDirection(dx,dy,Date.now()-gesture.at,surface.clientWidth||320);
      const dragged=gesture.axis==='x'||direction!==0;
      reset();
      if(dragged){
        suppressClickUntil=Date.now()+400;
        if(event.cancelable)event.preventDefault();
      }
      if(direction)navigate(group+direction);
    },{passive:false});
    surface.addEventListener('pointercancel',reset);
    surface.addEventListener('lostpointercapture',reset);
    surface.addEventListener('pointerleave',()=>{if(gesture?.axis!=='x')reset();});
    surface.addEventListener('keydown',event=>{
      if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
      event.preventDefault();navigate(group+(event.key==='ArrowRight'?1:-1),'.journey-map');
    });
  }
  // Completion derives from permanent journey progress, not current board contents.
  function sectionComplete(progress,levels,section){
    const first=section*10,end=Math.min(first+10,levels.length);
    return first<end&&levels.slice(first,end).every((_,n)=>!!progress?.completed?.[first+n]);
  }
  // Select the least occupied map corner without altering the route or stops.
  function badgeCorner(section){
    const {stops}=routeForGroup(section);
    const corners=[['tl',44,44],['tr',356,44],['bl',44,516],['br',356,516]];
    const clearance=([_,x,y])=>Math.min(...stops.map(([sx,sy])=>Math.hypot(sx-x,sy-y)));
    return corners.sort((a,b)=>clearance(b)-clearance(a))[0][0];
  }
  function completedBadge(section,total){
    const badge=el('div','fw-map-complete-badge');
    badge.dataset.corner=badgeCorner(section);
    badge.setAttribute('role','img');
    badge.setAttribute('aria-label','Map '+(section+1)+' complete — all '+total+' levels completed');
    const medal=el('span','fw-map-medal');
    medal.setAttribute('aria-hidden','true');
    medal.innerHTML='<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false"><circle cx="40" cy="40" r="38" fill="#805315"/><circle cx="40" cy="40" r="35.5" fill="#f6d57a" stroke="#fff2b9" stroke-width="2"/><circle cx="40" cy="40" r="29.5" fill="#ba872c" stroke="#9c6b23" stroke-width="1.5"/><circle cx="40" cy="40" r="26" fill="#3c6532" stroke="#fff1b6" stroke-width="1.5"/><path d="M25 22L32 27 40 17 48 27 55 22 51 34H29Z" fill="#ffe7a0" stroke="#a57428" stroke-width="1.2"/><path d="M28 41L36 49 52 36" fill="none" stroke="#fff5d5" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><text x="40" y="59" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10" font-weight="800" fill="#fff1b6">'+total+'/'+total+'</text><path d="M12 29A30 30 0 0 1 46 10" stroke="#fff9de" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';
    badge.append(medal);
    for(let n=0;n<3;n++){
      const spark=el('i','fw-map-badge-spark','✦');spark.setAttribute('aria-hidden','true');badge.append(spark);
    }
    return badge;
  }
  function mapMaxWordLength(levels,section){return Math.max(0,...levels.slice(section*10,section*10+10).flatMap(level=>(level.words||[]).map(word=>word.length)));}
  function draw(direction=0) {
    if(!snapshot)return;
    const {host,levels,progress,index}=snapshot;
    const normal=normalSnapshot(progress);
    const current=Number(normal?.lastLevel??index)||0;
    const count=Math.ceil(levels.length/10);
    group=Math.min(count-1,Math.max(0,group));
    const first=group*10,end=Math.min(first+10,levels.length);
    const completed=levels.slice(first,end).filter((_,n)=>normal?.completed?.[first+n]).length;
    const finished=sectionComplete(normal,levels,group);
    const {name,routeName,svg,stops}=scenery(group);
    host.replaceChildren();
    host.classList.add('journey-map-picker');
    const nav=el('div','journey-map-nav');
    const prev=el('button','journey-map-arrow','‹');prev.type='button';prev.disabled=group===0;prev.setAttribute('aria-label','Previous journey section');
    const next=el('button','journey-map-arrow','›');next.type='button';next.disabled=group===count-1;next.setAttribute('aria-label','Next journey section');
    const select=el('select','journey-map-select');select.setAttribute('aria-label','Choose journey section');
    for(let n=0;n<count;n++){const option=el('option','', (sectionComplete(normal,levels,n)?'✓ ':'')+'Levels '+(n*10+1)+'–'+Math.min((n+1)*10,levels.length));option.value=String(n);select.append(option);}
    select.value=String(group);
    prev.addEventListener('click',()=>navigate(group-1,'.journey-map-arrow:not(:disabled)'));
    next.addEventListener('click',()=>navigate(group+1,'.journey-map-arrow:not(:disabled):last-child'));
    select.addEventListener('change',()=>navigate(Number(select.value),'.journey-map-select'));
    nav.append(prev,select,next);
    const heading=el('div','journey-map-heading');
    const title=el('h3','',name);
    const detail=el('span','journey-map-count',completed+' / '+(end-first)+' completed');
    detail.append(el('small','fw-map-length','Longest word: '+mapMaxWordLength(levels,group)+' letters'));
    heading.append(title,detail);
    const map=el('div','journey-map');map.setAttribute('role','group');map.setAttribute('aria-label',name+' journey, '+routeName+', levels '+(first+1)+' to '+end);map.innerHTML=svg;
    const art=map.querySelector('svg');
    if(art){
      const ns='http://www.w3.org/2000/svg';
      const frontier=levels.findIndex((_,n)=>!normal?.completed?.[n]);
      const lit=frontier<0?stops.length:Math.max(0,Math.min(stops.length,frontier-first+1));
      if(lit>1){const line=document.createElementNS(ns,'path');line.setAttribute('d',pathForStops(stops.slice(0,lit)));line.setAttribute('fill','none');line.setAttribute('stroke','#fff0a3');line.setAttribute('stroke-width','7');line.setAttribute('stroke-linecap','round');line.setAttribute('class','fw-lit-trail');art.append(line);}
      if(frontier>=first&&frontier<end){const [x,y]=stops[frontier-first];const lantern=document.createElementNS(ns,'g');lantern.setAttribute('transform','translate('+x+' '+(y-43)+')');lantern.setAttribute('class','fw-map-lantern');lantern.innerHTML='<circle r="17" fill="#ffdc75" opacity=".22"/><path d="M-7 -5H7L5 10H-5Z" fill="#ffe19a" stroke="#956a35" stroke-width="2"/><path d="M-8 -5H8M-6 10H6M-3 -6V-11H3V-6" stroke="#805529" stroke-width="2" fill="none"/>';art.append(lantern);}
    }
    map.tabIndex=0;
    map.setAttribute('aria-roledescription','Swipeable journey map');
    if(direction)map.classList.add(direction>0?'journey-slide-next':'journey-slide-prev');
    bindSwipe(map,host,count);
    for(let n=first;n<end;n++){
      const state=progressState(normal,levels,n);
      const active=n===current;
      const hard=!!window.FaithWordsConfig?.isHardLevel?.(n+1);
      const button=el('button','journey-stop '+state+(active?' current':'')+(hard?' hard':''));
      button.type='button';button.disabled=state==='locked';
      button.dataset.level=String(n+1);
      button.style.setProperty('--stop-order',String(n-first));
      button.style.left=(stops[n-first][0]/4)+'%';
      button.style.top=(stops[n-first][1]/5.6)+'%';
      button.setAttribute('aria-label','Level '+(n+1)+', '+(levels[n].theme||'')+', '+state+(active?', current level':'')+(hard?', hard':''));
      if(active)button.setAttribute('aria-current','step');
      const number=el('strong','journey-stop-number',String(n+1));
      const marker=el('span','journey-stop-marker',state==='completed'?'✓':state==='next'?'▶':'🔒');marker.setAttribute('aria-hidden','true');
      button.append(number,marker);
      if(state==='completed'){
        const stars=Math.max(1,Math.min(3,Number(normal?.rewards?.stars?.[n])||1));
        marker.textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
        marker.classList.add('journey-stars');
        button.setAttribute('aria-label',button.getAttribute('aria-label')+', '+stars+' stars');
      }
      if(state==='completed'&&window.FaithWordsLastCompletion?.levelNumber===n+1)button.classList.add('fw-map-earned');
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
    if(finished)map.append(completedBadge(group,end-first));
    const legend=el('div','journey-map-legend');
    for(const [cls,label] of [['completed','Completed'],['next','Next'],['locked','Locked']]){const item=el('span','journey-legend-item');item.append(el('i','journey-dot '+cls),el('span','',label));legend.append(item);}
    const hint=el('p','journey-map-hint','Swipe left or right for more maps · Tap an unlocked stop to play.');
    const milestone=el('div','fw-map-milestone',completed===end-first?'🏆 Journey reward earned · +50 XP'+(end%50===0?' · major milestone +100 XP':''):'▣ Section treasure · complete all '+(end-first)+' levels for +50 XP and bonus hints');
    host.append(nav,heading,map,legend,milestone,hint);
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
  window.FaithWordsJourneyMap={render,groupFor,progressState,sectionComplete,badgeCorner,mapMaxWordLength};
})();
