import * as kit from './vendor.js';
import {drawGoal,Shader} from './visual.js';
import {showGoals,escapeText as esc,icon} from './goals.js';
const $=id=>document.getElementById(id);
const all=(q,root=document)=>[...root.querySelectorAll(q)];
const glyphs=Object.fromEntries(Object.entries(kit).filter(([,v])=>Array.isArray(v)));
window.icons=()=>kit.createIcons({icons:glyphs});
const prefs=localStorage;
const basename=name=>name.split('/').pop();
const clang=/\.(cpp|cc|cxx|hpp|h|c|frag|vert|glsl|inl|hh|hxx|ipp|tpp)$/i;
let courses,course,lesson,files={},revision,filename,opened=[],states=new Map(),view;
let dirty=new Set(),saving=Promise.resolve(),saveTimer,toastTimer,resultUrl,hasResult=false;
const offsets=new Map();
let loading=false,busy=false,shaderMode=false,shader,compileTimer,popout,showingTarget=false;
let lastDraft='',lastSource='';
function toast(message){
    $('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').hidden=true,3900);
}
function failure(e){toast(e.message||String(e));}
window.addEventListener('unhandledrejection',e=>{failure(e.reason);console.error(e.reason);});
import {api} from './storage.js';
const project=()=>({course:course.id,lesson:lesson.id,revision});
const mode=()=>lesson.modes?.[+$('mode').value]||{};
function status(message,cls=''){$('status').textContent=message;$('status').className=cls;}
function log(message){
    const pre=$('log');
    pre.append(document.createTextNode(message));
    if(pre.textContent.length>250000)pre.textContent=pre.textContent.slice(-180000);
    pre.scrollTop=pre.scrollHeight;
}
function diagnosticLinks(){
    const lines=$('log').textContent.split('\n');
    const frag=document.createDocumentFragment();
    for(const line of lines){
        const match=/(.+?\.(?:cpp|hpp|c|cc|cxx|h|hxx|inl)):(\d+)(?::(\d+))?:/i.exec(line);
        const name=match&&Object.keys(files).sort((a,b)=>b.length-a.length).find(n=>match[1].replaceAll('\\','/').endsWith(n));
        if(name){
            const link=document.createElement('span');link.className='jump';link.textContent=line;
            link.onclick=()=>gotoFile(name,+match[2],+match[3]||1);frag.append(link);
        }else frag.append(line);
        frag.append('\n');
    }
    $('log').replaceChildren(frag);
}
function font(weight,size){
    weight=Math.max(200,Math.min(800,+weight||500));size=Math.max(11,Math.min(25,+size||14));
    document.documentElement.style.setProperty('--weight',weight);
    document.documentElement.style.setProperty('--size',size+'px');
    prefs.rasterWeight=weight;prefs.rasterSize=size;
    $('fontInfo').textContent='Monaspace Krypton Var · '+weight;
    view?.requestMeasure();
}
function showModal(title,html){
    $('dialogTitle').textContent=title;$('dialogBody').innerHTML=html;
    window.icons();$('dialog').showModal();
}
function closeModal(){$('dialog').close();}
$('cancel').onclick=closeModal;
$('dialog').onclick=e=>{if(e.target===$('dialog'))closeModal();};
$('settings').onclick=$('fontInfo').onclick=()=>{
    showModal('编辑器设置','<p>Monaspace Krypton Var</p><label>字重 · 200 – 800<input id="weight" type="number" min="200" max="800" step="25" value="'+prefs.rasterWeight+'"></label><label>字号 · px<input id="size" type="number" min="11" max="25" value="'+prefs.rasterSize+'"></label><button id="defaultFont">恢复默认值</button>');
    $('weight').onchange=$('size').onchange=()=>font($('weight').value,$('size').value);
    $('defaultFont').onclick=()=>{font(500,14);$('weight').value=500;$('size').value=14;};
    $('dialogBody').insertAdjacentHTML('beforeend','<p>使用 Clang 22 在当前浏览器编译 C++17。首次运行按需加载约 29 MB。代码保存在此设备的浏览器中，清除网站数据会移除进度，请及时下载备份。</p><a target="_blank" href="about.html">浏览器版说明与来源</a>');
};
function download(url,name){
    const a=document.createElement('a');a.download=name;a.href=url;a.click();
}
$('download').onclick=()=>{
    const url=URL.createObjectURL(new Blob([view.state.doc.toString()],{type:'text/plain'}));
    download(url,basename(filename));setTimeout(()=>URL.revokeObjectURL(url),2000);
};
function markSaved(message,failed=false){
    $('saved').textContent=message;$('saved').classList.toggle('fail',failed);
}
function save(){
    clearTimeout(saveTimer);
    const perform=async()=>{
        if(shaderMode){
            const code=view.state.doc.toString();
            if(code!==lastDraft){await api('shader',{code});lastDraft=code;}
            if(code===view.state.doc.toString())markSaved('已保存');
            return;
        }
        if(!dirty.size)return;
        const updates=Object.fromEntries([...dirty].map(n=>[n,files[n]]));
        const response=await api('save',{...project(),files:updates});
        revision=response.revision;
        for(const [name,value] of Object.entries(updates))if(files[name]===value)dirty.delete(name);
        if(!dirty.size)markSaved('已保存');
        paintTabs();
    };
    saving=saving.catch(()=>{}).then(perform).catch(e=>{markSaved('保存失败',true);throw e;});
    return saving;
}
function onChange(update){
    if(update.selectionSet||update.docChanged)showPosition(update.state);
    if(!update.docChanged||loading)return;
    if(shaderMode){
        clearTimeout(compileTimer);compileTimer=setTimeout(compileShader,350);
    }else{
        files[filename]=update.state.doc.toString();dirty.add(filename);
        if(hasResult)$('result').textContent='上次结果';
        paintTabs();
    }
    markSaved('有未保存的更改');
    clearTimeout(saveTimer);saveTimer=setTimeout(()=>save().catch(failure),650);
}
function showPosition(state){
    const n=state.selection.main.head,line=state.doc.lineAt(n);
    $('position').textContent='行 '+line.number+'，列 '+(n-line.from+1);
}
const extensions=[kit.basicSetup,kit.oneDark,kit.keymap.of([kit.indentWithTab]),kit.EditorState.tabSize.of(4),kit.EditorView.updateListener.of(onChange)];
function fileState(name,content){
    return kit.EditorState.create({doc:content,extensions:clang.test(name)?[...extensions,kit.cpp()]:extensions});
}
function showFile(name){
    if(!(name in files))return toast('找不到 '+name+'，请检查文件是否已改名。');
    if(filename&&filename!==name){
        states.set(filename,view.state);
        offsets.set(filename,[view.scrollDOM.scrollLeft,view.scrollDOM.scrollTop]);
    }
    if(filename!==name){
        view.setState(states.get(name)||fileState(name,files[name]));
        const [x,y]=offsets.get(name)||[0,0];
        view.scrollDOM.scrollTo(x,y);
    }
    filename=name;
    if(!opened.includes(name))opened.push(name);
    paintTabs();showPosition(view.state);
    $('crumb').innerHTML='<span>'+esc(lesson.title)+'</span>'+icon('chevron-right')+'<span>'+esc(name)+'</span>';
    for(const btn of all('[data-file]',$('files'))){
        btn.classList.toggle('active',btn.dataset.file===name);
        if(btn.dataset.file===name){
            let parent=btn.closest('details');
            while(parent){parent.open=true;parent=parent.parentElement.closest('details');}
            btn.scrollIntoView({block:'nearest'});
        }
    }
    window.icons();
}
function gotoFile(name,line,col=1){
    if(!Object.hasOwn(files,name))return toast('找不到文件 '+name);
    showFile(name);
    const row=view.state.doc.line(Math.min(Math.max(1,line),view.state.doc.lines));
    const pos=Math.min(row.to,row.from+col-1);
    view.dispatch({selection:{anchor:pos},effects:kit.EditorView.scrollIntoView(pos,{y:'center'})});
    view.focus();
}
function jump(t,initial=false){
    if(!Object.hasOwn(files,t.file))return toast('找不到 '+t.file);
    showFile(t.file);
    const text=view.state.doc.toString();
    let pos=text.indexOf(t.anchor);
    if(pos<0)pos=text.indexOf(t.symbol.split('::').pop());
    if(pos<0){if(!initial)toast('原始函数标记已更改，已打开对应文件。');return;}
    view.dispatch({selection:{anchor:pos},effects:kit.EditorView.scrollIntoView(pos,{y:initial?'start':'center',yMargin:initial?12:10})});
    if(!initial)view.focus();
}
function fileIcon(name){
    let [type,text]=['','C++'];
    if(/\.h/i.test(name))[type,text]=['header','H'];
    if(/cmake/i.test(name))[type,text]=['cm','▲'];
    if(/\.md$/i.test(name))[type,text]=['md','M↓'];
    if(/\.frag$/i.test(name))[type,text]=['header','GL'];
    return '<span class="fileIcon '+type+'">'+text+'</span>';
}
function paintTabs(){
    $('filesTabs').innerHTML=opened.map((n,i)=>'<div class="tab '+(n===filename?'active':'')+'" data-index="'+i+'" title="'+esc(n)+'">'+fileIcon(n)+esc(basename(n))+(dirty.has(n)?' •':'')+(opened.length>1?'<button title="关闭标签">'+icon('x')+'</button>':'<span style="width:8px"></span>')+'</div>').join('');
    all('.tab').forEach(tab=>{
        const index=+tab.dataset.index;
        tab.onclick=e=>{
            if(e.target.closest('button')){
                const name=opened.splice(index,1)[0];
                if(name===filename)showFile(opened[Math.min(index,opened.length-1)]);
                else paintTabs();
            }else if(!shaderMode)showFile(opened[index]);
        };
    });
    $('filesTabs').querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'});
    if(opened.length>1)window.icons();
}
function tree(){
    const parents=new Map([['',$('files')]]);
    $('files').replaceChildren();
    const rank=n=>n==='main.cpp'?0:n.includes('/')?1:/\.(cpp|cxx|hpp|h)$/i.test(n)?2:3;
    for(const name of Object.keys(files).sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b))){
        const parts=name.split('/');parts.pop();
        let dir='';
        for(const part of parts){
            const next=dir+part+'/';
            if(!parents.has(next)){
                const d=document.createElement('details');d.open=part!=='CGL';
                d.innerHTML='<summary>'+icon('chevron-down')+esc(part)+'</summary><div></div>';
                parents.get(dir).append(d);parents.set(next,d.lastElementChild);
            }
            dir=next;
        }
        const b=document.createElement('button');b.dataset.file=name;b.title=name;
        b.innerHTML=fileIcon(name)+'<span>'+esc(basename(name))+'</span>';
        b.onclick=()=>{showFile(name);document.body.classList.remove('drawer');};
        parents.get(dir).append(b);
    }
}
function lessonList(){
    $('course').value=course.id;
    $('lessonGroup').querySelector('button').innerHTML=icon('chevron-down')+(course.id==='games101-official'?'课程作业':'实验目录');
    $('lessons').innerHTML=course.lessons.map((l,i)=>{
        const number=course.id==='games101-official'?(i===9?'FP':String(i).padStart(2,'0')):String(i+1).padStart(2,'0');
        const title=l.title.split(' · ').at(-1);
        return '<button title="'+esc(l.title)+'" class="'+(l===lesson?'active':'')+'"><span class="num">'+number+'</span><span>'+esc(title)+'</span></button>';
    }).join('');
    all('button',$('lessons')).forEach((b,i)=>b.onclick=()=>load(course,course.lessons[i]));
}
function setBusy(value){
    busy=value;
    for(const id of ['course','mode','add','more','local','shader','workbench'])$(id).disabled=value||loading;
    for(const b of all('button',$('lessons')))b.disabled=value||loading;
    $('run').disabled=loading;
    $('run').classList.toggle('stop',busy);
    $('run').innerHTML=busy?icon('square')+'<b>停止</b>':icon('play')+'<b>'+(shaderMode?'重新编译':'编译运行')+'</b><kbd>F5</kbd>';
    window.icons();
}
function refreshGoals(){
    showGoals(course,lesson,0,t=>jump(t));
}
async function load(c,l){
    if(busy||loading)return;
    loading=true;setBusy(false);
    view.contentDOM.inert=true;
    try{
        if(filename)await save();
        clearTimeout(compileTimer);
        const data=await api('open',{course:c.id,lesson:l.id});
        shader?.play(false);shaderMode=false;
        document.body.classList.remove('shader','drawer','expanded');
        $('workbench').classList.add('active');$('shader').classList.remove('active');
        course=c;lesson=l;files=data.files;revision=data.revision;
        dirty.clear();states.clear();offsets.clear();opened=[];filename='';
        lessonList();tree();
        const start=l.projectFocus||basename(l.file);
        const name=Object.hasOwn(files,start)?start:Object.keys(files)[0];
        showFile(name);
        const initial=l.tasks?.find(t=>t.file===name&&t.kind==='必做')||l.tasks?.find(t=>t.file===name);
        if(initial)jump(initial,true);
        $('mode').innerHTML=(l.modes||[]).map((m,i)=>'<option value="'+i+'">'+esc(m.name)+'</option>').join('');
        $('modeWrap').hidden=!(l.modes?.length>1);
        $('buildType').textContent='Clang 22  ·  WebAssembly';
        $('log').replaceChildren();status('就绪');markSaved('已保存');
        $('stdin').hidden=true;$('stdin').value='';$('hint').hidden=true;$('controls').hidden=true;
        log('[工程] '+l.title+'  ·  C++17 / WebAssembly\n');
        log('按 F5 在浏览器编译整个项目。首次运行加载约 29 MB。\n');
        if(l.id==='a8')log('薄荷色为欧拉法，珊瑚色为 Verlet。起始代码尚未生成质点。\n');
        if(c.id==='learnopengl')log('通过 WebGL 2 执行本课用到的 OpenGL 接口。\n');
        refreshGoals();clearResult();
        prefs.rasterCourse=c.id;prefs.rasterLesson=l.id;
        document.title=l.title+' · 像素工坊';
    }finally{view.contentDOM.inert=false;loading=false;setBusy(false);if(course)$('course').value=course.id;}
}
function clearResult(){
    hasResult=false;resultUrl='';$('hint').hidden=true;
    $('target').disabled=!lesson.preview;$('result').textContent='运行结果';
    $('switch').hidden=!lesson.preview;
    display(!!lesson.preview);
}
function display(target){
    showingTarget=target;
    if(lesson.id==='a1')$('hint').hidden=true;
    for(const id of ['diagram','screen','gl','empty'])$(id).hidden=true;
    $('dims').textContent='';
    $('target').classList.toggle('active',target);$('result').classList.toggle('active',!target);
    $('grab').disabled=false;
    $('controls').hidden=target||!busy||!mode().live;
    if(shaderMode){$('gl').hidden=false;return;}
    if(target&&lesson.id==='a1'&&course.id==='games101-official'){
        $('diagram').hidden=false;drawGoal($('diagram'),mode().args?.[1]||0);
        $('dims').textContent='700 × 700';return;
    }
    if(target||resultUrl){
        const screen=$('screen');
        screen.hidden=false;
        screen.onload=()=>{
            if(!screen.hidden)$('dims').textContent=screen.naturalWidth+' × '+screen.naturalHeight;
            if(!target&&!showingTarget&&!screen.hidden&&lesson.id==='a1'&&!mode().live)inspectLine(screen);
        };
        screen.src=resultUrl;
    }else{
        $('empty').hidden=false;$('grab').disabled=true;
        $('empty').textContent=busy?'等待程序输出…':lesson.id==='a0'?'此作业的结果显示在「构建与输出」中。':'按 F5 运行，查看代码生成的图像';
    }
}
function inspectLine(image){
    if(image.naturalWidth!==700||image.naturalHeight!==700)return;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=700;
    const g=canvas.getContext('2d');g.drawImage(image,0,0);
    const rgba=g.getImageData(0,0,700,700).data;
    let min=700,max=0;
    for(let i=0;i<rgba.length;i+=4)if(rgba[i]||rgba[i+1]||rgba[i+2]){
        const row=Math.floor(i/2800);min=Math.min(min,row);max=Math.max(max,row);
    }
    if(min===max){
        $('hint').hidden=false;
        $('hint').innerHTML='只有一行像素被点亮。检查投影后的 x、y 是否落在 [−1, 1]。 <button>定位投影函数 ↗</button>';
        $('hint').querySelector('button').onclick=()=>jump(lesson.tasks.find(t=>t.symbol==='get_projection_matrix'));
    }
}
$('mode').onchange=clearResult;
$('target').onclick=()=>display(true);$('result').onclick=()=>display(false);
$('full').onclick=()=>document.body.classList.toggle('expanded');
new ResizeObserver(()=>{
    if(!$('diagram').hidden)drawGoal($('diagram'),Number(mode().args?.[1]||0));
    if(shaderMode)shader?.draw();
}).observe($('stage'));
$('grab').onclick=()=>{
    if(!$('screen').hidden)download($('screen').src,showingTarget?'target.png':lesson.id+'.png');
    else download($(shaderMode?'gl':'diagram').toDataURL(),'preview.png');
};
$('detach').onclick=()=>{
    popout=window.open('','rasterPreview','width=800,height=720');
    if(!popout)return toast('请允许浏览器打开预览窗口。');
    const doc=popout.document;
    doc.title='渲染预览 · 像素工坊';
    doc.body.style='background:#0c0f16;color:#bbc3d6;display:grid;place-items:center;margin:0;height:100vh';
    const canvas=doc.createElement('canvas');canvas.style='max-width:100%;max-height:100vh';
    doc.body.replaceChildren(canvas);
    const update=()=>{
        if(!popout||popout.closed||!canvas.isConnected)return;
        const src=['gl','diagram','screen'].map($).find(x=>!x.hidden);
        const width=src?.naturalWidth||src?.width,height=src?.naturalHeight||src?.height;
        if(width&&height){
            canvas.width=width;canvas.height=height;canvas.getContext('2d').drawImage(src,0,0);
        }
        setTimeout(update,shaderMode?32:160);
    };
    canvas.onclick=e=>pointInput(e,canvas);
    popout.onkeydown=keys;update();
};
function sendLine(line){if(busy&&mode().live)compiler?.postMessage({line});}
function pointInput(e,el){
    if(!busy||lesson.id!=='a4'||showingTarget)return;
    const r=el.getBoundingClientRect();
    const x=Math.floor((e.clientX-r.left)*700/r.width),y=Math.floor((e.clientY-r.top)*700/r.height);
    sendLine(x+' '+y);
}
$('screen').onclick=e=>pointInput(e,$('screen'));
$('inputToggle').onclick=()=>{if(shaderMode||busy)return;$('stdin').hidden=!$('stdin').hidden;if(!$('stdin').hidden)$('stdin').focus();};
function controls(){
    const holder=$('controls');holder.innerHTML='';
    if(lesson.id==='a1'){
        holder.innerHTML='<button>A 逆时针</button><button>D 顺时针</button><button>Esc 退出</button>';
        all('button',holder).forEach((b,i)=>b.onclick=()=>sendLine(['a','d','Escape'][i]));
    }else if(lesson.id==='a4'){
        $('hint').hidden=false;
        $('hint').textContent='在画布上依次点击四个控制点，第四次点击后生成曲线。';
        holder.hidden=true;
        return;
    }
    else holder.textContent='模拟运行中';
    holder.hidden=!mode().live;
}
function handleEvent(event){
    if(event.log)log(event.log);
    if(event.phase==='running'){
        status('运行中','success');$('stdin').hidden=true;
        if(mode().live){display(false);controls();$('stage').focus({preventScroll:true});}
    }
    if(event.frame){
        hasResult=true;resultUrl=event.frame;
        $('result').textContent=lastSource===JSON.stringify(files)?'运行结果':'上次结果';
        if(!showingTarget||!mode().live)display(false);
    }
    if(event.error)throw Error(event.error);
    if(event.done){
        status('运行完成','success');
        if(!event.hasImage){display(false);$('empty').textContent='程序已结束，数值输出见控制台。';}
    }
}
let compiler,stopWorker,uses=0;
function destroy(){compiler?.terminate();compiler=null;uses=0;}
function execute(){
 if(uses>=12)destroy();
 compiler??=new Worker('cc/worker.js');
 uses++;
 const started=performance.now();
 return new Promise((resolve,reject)=>{
    function finish(err){
        clearTimeout(timer);
        compiler.onmessage=null;
        compiler.onerror=null;
        if(err&&!err.message.includes('编译或链接未通过')||mode().live)destroy();
        stopWorker=null;
        if(err)reject(err);else resolve();
    }
    const timer=setTimeout(()=>finish(Error('运行超过 5 分钟，已停止。可调低图像分辨率或采样率后重试。')),300000);
    stopWorker=()=>finish(Error('已停止'));
    compiler.onerror=e=>finish(Error(e.message||'加载编译器失败，请刷新页面重试。'));
    compiler.onmessage=({data})=>{
        try{
            if(data.pixels){
                const canvas=document.createElement('canvas');canvas.width=data.w;canvas.height=data.h;
                canvas.getContext('2d').putImageData(new ImageData(data.pixels,data.w,data.h),0,0);
                data.frame=canvas.toDataURL('image/png');
                if(mode().live)clearTimeout(timer);
            }
            handleEvent(data);
            if(data.done){
                log('\n[完成] '+((performance.now()-started)/1000).toFixed(2)+' s\n');
                finish();
            }
        }catch(e){finish(e);}
    };
    compiler.postMessage({files,lesson,mode:mode(),stdin:document.getElementById('stdin').value});
 });
}


