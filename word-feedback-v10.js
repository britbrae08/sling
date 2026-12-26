(() => {
  'use strict';
  let overlay=null,timer=null,serial=0;
  const hues=[
    ['#f8d37f','#fff0bc','#8c5c23','#fff4d2','Excellent'],
    ['#99d8ff','#d5efff','#285f83','#e1f5ff','Wonderful'],
    ['#d3b1ff','#f1e1ff','#63418b','#f1e4ff','Amazing'],
    ['#7de0cf','#d1fff1','#216b63','#dcfff3','Magnificent'],
    ['#ffd46e','#fff4ca','#79501d','#fff6de','Spectacular'],
    ['#ffadbf','#ffe2e9','#843e61','#ffeaf1','Extraordinary'],
    ['#aabaff','#e1e8ff','#444e92','#ebeeff','Legendary'],
    ['#ffde89','#fff6d8','#80551e','#fff7de','Legendary']
  ];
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
    serial++;clearTimeout(timer);overlay?.remove();overlay=null;
  }
  function showFanfare(word,{rush=false}={}){
    clearFanfare();
    const current=serial,profile=window.FaithWordsHarp?.fanfareProfile(word.length)||{letters:5,duration:2000,sparks:18,rings:2,spread:1};
    const tier=profile.letters-5;
    const [accent,light,ink,card,title]=hues[Math.min(tier,hues.length-1)];
    const host=rush?document.getElementById('fwRewardDialog'):document.body;
    if(!host)return;
    const layer=document.createElement('div');
    layer.className='fw-length-fanfare'+(rush?' fw-rush-fanfare':'');
    layer.dataset.length=String(word.length);
    layer.setAttribute('aria-hidden','true');
    const set=(n,k,v)=>n.style.setProperty(k,v);
    set(layer,'--fw-fanfare-time',profile.duration+'ms');
    set(layer,'--fw-fanfare-accent',accent);set(layer,'--fw-fanfare-light',light);set(layer,'--fw-fanfare-ink',ink);set(layer,'--fw-fanfare-card',card);
    set(layer,'--fw-fanfare-tier',String(tier));set(layer,'--fw-fanfare-spread',String(profile.spread));
    const wheel=document.getElementById('letterWheel'),rect=wheel?.getBoundingClientRect();
    if(!rush&&rect?.width){set(layer,'--fw-origin-x',(rect.left+rect.width/2)+'px');set(layer,'--fw-origin-y',(rect.top+rect.height/2)+'px');set(layer,'--fw-burst-size',rect.width+'px');}
    const burst=document.createElement('div');burst.className='fw-length-burst';
    const glow=document.createElement('div');glow.className='fw-length-glow';burst.append(glow);
    for(let i=0;i<profile.rings;i++){
      const ring=document.createElement('div');ring.className='fw-length-ring';
      set(ring,'--ring-index',String(i));set(ring,'--ring-delay',i*60+'ms');
      set(ring,'--ring-inset',(8+i*5)+'%');burst.append(ring);
    }
    for(let i=0;i<profile.sparks;i++){
      const spark=document.createElement('i');spark.className='fw-length-spark';
      const angle=2*Math.PI*i/profile.sparks;
      const distance=(66+(i%4)*11)*profile.spread;
      set(spark,'--spark-x',(Math.cos(angle)*distance).toFixed(2)+'cqw');
      set(spark,'--spark-y',(Math.sin(angle)*distance).toFixed(2)+'cqw');
      set(spark,'--spark-angle',(i*37)+'deg');
      set(spark,'--spark-size',(i%3===0?10+tier:5+tier*.7)+'px');
      set(spark,'--spark-delay',(i%4)*45+'ms');burst.append(spark);
    }
    if(tier>=2){for(let i=0;i<tier;i++){const ray=document.createElement('i');ray.className='fw-length-ray';set(ray,'--ray-angle',i*360/tier+'deg');burst.append(ray)}}
    const badge=document.createElement('div');badge.className='fw-length-banner';
    const heading=document.createElement('strong');heading.textContent='✦ '+title.toUpperCase()+' ✦';
    const letters=document.createElement('span');letters.className='fw-length-word';letters.textContent=word;
    const count=document.createElement('small');count.textContent=word.length+'-LETTER WORD';
    const grade=window.FaithWordsRewardsCore?.classify(word,window.FaithWordsLevels);
    if(grade==='Brilliant')count.textContent+=' · BRILLIANT';
    badge.append(heading,letters,count);
    layer.append(burst,badge);overlay=layer;host.append(layer);
    timer=setTimeout(()=>{if(current===serial)clearFanfare()},profile.duration);
  }
  function celebrate(word,options={}){
    if(typeof word!=='string'||!/^[A-Z]{5,}$/.test(word))return false;
    showFanfare(word,options);window.FaithWordsHarp?.play('fanfare',word.length);return true;
  }
  window.FaithWordsWordFanfare=Object.freeze({celebrate,clear:clearFanfare});
  window.addEventListener('faithwords-word-feedback',event=>{
    const text=String(event.detail?.text||'').trim();
    const result=classify(text,event.detail?.bad===true);
    const msg=document.getElementById('message');if(msg){delete msg.dataset.fwGrade;if(result.word&&window.FaithWordsRewardsCore)msg.dataset.fwGrade=window.FaithWordsRewardsCore.classify(result.word,window.FaithWordsLevels);}
    if(/Dictionary unavailable/i.test(text))return;
    if(result.kind==='fanfare')celebrate(result.word);
    else if(result.kind)window.FaithWordsHarp?.play(result.kind);
  });
  window.addEventListener('faithwords-mode-changed',clearFanfare);
})();
