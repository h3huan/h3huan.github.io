// Progressive enhancement for the static docs pages: mobile TOC toggle and nav search.
// All content is already in the HTML; this script only filters the sidebar.
(()=>{
 const $=q=>document.querySelector(q),side=$('#side'),input=$('#q');
 $('#toc')?.addEventListener('click',()=>side.classList.toggle('open'));
 document.addEventListener('click',e=>{if(side.classList.contains('open')&&!side.contains(e.target)&&e.target.id!=='toc')side.classList.remove('open')});
 const links=[...document.querySelectorAll('nav a')];
 let index=null,loading=null;
 // Full-text index: lecture / reference data is loaded only once the user searches.
 const load=()=>loading||=Promise.all(['guides.js','reference.js','routes.js'].map(f=>new Promise((ok,fail)=>{const s=document.createElement('script');s.src='/zh/cg/app/'+f;s.onload=ok;s.onerror=fail;document.head.append(s)}))).then(()=>{
  const r=window.CG_ROUTES,text=new Map();
  for(const g of window.LECTURE_READER.guides)text.set(r.guide[g.n],JSON.stringify(g).toLowerCase());
  for(const x of window.REFERENCE)text.set(r.ref[x.id],JSON.stringify(x).toLowerCase());
  index=text;filter();
 }).catch(()=>{});
 function filter(){
  const k=input.value.trim().toLowerCase();
  if(k&&!index)load();
  for(const a of links){
   const path=new URL(a.href).pathname;
   a.hidden=!!k&&!a.textContent.toLowerCase().includes(k)&&!(index?.get(path)||'').includes(k);
  }
  for(const d of document.querySelectorAll('nav details'))if(k)d.open=[...d.querySelectorAll('a')].some(a=>!a.hidden);
 }
 input?.addEventListener('input',filter);
 document.querySelector('nav a.active')?.scrollIntoView({block:'center'});
 window.scrollTo(0,0);if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
})();
