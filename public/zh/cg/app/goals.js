// Static lecture pages come from app/routes.js (scripts/build-cg-pages.mjs); section i is anchor #s{i}.
const guideLink=(n,i)=>(window.CG_ROUTES?.guide[n]||'guide.html#guide/'+n)+(i?(window.CG_ROUTES?'#s':'/')+i:'');
// Indices are one-based sections of the offline lecture reader.
const topics={
    a0:[[2,3],[3,2],[3,3]],
    a1:[[3,1],[3,3],[4,1],[4,2],[4,4],[5,1]],
    a2:[[5,3],[5,4],[6,3],[7,1]],
    a3:[[7,3],[8,1],[8,2],[9,1],[9,2],[10,1]],
    a4:[[11,1],[11,2],[6,3]],
    a5:[[13,1],[13,2]],
    a6:[[13,3],[14,1],[14,2]],
    a7:[[14,3],[15,2],[15,3],[16,1],[16,3],[16,4],[17,2]],
    a8:[[21,2],[22,1],[22,2],[22,3]],
    final:[[1,1],[1,2],[1,3]]
};
const a1Details={
    get_model_matrix:'根据传入的角度，构造绕 Z 轴旋转的 4 × 4 模型矩阵。',
    get_projection_matrix:'用垂直视场角、宽高比和近远裁剪距离构造透视投影矩阵。'
};
export const escapeText=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const icon=name=>'<i data-lucide="'+name+'"></i>';
const ext=(href,title)=>'<a class="link" target="_blank" rel="noopener" href="'+href+'">'+escapeText(title)+icon('arrow-up-right')+'</a>';
export function showGoals(c,l,tab,jump){
    const bar=document.querySelector('#goalTabs'),box=document.querySelector('#goals');
    const official=c.id==='games101-official', first=official&&l.id==='a1';
    const tabs=official?['作业目标','配套讲义','评分与提交']:['练习目标','配套讲义'];
    bar.innerHTML=tabs.map((name,i)=>'<button data-tab="'+i+'" class="'+(i===tab?'active':'')+'">'+name+'</button>').join('');
    if(l.url)bar.innerHTML+='<a target="_blank" rel="noopener" href="'+escapeText(l.url)+'">原题 '+icon('arrow-up-right')+'</a>';
    bar.querySelectorAll('button').forEach(b=>b.onclick=()=>{showGoals(c,l,+b.dataset.tab,jump);window.icons();});
    const tasks=l.tasks||[];
    let body='';
    const items=list=>{
        const multiple=new Set(list.map(t=>t.file)).size>1;
        return list.map((t,i)=>{
            const location=multiple?'<small>'+escapeText(t.file)+'</small>':'';
            const detail=first?a1Details[t.symbol]||t.detail:t.detail;
            return '<button class="task" data-task="'+tasks.indexOf(t)+'" title="'+escapeText(t.file)+'">'+
                '<span class="index">'+(i+1)+'</span><span>'+location+'<b>'+escapeText(t.symbol)+'</b>'+
                escapeText(detail)+'</span>'+icon('arrow-up-right')+'</button>';
        }).join('');
    };
    if(tab===0){
        body='<h1>'+escapeText(l.title)+'</h1><p>'+escapeText(first?'将三个固定顶点变换到屏幕空间，绘制可绕 Z 轴旋转的线框三角形。':l.task)+'</p>';
        let appendices='';
        for(const kind of ['沿用前次实现','必做','本地入口','框架已给','提高']){
            const group=tasks.filter(t=>t.kind===kind);
            if(!group.length)continue;
            const files=[...new Set(group.map(t=>t.file))];
            const head=kind+(files.length===1?' · '+files[0]:'');
            if(kind==='提高'||kind==='框架已给'){
                appendices+='<details><summary>'+escapeText(head)+'（'+group.length+'）</summary>'+items(group)+'</details>';
            }else body+='<h2>'+escapeText(head)+'</h2>'+items(group);
            if(kind==='必做'&&first)body+='<p>保留原三角形的三个顶点，沿用框架提供的 get_view_matrix()。</p>';
        }
        body+='<h2>验收标准</h2><p class="expect">'+escapeText(first?'0° 时应看到完整的线框三角形。切换到 20° 比较旋转，或在交互模式按 A / D 调整角度。':l.expect)+'</p>';
        body+=appendices;
        if(official)body+='<p>浏览器版按 C++17 编译项目的全部源文件。CMakeLists.txt 供对照原题，网页运行不会执行它。</p>';
        if(l.id==='a8')body+='<p>浏览器版用 Canvas 替代 CGL 窗口。薄荷色为欧拉法，珊瑚色为 Verlet。</p>';
        if(first)body+='<details><summary>为什么起始代码只画出一条横线？</summary><p>当前投影矩阵为单位矩阵时，透视除法的 w 仍为 1。画布只有 700 × 700，三个顶点落在 (1050, 350)、(350, 1050) 和 (−350, 350)，只能看到穿过画布的底边。</p>'+ext(guideLink(4,4),'第 4 讲 · 相似三角形与透视除法')+'</details>';
    }else if(tab===1){
        body='<h1>配套讲义</h1><p>'+escapeText(l.concept||l.task)+'</p>';
        const entries=topics[l.id]&&official?topics[l.id]:(c.id==='games101'?l.lectures:l.guideLectures||[]).map(n=>[n,0]);
        if(!official&&c.homepage)body+=ext(c.homepage,'课程原文 ↗');
        for(const [n,i] of entries){
            const g=window.LECTURE_READER.guides[n-1],s=g.sections[i-1];
            body+=ext(guideLink(n,i),'第 '+n+' 讲 · '+(s?s.title+'（第 '+s.pages.join('–')+' 页）':g.title));
        }
        body+=ext(window.CG_ROUTES?.hub||'guide.html','全部 22 讲');
        const lab=window.CG_ROUTES?.lab[c.id+'/'+l.id];if(lab)body+=ext(lab,'本实验说明页');
        for(const ref of l.refs||[]){const r=window.REFERENCE?.find(r=>r.id===ref);if(r)body+=ext(window.CG_ROUTES?.ref[ref]||'guide.html#ref/'+ref,r.title);}
    }else{
        body='<h1>评分与提交</h1><ul>'+l.rubric.map(t=>'<li>'+escapeText(t)+'</li>').join('')+'</ul><h2>提交内容</h2><p>'+escapeText(l.submission)+'</p>';
        if(l.url)body+=ext(l.url,'作业原文 · 第 '+l.pages+' 页');
    }
    box.innerHTML=body;box.scrollTop=0;
    box.querySelectorAll('[data-task]').forEach(button=>button.onclick=()=>jump(tasks[+button.dataset.task]));
}
