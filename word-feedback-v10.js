(() => {
  'use strict';
  const duration=2000;
  let overlay=null, timer=null, serial=0;
  // Only new accepted words produce a fanfare; dictionary errors, repeats and
  // non-word feedback cannot qualify. Bonus awards may be zero at the hint cap.
  function classify(text,bad=false){
    if(bad)return {kind:'negative',word:''};
    const reward=text.match(/^([A-Z]{3,})\s+\+\d+\s+HINT POINTS?$/);
    const word=reward?.[1]||(/^[A-Z]{3,}$/.test(text)?text:'');
    if(word)return {kind:word.length>=5?'fanfare':reward?'bonus':'correct',word};
    if(/already found|already counted/i.test(text))return {kind:'duplicate',word:''};
    if(/Not in the dictionary|Words start at 3 letters|Try another word|Need \d+ hint points/i.test(text))return {kind:'negative',word:''};
    return {kind:'',word:''};
  }
  function clearFanfare(){
    serial++;
    clearTimeout(timer);
    overlay?.remove();overlay=null;
  }
  function showFanfare(word){
    const wheel=document.getElementById('letterWheel');
    if(!wheel)return;
    clearFanfare();
    const current=serial;
    const layer=document.createElement('div');
    layer.className='fw-longword-fanfare';
    layer.setAttribute('aria-hidden','true');
    const ring=document.createElement('div');ring.className='fw-fanfare-ring';
    const inner=document.createElement('div');inner.className='fw-fanfare-ring inner';
    const glow=document.createElement('div');glow.className='fw-fanfare-glow';
    const badge=document.createElement('div');badge.className='fw-fanfare-badge';
    const classification=window.FaithWordsRewardsCore?.classify(word,window.FaithWordsLevels)||'Excellent';
    layer.dataset.classification=classification.toLowerCase();
    badge.textContent='✦ '+classification.toUpperCase()+' · '+word.length+' ✦';
    layer.append(glow,ring,inner,badge);
    for(let i=0;i<18;i++){
      const spark=document.createElement('i');spark.className='fw-fanfare-spark';
      const angle=2*Math.PI*i/18;
      spark.style.setProperty('--spark-x',(Math.cos(angle)*(86+(i%3)*12)).toFixed(2)+'%');
      spark.style.setProperty('--spark-y',(Math.sin(angle)*(86+(i%3)*12)).toFixed(2)+'%');
      spark.style.setProperty('--spark-angle',(i*37)+'deg');
      spark.style.setProperty('--spark-size',(i%3===0?12:7)+'px');
      layer.append(spark);
    }
    overlay=layer;wheel.append(layer);
    timer=setTimeout(()=>{if(current===serial)clearFanfare();},duration);
  }
  window.addEventListener('faithwords-word-feedback',event=>{
    const text=String(event.detail?.text||'').trim();
    const result=classify(text,event.detail?.bad===true);
    const msg=document.getElementById('message');if(msg){delete msg.dataset.fwGrade;if(result.word&&window.FaithWordsRewardsCore)msg.dataset.fwGrade=window.FaithWordsRewardsCore.classify(result.word,window.FaithWordsLevels);}
    // Invalid messages retain their existing quiet negative sound, except for
    // temporary dictionary outages which are not a player's mistake.
    if(/Dictionary unavailable/i.test(text))return;
    if(result.kind==='fanfare')showFanfare(result.word);
    if(result.kind){const special=result.kind==='fanfare'&&window.FaithWordsRewardsCore?.classify(result.word,window.FaithWordsLevels)==='Brilliant';window.FaithWordsHarp?.play(special?'brilliant':result.kind);}
  });
})();
