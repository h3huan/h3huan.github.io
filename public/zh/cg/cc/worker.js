importScripts('toolchain.js','kit.js','gl.js');
const {createToolchain,compilerDiagnostics,CLANG_DRIVER_DEFAULT_ARGS}=self.clangWasmToolchain;
const {File,OpenFile,PreopenDirectory,Directory,ConsoleStdout,WASI,unzipSync}=Kit;
const send=(data)=>postMessage(data);
const log=log=>send({log});
const assets=async path=>{
 const res=await fetch('../'+path);
 if(!res.ok)throw Error('资源加载失败 '+path+' · '+res.status);
 return res;
};
let tc,build=0,installed=new Set(),last,interactive;
const safe=name=>name.length<230&&name.split('/').every(part=>part&&part[0]!=='.'&&!/[\\:\0]/.test(part));
async function prepare(files){
 if(!tc){
  log('正在加载 Clang 22、LLD 和 C++ 标准库（首次约 29 MB）…\n');
  tc=await createToolchain({baseUrl:new URL('./',self.location.href)});
  await tc.runtime.ready;
  const headers=await (await assets('lib/headers.json')).json();
  for(const [name,text] of Object.entries(headers))tc.addFile('sdk/'+name,new TextEncoder().encode(text));
 }
 const all=Object.values(files).join('\n');
 for(const [lib,pattern] of [['Eigen',/Eigen/],['glm',/glm|lab\.hpp|geometry\.hpp/]]){
  if(installed.has(lib)||!pattern.test(all))continue;
  const data=unzipSync(new Uint8Array(await (await assets('lib/'+lib+'.zip')).arrayBuffer()));
  for(const [path,bytes] of Object.entries(data))tc.addFile('sdk/'+path,bytes);
  installed.add(lib);
 }
}
let canvasObj;
async function compile(files){
 if(Object.keys(files).length>150||Object.keys(files).some(x=>!safe(x)))throw Error('请检查项目文件名，最多支持 150 个文件。');
 const sources=Object.keys(files).filter(f=>/\.(cpp|cc|cxx)$/i.test(f));
 if(!sources.length)throw Error('未找到 C++ 源文件。');
 await prepare(files);
 const root='project'+(++build),rt=tc.runtime,objects=[];
 const key=JSON.stringify(Object.entries(files).filter(([n])=>!sources.includes(n)));
 const cache=new Map();
 const flags=[...CLANG_DRIVER_DEFAULT_ARGS,'-std=gnu++17','-I'+root,'-I'+root+'/include','-I'+root+'/src','-isystem','sdk','-DEIGEN_DONT_VECTORIZE','-DEIGEN_NO_DEBUG','-DGLM_FORCE_PURE'];
 const obj=(input,code,path)=>rt.compile({input,code,obj:path,opt:'0',language:'CPP',compileArgs:flags,sourceAlreadyMounted:true});
 for(const [n,s] of Object.entries(files))tc.addFile(root+'/'+n,new TextEncoder().encode(s));
 const result=await tc.captureCompilerOutput(async()=>{
  for(const n of sources){
   let path=last?.key===key&&last.cache.get(n)?.text===files[n]&&last.cache.get(n).path;
   if(!path){
    log('[编译] '+n+'\n');
    path=root+'/unit'+objects.length+'.o';
    await obj(root+'/'+n,files[n],path);
   }else log('[复用] '+n+'\n');
   cache.set(n,{path,text:files[n]}); objects.push(path);
  }
  if(!sources.includes('src/canvas.cpp')&&Object.values(files).some(x=>/\blab\.hpp/.test(x))){
   if(!canvasObj){await obj('sdk/canvas.cpp','', 'canvas.o');canvasObj='canvas.o';}
   objects.push(canvasObj);
  }
  last={key,cache};
  log('[链接] '+objects.length+' 个目标文件 → main.wasm\n');
  const dest=root+'/main.wasm';
  await rt.link(objects,dest);
  return WebAssembly.compile(Uint8Array.from(rt.memfs.getFileContents(dest)));
 });
 const messages=compilerDiagnostics(result.raw).join('\n');
 if(messages)log(messages+'\n');
 if(result.error)throw Error(messages?'编译或链接未通过':String(result.error));
 return result.result;
}
async function modelData(paths=[]){
 const files=new Map(),textures={};
 for(const path of paths){
  const name=path.split('/').pop();
  const res=await assets('assets/'+name+'.bin');
  if(name.endsWith('.obj')){
   let at=files;
   for(const dir of path.split('/').slice(0,-1)){
    if(!at.has(dir))at.set(dir,new Directory(new Map()));
    at=at.get(dir).contents;
   }
   at.set(name,new File(new Uint8Array(await res.arrayBuffer())));
  }else{
   const bitmap=await createImageBitmap(await res.blob());
   const {width:w,height:h}=bitmap,ctx=new OffscreenCanvas(w,h).getContext('2d');
   ctx.drawImage(bitmap,0,0);
   const pixels=ctx.getImageData(0,0,w,h).data,bgr=new Uint8Array(w*h*3);
   for(let i=0,j=0;i<pixels.length;i+=4){bgr[j++]=pixels[i+2];bgr[j++]=pixels[i+1];bgr[j++]=pixels[i];}
   textures[path]={size:h*65536+w,bgr};
  }
 }
 return {files,textures};
}
function run(module,model,args,input){
 let instance,hasImage=false,size=0;
 const memory=()=>instance.exports.memory.buffer;
 const bytes=(p,n)=>new Uint8Array(memory(),p,n);
 const text=p=>{
  const a=new Uint8Array(memory(),p),end=a.indexOf(0);
  return new TextDecoder().decode(a.subarray(0,end<0?a.length:end));
 };
 const output=[];
 const stream=new ConsoleStdout(chunk=>{
  size+=chunk.length;
  if(size<=180000)output.push(new TextDecoder().decode(chunk));
 });
 const wasi=new WASI(['main.wasm',...args],[],[new OpenFile(new File(new TextEncoder().encode(input))),stream,stream,new PreopenDirectory('.',model.files)]);
 function frame(w,h,p){
  if(w<=0||h<=0||w*h>16777216)throw Error('无效画布尺寸');
  const rgb=bytes(p,w*h*3),pixels=new Uint8ClampedArray(w*h*4);
  for(let i=0,j=0;i<rgb.length;){pixels[j++]=rgb[i++];pixels[j++]=rgb[i++];pixels[j++]=rgb[i++];pixels[j++]=255;}
  hasImage=true;postMessage({w,h,pixels},[pixels.buffer]);
 }
 function texture(ptr,dst){
  const t=model.textures[text(ptr)];
  if(!t)throw Error('纹理不存在 '+text(ptr));
  if(dst)bytes(dst,t.bgr.length).set(t.bgr);
  return t.size;
 }
 const gl=WebAssembly.Module.imports(module).some(i=>i.module==='gl')?createGL(memory,text):null;
 instance=new WebAssembly.Instance(module,{wasi_snapshot_preview1:wasi.wasiImport,cg:{frame,texture},gl:gl?.api||{}});
 let code;
 try{code=wasi.start(instance);}finally{if(output.length)log(output.join('')+'\n');}
 if(code!==0)throw Error('程序退出码 '+code);
 if(gl){gl.publish();hasImage=true;}
 return {instance,hasImage};
}
async function start({files,mode,lesson,stdin}){
 const module=await compile(files);
 const model=await modelData(lesson.models);
 let args=mode.args||[],input=stdin||'',angle=0,points=0;
 send({phase:'running'});
 log('[运行] main.wasm '+args.join(' ')+'\n');
 const draw=()=>run(module,model,args,input);
 if(mode.live&&lesson.id==='a1')args=['-r','0','frame.png'];
 const first=draw();
 if(!mode.live)return send({done:true,hasImage:first.hasImage});
 if(lesson.id==='a8'){
  const animate=()=>{try{first.instance.exports.step();setTimeout(animate,44);}catch(e){send({error:e.message});}};
  setTimeout(animate,44);return;
 }
 interactive=line=>{
  if(line==='Escape'){interactive=null;send({done:true,hasImage:true});return;}
  if(lesson.id==='a1'){
   angle+=line==='a'?10:-10;args[1]=String(angle);
   log('角度 '+angle+'°\n');draw();
  }else if(lesson.id==='a4'){
   input+=line+'\n';draw();
   if(++points===4){interactive=null;send({done:true,hasImage:true});}
  }
 };
}
self.onmessage=async e=>{
 try{if('line' in e.data)interactive?.(e.data.line);else await start(e.data);}
 catch(err){send({error:String(err.message||err)});}
};
