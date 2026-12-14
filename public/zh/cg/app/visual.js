export function drawGoal(canvas,angle=0){
    const ctx=canvas.getContext('2d');
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=window.devicePixelRatio||1;
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    ctx.scale(ratio,ratio);
    const bg=ctx.createRadialGradient(w*.5,h*.48,0,w*.5,h*.5,Math.max(w,h)*.65);
    bg.addColorStop(0,'#182034');bg.addColorStop(1,'#0c101a');
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    const cx=w/2,cy=h*(Number(angle)===0 ? .68 : .60),scale=Math.min(w*.34,h*.46);
    function line(a,b,color,width=1){
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
        ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    }
    const grid=scale/5;
    for(let x=cx%grid;x<w;x+=grid)line([x,0],[x,h],'#222b3e',.75);
    for(let y=cy%grid;y<h;y+=grid)line([0,y],[w,y],'#222b3e',.75);
    ctx.setLineDash([5,5]);
    line([cx,0],[cx,h],'#43516c');
    line([0,cy],[w,cy],'#43516c');
    ctx.setLineDash([]);
    const r=angle*Math.PI/180;
    const points=[[1,0],[0,1],[-1,0]].map(([x,y])=>[cx+scale*(x*Math.cos(r)-y*Math.sin(r)),cy-scale*(y*Math.cos(r)+x*Math.sin(r))]);
    const colors=['#72e4ed','#c2a5ff','#8296ff'];
    const fill=ctx.createLinearGradient(cx,cy-scale,cx,cy+scale*.2);
    fill.addColorStop(0,'#987dfa38');fill.addColorStop(1,'#3a7dc115');
    ctx.beginPath();points.forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    points.forEach((point,i)=>{
        const end=points[(i+1)%3],grad=ctx.createLinearGradient(...point,...end);
        grad.addColorStop(0,colors[i]);grad.addColorStop(1,colors[(i+1)%3]);
        ctx.shadowColor=colors[i]+'88';ctx.shadowBlur=9;
        line(point,end,grad,2);ctx.shadowBlur=0;
    });
    ctx.font='500 13px Krypton, monospace';
    points.forEach(([x,y],i)=>{
        ctx.fillStyle=colors[i];ctx.shadowColor=colors[i];ctx.shadowBlur=12;
        ctx.beginPath();ctx.arc(x,y,4.5,0,2*Math.PI);ctx.fill();ctx.shadowBlur=0;
        ctx.fillStyle='#fcfcff';ctx.beginPath();ctx.arc(x,y,2.3,0,2*Math.PI);ctx.fill();
        ctx.fillStyle=colors[i];ctx.textAlign='center';
        ctx.fillText(['v₀','v₁','v₂'][i],x+[16,0,-16][i],y+[16,-13,16][i]);
    });
    ctx.font='11px Krypton, monospace';
    for(const [dx,dy,color,name] of [[21,0,'#db8197','X'],[0,-21,'#68d6b3','Y'],[-11,11,'#7c9ff5','Z']]){
        const x=34,y=h-35;
        line([x,y],[x+dx,y+dy],color,1.6);ctx.fillStyle=color;
        ctx.fillText(name,x+dx*1.5,y+dy*1.5+4);
    }
}

