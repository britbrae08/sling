(() => {
  'use strict';

  const viewport = document.getElementById('crosswordViewport');
  const board = document.getElementById('crossword');
  const levelLabel = document.getElementById('levelLabel');
  if (!viewport || !board) return;

  const MIN_SCALE=.65, MAX_SCALE=3;
  let x=0,y=0,scale=1;
  const pointers=new Map();
  let gesture=null,hadPinch=false,dragDistance=0,lastTapTime=-Infinity,lastTapX=0,lastTapY=0;
  let recenterAnimation=null;
  viewport.setAttribute('aria-label','Crossword puzzle. Drag with one finger to move. Pinch with two fingers to zoom. Double tap to reset the view.');
  const wheel = document.getElementById('letterWheel');
  const scene = document.querySelector('.scene');
  const readout = document.querySelector('.word-readout-wrap');
  let layoutFrame=0;
  function reserveBoard(){
    layoutFrame=0;
    if(!wheel||!scene)return;
    const root=document.documentElement;
    const w=wheel.getBoundingClientRect(),s=scene.getBoundingClientRect();
    if(!w.width||!s.height)return;
    const height=document.documentElement.clientHeight||window.innerHeight;
    // Reserve the actual wheel dimensions, not a breakpoint guess.
    const top=Math.ceil(s.bottom+5);
    const clear=document.getElementById('clearLevelButton');
    const clearTop=clear&&!clear.hidden?clear.getBoundingClientRect().top:w.top;
    const bottom=Math.max(0,Math.ceil(height-Math.min(w.top,clearTop)+8));
    root.style.setProperty('--fw-measured-board-top',top+'px');
    root.style.setProperty('--fw-measured-board-bottom',bottom+'px');
    root.style.setProperty('--fw-wheel-clearance',Math.max(0,Math.ceil(height-w.top))+'px');
    const toolbar=document.querySelector('.puzzle-toolbar')?.getBoundingClientRect();
    if(toolbar)root.style.setProperty('--fw-mode-top',Math.ceil(toolbar.bottom+3)+'px');
    const cols=Number(board.style.gridTemplateColumns.match(/repeat\((\d+),/)?.[1])||1;
    const rows=Number(board.style.gridTemplateRows.match(/repeat\((\d+),/)?.[1])||1;
    const style=getComputedStyle(board);
    const gapX=parseFloat(style.columnGap)||4,gapY=parseFloat(style.rowGap)||4;
    const paddingX=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0);
    const paddingY=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);
    // Small boards fit; very large boards retain readable tiles and can be panned.
    const cell=Math.max(24,Math.min(39,Math.floor(Math.min(
      (viewport.clientWidth-paddingX-(cols-1)*gapX)/cols,
      (height-top-bottom-paddingY-(rows-1)*gapY)/rows
    ))));
    root.style.setProperty('--fw-fit-cell',cell+'px');
    apply();
  }
  function queueLayout(){if(!layoutFrame)layoutFrame=requestAnimationFrame(reserveBoard);}
  function limits(){
    const vw=Math.max(1,viewport.clientWidth),vh=Math.max(1,viewport.clientHeight);
    const bw=Math.max(1,board.scrollWidth||board.offsetWidth)*scale,bh=Math.max(1,board.scrollHeight||board.offsetHeight)*scale;
    return {x:Math.max(vw*.82,(vw+bw)/2-18),y:Math.max(vh*.82,(vh+bh)/2-18)};
  }
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const transform=(tx,ty,s)=>'translate3d('+tx+'px, '+ty+'px, 0) scale('+s+')';
  function apply(){
    const max=limits();x=clamp(x,-max.x,max.x);y=clamp(y,-max.y,max.y);
    board.style.transform=transform(x,y,scale);
  }
  function stopRecenterAnimation(){
    if(!recenterAnimation)return;
    const animation=recenterAnimation;recenterAnimation=null;
    try{
      const Matrix=window.DOMMatrixReadOnly||window.WebKitCSSMatrix;
      if(Matrix){const m=new Matrix(getComputedStyle(board).transform);x=m.m41;y=m.m42;scale=clamp(Math.hypot(m.m11,m.m12),MIN_SCALE,MAX_SCALE);}
    }catch(_){}
    try{animation.cancel()}catch(_){}
    apply();
  }
  function centerBoard({animate=true}={}){
    stopRecenterAnimation();
    const from=transform(x,y,scale),changed=Math.abs(x)>1||Math.abs(y)>1||Math.abs(scale-1)>.005;
    x=0;y=0;scale=1;apply();
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||document.body.classList.contains('reduced-motion');
    if(animate&&!reduced&&board.animate&&changed){
      const animation=board.animate([{transform:from},{transform:transform(0,0,1)}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)',fill:'none'});
      recenterAnimation=animation;
      const finish=()=>{if(recenterAnimation===animation)recenterAnimation=null};
      animation.addEventListener('finish',finish,{once:true});animation.addEventListener('cancel',finish,{once:true});
    }
  }
  function reset(){
    const ids=[...pointers.keys()];pointers.clear();gesture=null;hadPinch=false;dragDistance=0;lastTapTime=-Infinity;
    viewport.classList.remove('panning','pinching');
    for(const id of ids)try{viewport.releasePointerCapture?.(id)}catch(_){}
    centerBoard({animate:false});
  }
  const point=e=>({x:e.clientX,y:e.clientY});
  function pair(){
    const [a,b]=pointers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y)};
  }
  function rebase(){
    if(pointers.size>=2){
      hadPinch=true;lastTapTime=-Infinity;viewport.classList.add('pinching');
      const mid=pair(),rect=board.getBoundingClientRect();
      // Preserve the board-space point beneath the moving midpoint.
      const cx=rect.left+rect.width/2-x,cy=rect.top+rect.height/2-y;
      gesture={type:'pinch',distance:Math.max(1,mid.d),scale,cx,cy,ax:(mid.x-cx-x)/scale,ay:(mid.y-cy-y)/scale};
    }else if(pointers.size===1){
      const [p]=pointers.values();viewport.classList.remove('pinching');
      gesture={type:'pan',sx:p.x,sy:p.y,x,y};
    }else{gesture=null;viewport.classList.remove('panning','pinching');}
  }
  viewport.addEventListener('pointerdown',event=>{
    if(event.pointerType==='mouse'&&event.button!==0)return;
    if(pointers.has(event.pointerId))return;
    if(!pointers.size){stopRecenterAnimation();dragDistance=0;hadPinch=false;}
    pointers.set(event.pointerId,point(event));viewport.classList.add('panning');
    try{viewport.setPointerCapture?.(event.pointerId)}catch(_){}
    rebase();event.preventDefault();
  },{passive:false});
  viewport.addEventListener('pointermove',event=>{
    if(!pointers.has(event.pointerId)||!gesture)return;
    pointers.set(event.pointerId,point(event));
    if(gesture.type==='pinch'){
      const mid=pair();scale=clamp(gesture.scale*mid.d/gesture.distance,MIN_SCALE,MAX_SCALE);
      x=mid.x-gesture.cx-gesture.ax*scale;y=mid.y-gesture.cy-gesture.ay*scale;
    }else{
      const p=pointers.get(event.pointerId),dx=p.x-gesture.sx,dy=p.y-gesture.sy;
      dragDistance=Math.max(dragDistance,Math.hypot(dx,dy));x=gesture.x+dx;y=gesture.y+dy;
    }
    apply();event.preventDefault();
  },{passive:false});
  function end(event,canceled=false){
    if(!pointers.has(event.pointerId))return;
    pointers.delete(event.pointerId);
    if(canceled){hadPinch=true;lastTapTime=-Infinity;}
    if(pointers.size){rebase();}else{
      rebase();
      if(!hadPinch&&dragDistance<=10&&!canceled){
        const now=performance.now(),near=Math.hypot(event.clientX-lastTapX,event.clientY-lastTapY)<=48;
        if(now-lastTapTime<=340&&near){centerBoard();lastTapTime=-Infinity;}
        else{lastTapTime=now;lastTapX=event.clientX;lastTapY=event.clientY;}
      }else lastTapTime=-Infinity;
      hadPinch=false;dragDistance=0;
    }
    event.preventDefault();
  }
  viewport.addEventListener('pointerup',event=>end(event),{passive:false});
  viewport.addEventListener('pointercancel',event=>end(event,true),{passive:false});
  viewport.addEventListener('lostpointercapture',event=>end(event,true));
  let lastLevel=levelLabel?.textContent;
  if(levelLabel)new MutationObserver(()=>{
    const next=levelLabel.textContent;
    if(next!==lastLevel){lastLevel=next;reset();}
  }).observe(levelLabel,{childList:true,characterData:true,subtree:true});

  if ('ResizeObserver' in window) {
    const observer=new ResizeObserver(queueLayout);
    observer.observe(viewport);if(wheel)observer.observe(wheel);if(scene)observer.observe(scene);
  }
  new MutationObserver(queueLayout).observe(board,{childList:true});
  const clear=document.getElementById('clearLevelButton');
  if(clear)new MutationObserver(queueLayout).observe(clear,{attributes:true,attributeFilter:['hidden']});
  window.addEventListener('resize',queueLayout,{passive:true});
  window.visualViewport?.addEventListener('resize',queueLayout,{passive:true});
  window.addEventListener('faithwords-mode-changed',()=>{reset();queueLayout();});
  queueLayout();
})();
