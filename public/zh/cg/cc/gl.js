function createGL(memory,text){
 const w=640,h=400,canvas=new OffscreenCanvas(w,h);
 const g=canvas.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true});
 if(!g)throw Error('请启用 WebGL 2 与浏览器硬件加速。');
 const handles=[null],id=o=>handles.push(o)-1;
 function compile(kind,src){
  const s=g.createShader(kind);
  g.shaderSource(s,text(src).replace(/#version\s+330\s+core/,'#version 300 es\nprecision highp float;\nprecision highp int;'));
  g.compileShader(s);
  if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
  return s;
 }
 const api={
  clear(){g.clearColor(.055,.075,.12,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);},
  program(v,f){
   const p=g.createProgram();
   g.attachShader(p,compile(g.VERTEX_SHADER,v));g.attachShader(p,compile(g.FRAGMENT_SHADER,f));g.linkProgram(p);
   if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
   g.useProgram(p);return id(p);
  },
  glBindVertexArray:n=>g.bindVertexArray(handles[n]),
  glUseProgram:n=>g.useProgram(handles[n]),
  glBufferData:(type,size,ptr,usage)=>g.bufferData(type,ptr?new Uint8Array(memory(),ptr,size):size,usage),
  glGetUniformLocation:(p,key)=>id(g.getUniformLocation(handles[p],text(key))),
  glUniform3fv:(n,k,p)=>g.uniform3fv(handles[n],new Float32Array(memory(),p,k*3)),
  glUniformMatrix4fv:(n,k,t,p)=>g.uniformMatrix4fv(handles[n],!!t,new Float32Array(memory(),p,k*16)),
  glFramebufferTexture2D:(a,b,c,d,e)=>g.framebufferTexture2D(a,b,c,handles[d],e),
  glTexImage2D:(t,l,i,w,h,b,f,type,p)=>g.texImage2D(t,l,i,w,h,b,f,type,p?new Uint8Array(memory(),p,w*h*3):null)
 };
 for(const name of ['Buffer','Texture','Framebuffer','VertexArray']){
  api['glGen'+name+'s']=(count,p)=>{
   const result=new Uint32Array(memory(),p,count);
   for(let i=0;i<count;i++)result[i]=id(g['create'+name]());
  };
  if(name!=='VertexArray')api['glBind'+name]=(t,n)=>g['bind'+name](t,handles[n]);
 }
 for(const k of ['1i','1f','3f'])api['glUniform'+k]=(n,...args)=>g['uniform'+k](handles[n],...args);
 for(const n of ['DrawArrays','DrawArraysInstanced','VertexAttribPointer','EnableVertexAttribArray','Enable','PixelStorei','TexParameteri','CheckFramebufferStatus']){
  api['gl'+n]=g[n[0].toLowerCase()+n.slice(1)].bind(g);
 }
 return {api,publish(){
  const error=g.getError();if(error)throw Error('WebGL 2 · 0x'+error.toString(16));
  const raw=new Uint8Array(w*h*4),pixels=new Uint8ClampedArray(raw.length);
  g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,raw);
  for(let y=0;y<h;y++)pixels.set(raw.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4);
  postMessage({w,h,pixels},[pixels.buffer]);
  g.getExtension('WEBGL_lose_context')?.loseContext();
 }};
}