export class Shader {
    constructor(canvas,stats){
        this.canvas=canvas;
        this.gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true});
        if(!this.gl)throw Error('浏览器无法建立 WebGL 2 上下文。请启用硬件加速。');
        this.stats=stats;
        this.mouse=[0,0,0,0];
        this.reset();
        this.sizes=new Float32Array(12);
        this.textures=Array.from({length:4},(_,i)=>{
            const g=this.gl;
            const texture=g.createTexture();
            g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,texture);
            g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
            g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
            this.sizes.set([1,1,1],i*3);return texture;
        });
        const position=e=>{
            const rect=canvas.getBoundingClientRect();
            return [(e.clientX-rect.left)*canvas.width/rect.width,(rect.bottom-e.clientY)*canvas.height/rect.height];
        };
        canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);this.mouse=[...position(e),...position(e)];};
        canvas.onpointermove=e=>{if(e.buttons)this.mouse.splice(0,2,...position(e));};
        canvas.onpointerup=()=>{this.mouse[2]=-Math.abs(this.mouse[2]);this.mouse[3]=-Math.abs(this.mouse[3]);};
    }
    async texture(index,file){
        const img=await createImageBitmap(file,{imageOrientation:'flipY'});
        const g=this.gl;
        g.activeTexture(g.TEXTURE0+index);g.bindTexture(g.TEXTURE_2D,this.textures[index]);
        g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);
        this.sizes.set([img.width,img.height,1],3*index);img.close();
        this.draw();
    }
    reset(){this.time=0;this.frame=0;this.last=performance.now();}
    compile(code){
        const g=this.gl;
        const program=g.createProgram();
        function attach(type,source){
            const shader=g.createShader(type);g.shaderSource(shader,source);g.compileShader(shader);
            const error=g.getShaderInfoLog(shader);
            const ok=g.getShaderParameter(shader,g.COMPILE_STATUS);
            if(ok)g.attachShader(program,shader);
            g.deleteShader(shader);
            if(!ok){g.deleteProgram(program);throw Error(error);}
        }
        attach(g.VERTEX_SHADER,`#version 300 es
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(2.*p-1.,0.,1.);
}`);
        attach(g.FRAGMENT_SHADER,`#version 300 es
precision highp float;
precision highp int;
uniform vec3 iResolution;
uniform float iTime,iTimeDelta,iFrameRate;
uniform vec4 iMouse,iDate;
uniform int iFrame;
uniform sampler2D iChannel0,iChannel1,iChannel2,iChannel3;
uniform vec3 iChannelResolution[4];
out vec4 outputColor;
#line 1
`+code+'\nvoid main(){mainImage(outputColor,gl_FragCoord.xy); }');
        g.linkProgram(program);
        if(!g.getProgramParameter(program,g.LINK_STATUS)){
            const message=g.getProgramInfoLog(program);g.deleteProgram(program);throw Error(message);
        }
        if(this.program)g.deleteProgram(this.program);
        this.program=program;this.uniforms={};
        g.useProgram(program);
        for(let i=0;i<4;i++)g.uniform1i(g.getUniformLocation(program,'iChannel'+i),i);
        this.draw();
    }
    play(value){
        this.playing=value;cancelAnimationFrame(this.raf);this.last=performance.now();
        const tick=()=>{this.draw();this.raf=requestAnimationFrame(tick);};
        if(value)tick();
    }
    draw(){
        if(!this.program||!this.canvas.clientWidth)return;
        const g=this.gl,c=this.canvas;
        const w=c.clientWidth,h=c.clientHeight;
        if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
        g.viewport(0,0,w,h);g.useProgram(this.program);
        const now=performance.now(),dt=this.playing?(now-this.last)/1000:0;
        this.last=now;this.time+=dt;
        const u=name=>this.uniforms[name]??=g.getUniformLocation(this.program,name);
        g.uniform3f(u('iResolution'),w,h,1);
        g.uniform1f(u('iTime'),this.time);g.uniform1f(u('iTimeDelta'),dt);
        g.uniform1f(u('iFrameRate'),dt?1/dt:0);g.uniform1i(u('iFrame'),this.frame++);
        g.uniform4fv(u('iMouse'),this.mouse);g.uniform3fv(u('iChannelResolution[0]'),this.sizes);
        const d=new Date();
        g.uniform4f(u('iDate'),d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours()*3600+d.getMinutes()*60+d.getSeconds()+d.getMilliseconds()/1000);
        g.drawArrays(g.TRIANGLES,0,3);
        this.mouse[3]=-Math.abs(this.mouse[3]);
        if(this.frame%8===1||!this.playing)this.stats(w+' × '+h+'  ·  '+this.time.toFixed(1)+' s');
    }
}
