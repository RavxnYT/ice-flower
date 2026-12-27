// A lower-detail projection of the same scene for devices without WebGL 2.
import {flower, field, frost, crystal, grains, dot, sub, random, mix, ease, clamp, TAU} from './geometry.js';
import {frame, pieces} from './motion.js';
import {lettering} from './lettering.js';

function place(basis,center,point) {
  return center.map((v,i)=>v+basis[i]*point[0]+basis[i+3]*point[1]+basis[i+6]*point[2]);
}

function polygon(c,points,color,edge) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++) c.lineTo(points[i][0],points[i][1]);
  c.closePath();
  c.fill();
  if(edge) { c.strokeStyle=edge; c.stroke(); }
}

function glow(c,x,y,r,color) {
  const fill=c.createRadialGradient(x,y,0,x,y,r);
  fill.addColorStop(0,color);
  fill.addColorStop(1,'transparent');
  c.fillStyle=fill;
  c.fillRect(x-r,y-r,2*r,2*r);
}

export class CanvasScene {
  constructor(canvas) {
    this.ctx=canvas.getContext('2d',{alpha:false});
    this.bloom=flower();
    this.gem=crystal();
    this.points=grains(this.bloom.mesh,this.gem.mesh,6500);
    this.field=field();
    this.branches=frost();
    this.ink=lettering();
    const r=random(14);
    this.snow=Array.from({length:1200},()=>[r(),r(),r()]);
  }

  resize(w,h) {
    const {canvas}=this.ctx;
    if(canvas.width!==w || canvas.height!==h){
      canvas.width=w;
      canvas.height=h;
    }
  }

  project(point,mirror=false) {
    const {EYE,CW_,CU,CV,TF,SHY,RES:[w,h]}=this.view;
    const p=sub(point,EYE);
    if(mirror) p[1]-=.04+2*point[1];
    const depth=dot(p,CW_), scale=h/(2*TF*depth);
    return [w/2+dot(p,CU)*scale,h*(1-SHY)/2-dot(p,CV)*scale,scale];
  }

  lake() {
    const c=this.ctx,{RES:[w,h],A,LP,WARM,REACH,RING,RA}=this.view;
    const horizon=this.project([0,0,-55])[1];
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#0c1531');
    sky.addColorStop(.45,'#1a3659');
    sky.addColorStop(1,'#060c1c');
    c.fillStyle=sky;
    c.fillRect(0,0,w,h);
    if(horizon>0){
      c.globalAlpha=A;
      for(let x=0;x<w;x+=3) {
        const a=x/h;
        const edge=horizon-h*(.17+.07*Math.sin(a*7+LP)+.02*Math.sin(16*a));
        const curtain=c.createLinearGradient(x,edge-h*(.15+.06*Math.cos(a*90)),x,edge+10);
        curtain.addColorStop(0,'transparent');
        curtain.addColorStop(.44,'#6780ff52');
        curtain.addColorStop(.93,'#4df3d579');
        curtain.addColorStop(1,'transparent');
        c.fillStyle=curtain;
        c.fillRect(x,0,3,edge+10);
      }
      c.globalAlpha=1;
      const rand=random(71);
      for(let i=0;i<2;i++){
        let prev=[-1,horizon];
        for(let x=0;x<=w+12;x+=12) {
          const ridge=horizon-h*(.065+.026*Math.sin(11*x/h+i)+.06*rand())*(1-.42*i);
          polygon(c,[prev,[x,ridge],[x,horizon],[prev[0],horizon]],i?'#1e3a5e':'#345477');
          prev=[x,ridge];
        }
      }
      const x=w*.535;
      polygon(c,[[x-12,horizon],[x-12,horizon-9],[x,horizon-19],[x+12,horizon-9],[x+12,horizon]],'#101a30');
      c.globalAlpha=clamp(WARM);
      glow(c,x,horizon-5,28,'#ffad62bd');
      c.fillStyle='#ffde9c';c.fillRect(x-3,horizon-9,6,7);
      c.globalAlpha=1;
    }
    const [x,y,r]=this.project([0,0,0]);
    glow(c,x,y,r*1.7,'#2569ac44');
    if(RA>0) {
      c.strokeStyle='rgba(127,225,255,'+RA+')';
      c.beginPath();c.ellipse(x,y,r*RING,r*RING*Math.abs(this.view.CW_[1]),0,0,TAU);c.stroke();
    }
    c.fillStyle='#78c7ff87';
    for(let i=0;i<this.branches.length && REACH>0;i+=8){
      const [a,b,t]=this.branches.slice(i,i+3);
      if(t>REACH) continue;
      const [px,py]=this.project([a,0,b]);
      c.fillRect(px,py,1,1);
    }
  }

  garden() {
    const c=this.ctx, f=this.field, t=this.view.T;
    for(let i=0;i<f.length;i+=8){
      if(t<=f[i+4] || t>=f[i+5]+1.5) continue;
      const [x,y,k]=this.project([f[i],0,f[i+1]]);
      const r=k*f[i+2]*ease(f[i+4],f[i+4]+1.5,t);
      if(x<-r || x>c.canvas.width+r) continue;
      c.globalAlpha=.68*(1-ease(f[i+5],f[i+5]+1.5,t));
      for(let j=-3;j<=3;j++) {
        const a=j*.44;
        const dx=r*Math.sin(a),dy=-r*.75*Math.cos(a);
        polygon(c,[[x,y],[x+dx*.7-r*.14,y+dy*.68],[x+dx,y+dy],[x+dx*.7+r*.14,y+dy*.68]],'#91ceff88','#b3edff55');
      }
      glow(c,x,y-r*.2,r*.35,'#ffd2af');
    }
    c.globalAlpha=1;
  }

