(() => {
  'use strict';
  const reduced=()=>document.body.classList.contains('reduced-motion') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const byId=id=>document.getElementById(id);
  const timers=new WeakMap();
  function animate(node,cls,duration=500) {
    if(!node||reduced())return;
    clearTimeout(timers.get(node));
    // Only restart our decorative classes; other gameplay animations remain independent.
    for(const c of [...node.classList])if(c.startsWith('fw-motion-'))node.classList.remove(c);
    void node.offsetWidth;
    node.classList.add(cls);
    timers.set(node,setTimeout(()=>node.classList.remove(cls),duration*2));
  }
  function observeText(id,handler) {
    const node=byId(id);if(!node)return;
    let previous=node.textContent;
    new MutationObserver(()=>{
      const next=node.textContent;
      handler(node,next,previous);
      previous=next;
    }).observe(node,{childList:true,subtree:true,characterData:true});
  }
  function burst(node,kind,count=8) {
    if(!node||reduced()||document.hidden)return;
    // Limit particles and remove every node after its short animation.
    if(document.querySelectorAll('.fw-motion-particle').length>32)return;
    const rect=node.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    for(let n=0;n<count;n++){
      const p=document.createElement('i');
      const angle=n/count*Math.PI*2, distance=28+(n%3)*12;
      p.className='fw-motion-particle '+kind;
      p.setAttribute('aria-hidden','true');
      p.style.left=(rect.left+rect.width/2)+'px';p.style.top=(rect.top+rect.height/2)+'px';
      p.style.setProperty('--particle-x',Math.cos(angle)*distance+'px');
      p.style.setProperty('--particle-y',Math.sin(angle)*distance+'px');
      p.style.setProperty('--particle-delay',(n%4)*36+'ms');
      document.body.appendChild(p);
      setTimeout(()=>p.remove(),1400);
    }
  }
  let initialized=false, lastLevel='';
  const board=byId('crossword'), wheel=byId('letterWheel'), message=byId('message');
  function levelReady(){
    const label=byId('levelLabel')?.textContent||'';
    if(!initialized||label!==lastLevel){
      lastLevel=label;initialized=true;
      animate(board,'fw-motion-board-enter',480);
      animate(wheel,'fw-motion-wheel-enter',430);
      animate(byId('levelPickerButton'),'fw-motion-pop',400);
    }
  }
  if(board)new MutationObserver(()=>{
    if(!initialized&&board.querySelector('.cross-cell'))levelReady();
  }).observe(board,{childList:true});
  observeText('levelLabel',()=>{if(initialized)levelReady();});
  observeText('message',(node,text)=>{
    if(!text.trim())return;
    const bad=node.classList.contains('bad');
    const reward=/\+\d+\s*HINT POINT/i.test(text);
    const word=/^[A-Z]{3,}$/.test(text);
    animate(node,bad?'fw-motion-shake':reward||word?'fw-motion-pop':'fw-motion-fade',460);
    if(reward||word)burst(node,'success',reward?10:6);
  });
  observeText('wordReadout',(node,text,old)=>{
    if(text && text!==old)animate(node,'fw-motion-letter',140);
  });
  observeText('wordProgress',(node,text,old)=>{
    if(initialized&&text!==old)animate(node,'fw-motion-pop',400);
  });
  observeText('bonusCount',(node,text,old)=>{
    const value=Number(text),before=Number(old);
    if(!initialized||!Number.isFinite(value)||value===before)return;
    const pill=node.closest('.bonus-pill')||node;
    animate(pill,value<before?'fw-motion-debit':'fw-motion-credit',500);
    if(value>before)burst(pill,'gold',7);
  });
  observeText('googleAccountStatus',(node,text,old)=>{
    if(text!==old)animate(node,'fw-motion-fade',280);
  });
  window.addEventListener('faithwords-hint-used',()=>{
    animate(byId('hintButton'),'fw-motion-pop',400);
    requestAnimationFrame(()=>{
      const cells=board?.querySelectorAll('.cross-cell.hint');
      if(cells?.length)animate(cells[cells.length-1],'fw-motion-hint',540);
    });
  });
  window.addEventListener('faithwords-level-completed',()=>{
    animate(board,'fw-motion-celebrate',650);
    animate(byId('completionNextButton'),'fw-motion-pop',600);
    burst(wheel,'gold',14);
  });
  // Native dialog, custom drawer and menu transitions are CSS-based. No click
  // interception here: motion never affects gameplay or navigation.
  document.addEventListener('click',event=>{
    const control=event.target.closest?.('button');
    if(!control||control.disabled||control.matches('.letter-btn,.journey-stop,#shuffleButton'))return;
    if(control.matches('#menuButton,#levelPickerButton,#closeLevelsButton,#hintButton,#nextButton,#closeVerseButton,#installGameButton,#installCloseButton,#googleAuthButton,.experience-menu-action,.experience-drawer-close')){
      animate(control,'fw-motion-press',220);
    }
  },true);
})();
