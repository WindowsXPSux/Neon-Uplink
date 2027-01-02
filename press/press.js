'use strict';
const one = sel => document.querySelector(sel);
const all = sel => Array.from(document.querySelectorAll(sel));
const filters = one('.filters');
filters.hidden = false;
filters.addEventListener('click', event => {
  const chosen = event.target.closest('button');
  if (!chosen) return;
  for (const b of filters.children) b.setAttribute('aria-pressed', b === chosen);
  for (const card of all('#screens figure')) {
    card.hidden = chosen.dataset.filter !== 'All' && card.dataset.group !== chosen.dataset.filter;
  }
});
const preview = one('dialog');
let gallery, index;
function show(i) {
  index = (i + gallery.length) % gallery.length;
  const link = gallery[index];
  const image = preview.querySelector('img');
  image.src = link.href;
  image.alt = link.firstElementChild.alt;
  preview.querySelector('span').textContent = link.parentNode.querySelector('strong').textContent;
  preview.querySelector('a').href = link.href;
}
if (preview.showModal) {
  for (const link of all('.view')) link.addEventListener('click',event=>{
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    gallery = Array.from(link.closest('.grid').querySelectorAll('figure:not([hidden]) .view'));
    show(gallery.indexOf(link));
    preview.showModal();
  });
  one('#prev').onclick = ()=>show(index-1);
  one('#next').onclick = ()=>show(index+1);
  one('.close').onclick = ()=>preview.close();
  preview.onkeydown = event=>{
    if(event.key === 'ArrowRight') show(index+1);
    if(event.key === 'ArrowLeft') show(index-1);
  };
  preview.onclick = event=>{if(event.target===preview) preview.close()};
}
all('video').forEach(player=>player.onplay=()=>all('video').forEach(v=>{if(v!==player)v.pause()}));
const copy = one('#copy');
copy.hidden = false;
copy.onclick = async ()=>{
  const text = one('#pitch');
  try{
    await navigator.clipboard.writeText(text.textContent);
    copy.textContent='Copied';
  }catch{
    getSelection().selectAllChildren(text);
    copy.textContent='Text selected. Copy to clipboard';
  }
  setTimeout(()=>copy.textContent='Copy short description',3000);
};
const download = one('#all');
const statusBox = one('#progress');
if (window.isSecureContext && window.crypto?.subtle && window.fetch) download.hidden=false;
download.onclick = async ()=>{
  download.disabled = true;
  statusBox.textContent='Preparing files…';
  try {
    const res=await fetch('archive.json',{cache:'no-cache'});
    if(!res.ok)throw Error('manifest');
    const {parts,bytes}=await res.json();
    // The compact ZIP and the videos are also separate downloads. Join their
    // verified bytes with the complete ZIP’s local headers and directory.
    const files=[];
    let loaded=0;
    for(const part of parts){
      if(typeof part==='string'){
        files.push(Uint8Array.from(atob(part),ch=>ch.charCodeAt(0)));
        continue;
      }
      const response=await fetch(part.url);
      if(!response.ok)throw Error('asset');
      const reader=response.body.getReader();
      const chunks=[];
      let progress=0;
      for(;;){
        const {value,done}=await reader.read();
        if(done) break;
        chunks.push(value);
        loaded+=value.length;
        const pct=Math.min(99,Math.floor(loaded/bytes*100));
        if(pct>progress){progress=pct;statusBox.textContent='Downloading files · '+pct+'%'}
      }
      const blob=new Blob(chunks);
      chunks.length=0;
      if(blob.size!==part.size)throw Error('length');
      const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));
      if(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')!==part.sha)throw Error('checksum');
      files.push(blob.slice(0,part.take));
    }
    const zip=new Blob(files,{type:'application/zip'});
    if(zip.size!==bytes)throw Error('size');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(zip);
    a.download='Neon-Uplink-Press-Kit.zip';
    statusBox.textContent='Your kit is ready. ';
    a.textContent='Save ZIP';
    statusBox.append(a);
    a.click();
    setTimeout(()=>{ URL.revokeObjectURL(a.href); if(a.isConnected) statusBox.textContent=''; },180000);
  } catch(error) {
    statusBox.textContent='The full download could not be verified. Try again, or use the images ZIP and the three video links below.';
  } finally {download.disabled=false}
};