  solids(mirror) {
    const c=this.ctx,v=this.view,eye=[...v.EYE];
    if(mirror) eye[1]=-.04-eye[1];
    const faces=[];
    const collect=(points,normal,color,edge,alpha)=>{
      if(alpha<=0 || dot(normal,sub(eye,points[0]))<=0) return;
      const pixels=points.map(p=>this.project(p,mirror));
      faces.push([pixels,color,edge,alpha]);
    };
    if(v.T<1.75 || v.T>14.15) {
      const m=this.gem.mesh;
      for(const {CENTER,SCALE,BASIS,SHARD} of pieces(v)){
        for(let i=0;i<m.length;i+=21){
          const n=place(BASIS,[0,0,0],m.slice(i+3,i+6));
          const points=[i,i+7,i+14].map(j=>place(BASIS,CENTER,SCALE.map((s,k)=>m[j+k]*s)));
          const alpha=SHARD && v.OPEN>=0?v.OPEN:1-ease(v.SOL-.1,v.SOL+.1,m[i+1]);
          collect(points,n,n[1]>.1?'#91cfff':'#3d7cbf','#c2f7ff',.74*alpha);
        }
      }
    }
    if(v.T>.72 && v.T<12) {
      const {mesh:m}=this.bloom;
      for(let i=0;i<m.length;i+=45) {
        const part=m[i+13], s=m[i+9];
        const alpha=ease(0,.13,v.GROW-m[i+11]-s)*(1-ease(0,.46,v.T-9.85-m[i+12]-.55*(1-s)));
        if(!alpha) continue;
        const mat=v.hinge.subarray(part*9,part*9+9);
        const n=place(mat,[0,0,0],m.slice(i+6,i+9));
        const points=[i,i+15,i+30].map(j=>place(mat,[0,0,0],m.slice(j,j+3)));
        const light=clamp(.44+.32*n[1]+.24*s+.08*Math.sin(i));
        collect(points,n,m[i+14]?'#ffd1a0':'hsl(208,85%,'+(32+54*light)+'%)','#d6f5ff46',.74*alpha);
      }
    }
    faces.sort((a,b)=>a[0][0][2]-b[0][0][2]);
    for(const [points,color,edge,alpha] of faces){
      c.globalAlpha=alpha*(mirror?v.MIR:1);
      polygon(c,points,color,edge);
    }
    c.globalAlpha=1;
    const [x,y,r]=this.project(v.HP,mirror);
    glow(c,x,y,r*.35,mirror?'#ffe1c44d':'#ffce9fbf');
  }

  scatter() {
    const c=this.ctx, {T,CR,CC}=this.view;
    if(T<9.8 || T>15.15) return;
    const data=this.points;
    c.fillStyle='#c7ebff';
    for(let i=0;i<data.length;i+=12){
      const age=T-data[i+3];
      if(age<0) continue;
      const s=ease(12+data[i+8]*.55,13.45+data[i+9]*1.6,T);
      const p=place(CR,CC,data.subarray(i+4,i+7));
      const pos=p.map((v,k)=>mix(data[i+k]+(data[i+k+8]-.5)*age*.14,v,s));
      const [x,y]=this.project(pos);
      c.globalAlpha=(1-ease(14,15.15,T))*data[i+10];
      c.fillRect(x,y,1.45,1.45);
    }
    c.globalAlpha=1;
  }

  drawName() {
    const c=this.ctx, {RES:[w,h],WRITE,MELT,WARM}=this.view;
    if(WRITE<=0 || MELT>=1) return;
    const scale=Math.min(w/1010,h/1580);
    c.save();
    c.translate(w*.5,h*.815);
    c.scale(scale,scale);
    const dots=new Path2D();
    for(let i=0;i<this.ink.length;i+=4) {
      if(this.ink[i+3]>WRITE) break;
      const x=this.ink[i]-540+MELT*Math.sin(i)*50;
      const y=this.ink[i+1]-1560-MELT*(110+65*Math.sin(i*84));
      const r=this.ink[i+2]*.24;
      dots.rect(x-r,y-r,2*r,2*r);
    }
    c.globalAlpha=(1-MELT)*ease(0,.1,WRITE);
    c.fillStyle=WARM>.35?'#ffe3d8':'#d6f2ff';
    c.shadowColor=c.fillStyle;c.shadowBlur=7;
    c.fill(dots);
    c.restore();
  }

  render(t) {
    const c=this.ctx, {width:w,height:h}=c.canvas;
    this.view=frame(t,this.bloom.parts,w,h);
    c.lineWidth=.7;
    this.lake();
    this.garden();
    this.solids(true);
    this.solids(false);
    this.scatter();
    this.drawName();
    c.fillStyle='#d7f1ff';
    for(const [x,y,k] of this.snow){
      c.globalAlpha=.2+.5*k;
      c.fillRect(x*w+8*Math.sin(this.view.LP+x*150),((y+this.view.LP/TAU)%1)*h,1+2*k**9,1+2*k**9);
    }
    c.globalAlpha=1;
  }
}
