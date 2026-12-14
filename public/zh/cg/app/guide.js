const {guides,references}=window.LECTURE_READER;
const refs=window.REFERENCE;
const $=q=>document.querySelector(q),article=$('article');
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const link=(url,label)=>'<a target="_blank" rel="noopener" href="'+url+'">'+esc(label)+' ↗</a>';
const route=()=>location.hash.slice(1).split('/');
function menu(){
 const keyword=$('#q').value.trim().toLowerCase(), [kind,id]=route();
 const entries=(items,key)=>items.filter(x=>JSON.stringify(x).toLowerCase().includes(keyword)).map(x=>{
  const v=x.n||x.id;
  return '<a class="'+(key===kind&&v==id?'active':'')+'" href="#'+key+'/'+v+'">'+(x.n?String(x.n).padStart(2,'0')+'　':'')+esc(x.title)+'</a>';
 }).join('');
 $('nav').innerHTML='<h3>GAMES101 · 22 讲</h3>'+entries(guides,'guide')+'<h3>数学、图形学与 API</h3>'+entries(refs,'ref');
}
const paragraph=v=>(Array.isArray(v)?v:[v]).filter(Boolean).map(t=>'<p>'+esc(t)+'</p>').join('');
function section(s,index){
 const sources=(s.refs||[]).map(k=>references[k]).filter(Boolean);
 return '<section id="s'+index+'">'+(s.pages?'<small>原讲义 · 第 '+s.pages.join('–')+' 页</small>':'')+
 '<h2>'+esc(s.title)+'</h2>'+paragraph(s.body||s.text)+(s.formula||s.code?'<pre>'+esc(s.formula||s.code)+'</pre>':'')+
 sources.map(r=>r.url?link(r.url,r.book+' · '+r.section):esc(r.book)).join(' ')+'</section>';
}
function display(){
 const [kind,id,n]=route();
 menu();$('aside').classList.remove('open');
 const g=kind==='guide'&&guides.find(x=>x.n==id),r=kind==='ref'&&refs.find(x=>x.id===id);
 if(g){
  article.innerHTML='<small>GAMES101　/　第 '+g.n+' 讲</small><h1>'+esc(g.title)+'</h1>'+paragraph(g.lead)+
    link('https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_'+String(g.n).padStart(2,'0')+'.pdf'+(g.sections[n-1]?'#page='+g.sections[n-1].pages[0]:''),'打开原课件')+
    g.sections.map((s,i)=>section(s,i+1)).join('')+
    [g.example,g.supplement,g.check].filter(Boolean).map((s,i)=>section(s,i+100)).join('')+
    (g.n<22?'<a href="#guide/'+(g.n+1)+'">下一讲　'+esc(guides[g.n].title)+' →</a>':'');
 }else if(r){
  article.innerHTML='<small>'+esc(r.group)+'</small><h1>'+esc(r.title)+'</h1>'+paragraph(r.summary)+r.sections.map(section).join('')+
  r.sources.filter(x=>x.url.startsWith('https://')).map(x=>link(x.url,x.title)).join('　');
 }else if(kind==='about'){
  article.innerHTML='<small>像素工坊　/　使用说明</small><h1>在浏览器运行 C++ 与 GLSL</h1>'+
  '<p>按 F5 在当前设备编译整个项目。首次运行加载约 29 MB 的 Clang、LLD 和标准库，复杂项目可能需要几分钟。可随时点击停止。修改代码后会复用未改动的编译结果。</p>'+
  '<section><h2>浏览器版的范围</h2><p>使用 C++17 和 WebAssembly。编译项目中的 .cpp、.cc 与 .cxx 文件。需要标准输入时，在构建栏提前填写。系统窗口、线程及自定义 CMake 构建脚本不在支持范围内。Eigen 和 GLM 按需加载。课程中的图像读写、鼠标和 OpenGL 调用通过作业所需的兼容接口接入 Canvas 和 WebGL 2，桌面库的完整 API 仍需原生环境。</p><p>项目自动保存在当前浏览器的 IndexedDB。清理网站数据会移除进度，请从项目菜单导出源码备份。未上传本地项目或练习记录。按原题正式提交前请将算法移回原框架并自行验证。</p></section>'+
  '<section><h2>课程与来源</h2><p>本工具为独立学习项目。GAMES101 作业框架来自课程组，已为浏览器适配。讲义导读为学习笔记，页码指向原课件。作业要求请以原题及勘误为准。</p>'+
  link('https://games-cn.org/forums/topic/allhw/','GAMES101 作业与勘误')+link('https://raytracing.github.io/','Ray Tracing in One Weekend')+link('https://learnopengl.com/','LearnOpenGL')+link('licenses.txt','依赖与许可')+'</section>';
 }else{
  article.innerHTML='<small>学习路径　/　图形学基础</small><h1>从顶点到像素</h1><p>选择一讲阅读原理、例题与自测。课程页码对应 GAMES101 原始课件。也可以从工作台的「配套讲义」直接进入当前作业的小节。</p>'+
   guides.map(g=>'<section><h2><a style="font-size:20px" href="#guide/'+g.n+'">'+String(g.n).padStart(2,'0')+'　'+esc(g.title)+'</a></h2>'+paragraph(g.lead)+'</section>').join('');
 }
 document.title=$('h1').textContent+' · 图形学文档中心';
 window.scrollTo(0,0);
 if(n&&/^\d+$/.test(n))$('#s'+n)?.scrollIntoView();
}
$('#q').oninput=menu;$('button').onclick=()=>$('aside').classList.toggle('open');
$('nav').onclick=()=>$('aside').classList.remove('open');
window.onhashchange=display;display();