async function run(){
    if(loading)return;
    if(busy){stopWorker?.();return;}
    if(shaderMode){clearTimeout(compileTimer);compileShader();await save();return;}
    setBusy(true);$('terminal').classList.remove('folded');$('log').replaceChildren();
    $('hint').hidden=true;status('编译中…');
    try{
        await save();
        lastSource=JSON.stringify(files);
        resultUrl='';hasResult=false;$('result').textContent='运行结果';display(false);
        await execute();
    }catch(e){
        const stopped=e.message==='已停止';
        status(stopped?'已停止':'运行失败',stopped?'':'fail');log('\n'+e.message+'\n');diagnosticLinks();
        if(!$('empty').hidden)$('empty').textContent=stopped?'本次运行已停止':'请查看下方编译或运行日志。';
    }finally{
        if(lesson.id==='a4')$('hint').hidden=true;
        setBusy(false);$('controls').hidden=true;$('stdin').hidden=true;
        $('log').scrollTop=$('log').scrollHeight;
    }
}
$('run').onclick=run;
$('save').onclick=async()=>{await save();toast('代码已保存');};
$('course').onchange=()=>{
    const c=courses.find(x=>x.id===$('course').value);
    load(c,c.lessons.find(l=>l.id===c.initial)||c.lessons[0]);
};
$('sideToggle').onclick=()=>document.body.classList.toggle('drawer');
$('clear').onclick=()=>$('log').replaceChildren();
$('fold').onclick=$('toggleLog').onclick=()=>$('terminal').classList.toggle('folded');
for(const b of all('.heading'))b.onclick=()=>b.closest('.sidegroup').classList.toggle('closed');
function keys(e){
    if($('dialog').open)return;
    if(e.key==='F5'){e.preventDefault();if(!busy)run();return;}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();$('save').click();return;}
    if(e.key==='Escape'&&document.body.classList.contains('expanded')){document.body.classList.remove('expanded');return;}
    if(busy&&mode().live&&!e.ctrlKey&&!e.metaKey&&!e.target.closest?.('.cm-editor,input')){
        if(e.key==='Escape'||['a','d'].includes(e.key.toLowerCase()))sendLine(e.key==='Escape'?'Escape':e.key.toLowerCase());
    }
}
window.addEventListener('keydown',keys,true);
window.addEventListener('beforeunload',e=>{
    if(dirty.size||busy||shaderMode&&view.state.doc.toString()!==lastDraft){e.preventDefault();e.returnValue=true;}
});
function split(id,property,measure,min,max){
    const bar=$(id);
    bar.onpointerdown=e=>{
        e.preventDefault();bar.setPointerCapture(e.pointerId);bar.classList.add('drag');
        bar.onpointermove=ev=>{
            const value=Math.max(min,Math.min(max(),measure(ev)));
            document.documentElement.style.setProperty(property,value+'px');
        };
        bar.onlostpointercapture=()=>{bar.classList.remove('drag');bar.onpointermove=null;};
    };
    bar.ondblclick=()=>document.documentElement.style.removeProperty(property);
}
split('sideSplit','--side',e=>e.clientX,175,()=>320);
split('rightSplit','--right',e=>innerWidth-e.clientX,325,()=>innerWidth-$('sidebar').offsetWidth-330);
split('taskSplit','--view',e=>e.clientY-$('right').getBoundingClientRect().top,150,()=>$('right').clientHeight-125);
split('logSplit','--log',e=>$('center').getBoundingClientRect().bottom-e.clientY,72,()=>$('center').clientHeight-220);

