(() => {
 'use strict';
 let generation=0;
 async function show(reference){
  const current=++generation, target=document.getElementById('verseText');
  if(!target)return;
  target.textContent='';
  const old=document.getElementById('fwNivCopyright');old?.remove();
  if(location.origin!=='https://faithcraft.agency')return;
  try{
   const res=await fetch('/sling/scripture?ref='+encodeURIComponent(reference),{cache:'no-store',credentials:'omit'});
   if(!res.ok)return;
   const data=await res.json();
   if(current!==generation||data.reference!==reference||data.translation!=='NIV'||typeof data.text!=='string'||!data.text.trim())return;
   target.textContent=data.text;
   const note=document.createElement('small');note.id='fwNivCopyright';note.textContent=data.copyright||'NIV';note.style.cssText='display:block;font-size:10px;line-height:1.35;margin-top:8px;overflow-wrap:anywhere';target.after(note);
  }catch(_){/* Direct NIV passage link remains available. */}
 }
 window.FaithWordsScripture=Object.freeze({show});
})();