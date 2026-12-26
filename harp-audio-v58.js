// FaithWords: original, synthesized plucked harp strings. No downloads or music.
(() => {
  'use strict';
  const scale=[60,62,64,67,69,72,74,76,79];
  let context=null, master=null, compressor=null;
  const samples=new Map(), active=new Set();
  let fanfareUntil=0;
  const enabled=()=>window.FaithWordsPrefs?.sfxEnabled!==false;
  function prepare(){
    if(!enabled())return null;
    try{
      if(!context){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)return null;
        context=new Audio();
        master=context.createGain();master.gain.value=.64;
        compressor=context.createDynamicsCompressor();
        compressor.threshold.value=-16;compressor.knee.value=12;compressor.ratio.value=4;
        master.connect(compressor);compressor.connect(context.destination);
      }
      if(context.state==='suspended')context.resume().catch(()=>{});
      return context;
    }catch{return null;}
  }
  function stringSample(midi){
    const style=document.body?.dataset?.fwSound||'classic';
    const key=style+':'+midi;
    if(samples.has(key))return samples.get(key);
    const hz=440*2**((midi-69)/12), rate=context.sampleRate;
    const length=Math.round(rate*1.85), buffer=context.createBuffer(1,length,rate);
    const data=buffer.getChannelData(0);
    // A string plucked off-centre: upper harmonics decay faster than the fundamental.
    const partials=[1,2,3,4,5,6,7,8].map(n=>({
      hz:hz*n*Math.sqrt(1+.00009*n*n),
      amp:Math.sin(Math.PI*n*(style==='celtic'?.16:style==='piano'?.31:.23))/n**(style==='celtic'?1.08:style==='piano'?1.52:1.28),
      decay:Math.max(.065,(style==='celtic'?.75:style==='piano'?.43:.58)/n**.64)*(1-(midi-60)*.009)
    })).filter(p=>p.hz<rate*.45);
    let peak=0, noise=1234567;
    for(let i=0;i<length;i++){
      const t=i/rate;
      let v=0;
      for(const p of partials)v+=p.amp*Math.sin(2*Math.PI*p.hz*t)*Math.exp(-t/p.decay);
      noise=(Math.imul(noise,1664525)+1013904223)|0;
      v+=(noise/2147483648)*.025*Math.exp(-t/.008);
      // Rounded attack and a quiet vibrating soundboard tail.
      v+=.045*Math.sin(2*Math.PI*hz*.501*t)*Math.exp(-t/.28);
      v*=Math.min(1,t/.006)*Math.min(1,(length-i)/(rate*.05));
      data[i]=v;peak=Math.max(peak,Math.abs(v));
    }
    if(peak>0)for(let i=0;i<length;i++)data[i]*=.82/peak;
    samples.set(key,buffer);return buffer;
  }
  function pluck(midi,when,volume,tail=1.5){
    const ctx=context;
    if(!ctx||!enabled())return;
    // Cap overlapping strings so rapid swipes never accumulate excessive volume.
    if(active.size>=24){
      const oldest=active.values().next().value;
      try{oldest.stop(ctx.currentTime+.012);}catch{}
      active.delete(oldest);
    }
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=stringSample(midi);
    gain.gain.setValueAtTime(volume,when);
    gain.gain.setValueAtTime(volume,when+Math.max(.03,tail-.13));
    gain.gain.linearRampToValueAtTime(0,when+tail);
    source.connect(gain);gain.connect(master);
    active.add(source);
    source.onended=()=>{active.delete(source);try{source.disconnect();gain.disconnect();}catch{}};
    source.start(when);source.stop(when+tail+.015);
  }
  function play(kind,index=1){
    const ctx=prepare();if(!ctx)return;
    try{
      const at=ctx.currentTime+.009;
      // A final long word already supplies a full celebration; avoid layering two arpeggios.
      if(['complete','rank','achievement'].includes(kind) && at<fanfareUntil)return;
      if(kind==='fanfare'||kind==='brilliant')fanfareUntil=at+2;
      const n=Math.max(0,Math.min(scale.length-1,Math.floor(index)-1));
      const patterns={
        select:[[scale[n],0,.135,.54]],
        backtrack:[[scale[n],0,.085,.35]],
        correct:[[60,0,.18,1.08],[64,.09,.16,1.18],[67,.18,.16,1.35]],
        bonus:[[64,0,.17,1.1],[67,.08,.16,1.25],[72,.16,.17,1.4],[76,.25,.125,1.45]],
        // Original ascending harp run, resolving into a bright ringing chord.
        fanfare:[[48,0,.15,1.75],[60,.04,.18,1.65],[64,.12,.19,1.55],[67,.20,.18,1.52],[72,.28,.19,1.5],[76,.37,.18,1.45],[79,.47,.17,1.4],[84,.60,.16,1.38],[72,.68,.13,1.3],[76,.68,.13,1.3]],
        negative:[[55,0,.10,.7],[52,.14,.085,.84]],
        duplicate:[[57,0,.085,.55],[55,.12,.07,.55]],
        hint:[[62,0,.14,.9],[67,.12,.13,1.15]],
        shuffle:[[60,0,.09,.65],[64,.045,.09,.65],[67,.09,.09,.7],[72,.135,.09,.8]],
        complete:[[48,0,.15,1.6],[55,.09,.17,1.6],[60,.18,.17,1.6],[64,.27,.16,1.55],[67,.36,.16,1.5],[72,.45,.17,1.5],[76,.56,.13,1.5]],
        brilliant:[[48,0,.16,1.75],[55,.04,.14,1.7],[60,.1,.19,1.65],[64,.18,.18,1.55],[67,.26,.18,1.5],[71,.34,.16,1.5],[74,.42,.18,1.45],[79,.53,.18,1.4],[84,.65,.16,1.3],[72,.72,.12,1.22],[76,.72,.12,1.22],[79,.72,.12,1.22]],
        combo:[[67,0,.10,.65],[72,.09,.12,.85],[76,.18,.12,.9]],
        rank:[[48,0,.15,1.6],[60,.12,.18,1.5],[64,.24,.17,1.5],[67,.36,.18,1.4],[72,.48,.18,1.4],[76,.60,.16,1.3],[79,.72,.15,1.2]],
        achievement:[[60,0,.14,1.1],[67,.13,.15,1.2],[72,.26,.16,1.35],[76,.39,.14,1.2]],
        gentle:[[64,0,.1,.72]]
      };
      for(const [midi,delay,volume,tail] of patterns[kind]||patterns.gentle)pluck(midi,at+delay,volume,tail);
    }catch{/* Audio must never interrupt gameplay. */}
  }
  function silence(){
    for(const source of active){try{source.stop();}catch{}}
    active.clear();fanfareUntil=0;
  }
  document.addEventListener('pointerdown',prepare,{capture:true,passive:true});
  document.addEventListener('keydown',prepare,{capture:true,passive:true});
  document.addEventListener('change',event=>{if(event.target?.id==='sfxToggle'&&!enabled())silence();});
  window.FaithWordsHarp=Object.freeze({play,silence});
})();
