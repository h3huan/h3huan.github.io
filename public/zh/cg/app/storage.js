const db=new Promise((ok,no)=>{
 const request=indexedDB.open('petitool-cg',1);
 request.onupgradeneeded=()=>request.result.createObjectStore('projects');
 request.onerror=()=>no(request.error);
 request.onsuccess=()=>ok(request.result);
});
async function record(key,update){
 const tx=(await db).transaction('projects',update?'readwrite':'readonly');
 const store=tx.objectStore('projects');
 const req=key?store.get(key):store.getAll();
 return new Promise((ok,no)=>{
  let result;
  req.onsuccess=()=>{
   try{
    result=update?update(req.result):req.result;
    if(update)store.put(result,key);
   }catch(e){tx.abort();no(e);}
  };
  tx.oncomplete=()=>ok(result);
  tx.onabort=()=>no(tx.error||Error('无法保存，请检查浏览器可用空间'));
 });
}
const get=async path=>{
 const r=await fetch(path);
 if(!r.ok)throw Error('无法加载 '+path);
 return r;
};
function validate(n){
 if(!n||n.length>225||!/\.(cpp|cc|cxx|h|hpp|hh|hxx|inl|ipp|tpp|md|txt)$/i.test(n)||n.split('/').some(part=>!part||part.startsWith('.')||/[\\:\0]/.test(part)))throw Error('请使用项目内的源码文件名');
}
export async function api(action,b={}){
 const key=b.course+'-'+b.lesson;
 if(action==='catalog'){
  const catalog=await (await get('catalog.json')).json();
  const local=catalog.find(c=>c.id==='local');
  for(const data of await record())if(data.meta)local.lessons.push(data.meta);
  return catalog;
 }
 if(action==='shader'){
  if(typeof b.code==='string')return record('shader',()=>b);
  return await record('shader')||{code:await (await get('app/wave.frag')).text()};
 }
 if(action==='import'){
  for(const n of Object.keys(b.files))validate(n);
  const id='import-'+crypto.randomUUID(),meta={id,title:b.title.slice(0,90),projectFocus:b.start,file:b.start,task:'此项目保存在当前浏览器。编译时会链接所有 C++ 源文件。',expect:'使用标准输出或调用 lab::Canvas::save() 显示图像。'};
  await record('local-'+id,()=>({meta,files:b.files,revision:0}));return meta;
 }
 if(action==='open'){
  const cached=await record(key);
  if(cached)return cached;
  const files=await (await get('lessons/'+key+'.json')).json();
  return record(key,prev=>prev||{files,revision:0});
 }
 return record(key,state=>{
  if(!state||state.revision!==b.revision)throw Error('此项目在其他页面被修改过。请下载当前编辑后刷新。');
  if(action==='save'){
   for(const [name,value] of Object.entries(b.files)){validate(name);state.files[name]=value;}
  }else if(action==='manage'){
   if(!Object.hasOwn(state.files,b.name))throw Error('文件不存在');
   if(b.to){validate(b.to);state.files[b.to]=state.files[b.name];}
   else if(Object.keys(state.files).length<2)throw Error('请保留至少一个文件');
   delete state.files[b.name];
  }else throw Error('未知操作');
  state.revision++;return state;
 });
}