function fileForm(rename){
    showModal(rename?'重命名文件':'新建文件','<input id="path" placeholder="例如 src/lighting.cpp" value="'+(rename?esc(filename):'')+'"><p>'+('可以用 / 创建子文件夹。所有 .cpp、.cc 和 .cxx 文件一起编译。')+'</p><button class="primary" id="ok">确定</button>');
    $('path').focus();
    $('path').onkeydown=e=>{if(e.key==='Enter')$('ok').click();};
    $('ok').onclick=async()=>{
        const name=$('path').value.trim().replaceAll('\\','/');
        if(!name||Object.keys(files).some(f=>f.toLowerCase()===name.toLowerCase()))return toast('请输入尚未使用的文件名');
        await save();
        if(rename)await manage(name);
        else{
            const response=await api('save',{...project(),files:{[name]:''}});
            revision=response.revision;files[name]='';tree();showFile(name);
        }
        closeModal();
    };
}
async function manage(to){
    const result=await api('manage',{...project(),name:filename,to});
    states.clear();opened=opened.filter(x=>x!==filename);filename='';
    files=result.files;revision=result.revision;tree();
    showFile(to||opened.at(-1)||Object.keys(files)[0]);closeModal();
}
$('add').onclick=()=>fileForm(false);
$('more').onclick=()=>{
    showModal('项目文件 · '+filename,'<button id="rename">'+icon('pencil')+'重命名当前文件</button><button id="remove">'+icon('trash-2')+'移出当前文件</button><button id="folder">'+icon('folder')+'导出项目源码</button>');
    $('rename').onclick=()=>fileForm(true);
    $('folder').onclick=async()=>{await save();const {zipSync,strToU8}=await import('./zip.js');
        const bytes=zipSync(Object.fromEntries(Object.entries(files).map(([n,s])=>[n,strToU8(s)])));
        const url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));download(url,lesson.id+'.zip');setTimeout(()=>URL.revokeObjectURL(url),3000);closeModal();};
    $('remove').onclick=async()=>{if(confirm('将 '+filename+' 从浏览器项目中删除？')){await save();await manage(null);}};
};
$('local').onclick=()=>{
    showModal('打开本地项目','<p>在浏览器中建立独立副本，自动编译目录中的 C++ 源文件。支持 .cpp、.cc、.cxx 及配套头文件。</p><button id="scratch">'+icon('code-xml')+'自由编程</button><button id="chooseDir">'+icon('folder-open')+'导入项目文件夹</button><button id="chooseFile">'+icon('file-plus-2')+'导入源文件与头文件</button>');
    $('scratch').onclick=()=>{closeModal();const c=courses.find(c=>c.id==='local');load(c,c.lessons[0]);};
    $('chooseDir').onclick=()=>$('importDir').click();
    $('chooseFile').onclick=()=>$('importFile').click();
};
async function importFiles(event){
    const selected=[...event.target.files];event.target.value='';
    if(!selected.length)return;
    if(shaderMode){
        const code=await selected[0].text();
        view.dispatch({changes:{from:0,to:view.state.doc.length,insert:code}});return;
    }
    const data=Object.create(null);
    for(const file of selected){
        const name=file.webkitRelativePath?file.webkitRelativePath.split('/').slice(1).join('/'):file.name;
        if(!/\.(cpp|cc|cxx|h|hpp|hh|inl|hxx|ipp|tpp)$/i.test(name)||/(^|\/)(build|out|cmake-build-[^/]*|\.[^/]+)\//.test(name))continue;
        data[name]=await file.text();
    }
    const start=Object.keys(data).find(x=>/(^|\/)main.cpp$/i.test(x))||Object.keys(data).find(x=>/\.(cpp|cc|cxx)$/i.test(x));
    if(!start)return toast('请选择至少一个 C++ 源文件。');
    await save();
    const title=selected[0].webkitRelativePath.split('/')[0]||selected[0].name;
    const l=await api('import',{title,files:data,start});
    const c=courses.find(c=>c.id==='local');c.lessons.push(l);closeModal();await load(c,l);
}
$('importFile').onchange=$('importDir').onchange=importFiles;
function compileShader(){
    if(!shaderMode)return;
    $('log').replaceChildren();
    try{
        if(!shader)shader=new Shader($('gl'),s=>$('dims').textContent=s);
        shader.compile(view.state.doc.toString());
        status('编译通过','success');log('WebGL 2  ·  GLSL ES 3.00\nmainImage 编译并链接成功。');
        if($('pause').dataset.paused!=='1')shader.play(true);
    }catch(e){
        status('编译失败','fail');log(e.message);$('terminal').classList.remove('folded');
    }
}
$('shader').onclick=async()=>{
    if(shaderMode||busy||loading)return;
    let source;
    loading=true;setBusy(false);view.contentDOM.inert=true;
    try{
        await save();
        source=await api('shader');
    }finally{loading=false;view.contentDOM.inert=false;setBusy(false);}
    shaderMode=true;lastDraft=source.code;
    states.clear();opened=['playground.frag'];filename=opened[0];
    view.setState(fileState(filename,lastDraft));view.scrollDOM.scrollTo(0,0);paintTabs();showPosition(view.state);
    document.body.classList.add('shader');document.body.classList.remove('expanded','drawer');
    $('shader').classList.add('active');$('workbench').classList.remove('active');
    $('modeWrap').hidden=true;$('switch').hidden=true;$('hint').hidden=true;
    $('crumb').textContent='GLSL 实验室   /   Image   /   mainImage';
    $('buildType').textContent='WebGL 2  ·  GLSL ES 3.00';
    document.title='GLSL 实验室 · 像素工坊';
    let tools=$('shaderFiles');
    if(!tools){tools=document.createElement('div');tools.id='shaderFiles';$('sidebar').prepend(tools);}
    tools.innerHTML='<button id="openFrag">'+icon('folder-open')+'打开着色器</button><button id="pause">'+icon('pause')+'暂停</button><button id="resetTime">'+icon('rotate-ccw')+'时间归零</button><h3>纹理输入</h3>'+[0,1,2,3].map(i=>'<label>iChannel'+i+'</label><input type="file" accept="image/*" data-channel="'+i+'">').join('');
    $('openFrag').onclick=()=>$('importFile').click();
    $('pause').onclick=()=>{
        if(!shader)return;
        shader.play(!shader.playing);$('pause').dataset.paused=shader.playing?'0':'1';
        $('pause').innerHTML=shader.playing?icon('pause')+'暂停':icon('play')+'继续';window.icons();
    };
    $('resetTime').onclick=()=>{shader?.reset();shader?.draw();};
    for(const input of all('[data-channel]'))input.onchange=()=>{if(input.files[0])shader?.texture(+input.dataset.channel,input.files[0]);};
    $('goalTabs').innerHTML='<button class="active">着色器输入</button><a href="ref/glsl-live.html" target="_blank">语法与输入 ↗</a>';
    $('goals').innerHTML='<p>修改 mainImage 后自动编译。按住鼠标在画布内拖动，观察 iMouse 的变化。</p><p>iResolution 为画布像素尺寸，iTime 以秒计时，iFrame 记录帧数。左侧可绑定四张纹理，使用 texture(iChannel0, uv) 读取颜色。</p>';
    display(false);setBusy(false);compileShader();
};
$('workbench').onclick=()=>{if(shaderMode)load(course,lesson);};
async function init(){
    font(prefs.rasterWeight,prefs.rasterSize);
    view=new kit.EditorView({state:fileState('main.cpp',''),parent:$('editor')});
    const [list,reading]=await Promise.all([api('catalog'),fetch('app/reading.json').then(r=>r.json())]);
    const ordered=['games101-official','games101','rtweekend','learnopengl','local'];
    const rank=c=>ordered.includes(c.id)?ordered.indexOf(c.id):100;
    courses=list.sort((a,b)=>rank(a)-rank(b));
    for(const c of courses)for(const l of c.lessons)Object.assign(l,reading[c.id]?.[l.id]||{});
    $('course').innerHTML=courses.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.id==='games101-official'?'GAMES101':c.title)+'</option>').join('');
    // Deep links from the static lab pages: /zh/cg/?course=<id>&lesson=<id>
    const query=new URLSearchParams(location.search),wanted=courses.find(x=>x.id===query.get('course'));
    const pick=wanted||courses.find(x=>x.id===prefs.rasterCourse)||courses[0];
    const initial=(wanted&&pick.lessons.find(x=>x.id===query.get('lesson')))||pick.lessons.find(x=>x.id===prefs.rasterLesson)||pick.lessons.find(x=>x.id===pick.initial)||pick.lessons[0];
    if(wanted)history.replaceState(null,'',location.pathname+location.hash);
    await load(pick,initial);
}
init().catch(e=>{failure(e);$('network').textContent='加载失败';console.error(e);});
