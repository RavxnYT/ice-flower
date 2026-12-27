// All distances are in lake coordinates. The ice surface is at y = -.02.
export const TAU = 2 * Math.PI;
export const add = (a,b) => a.map((x,i) => x+b[i]);
export const sub = (a,b) => a.map((x,i) => x-b[i]);
export const mul = (v,s) => v.map(x => x*s);
export const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
export const unit = a => mul(a,1/(Math.hypot(...a)||1));
export const clamp = x => Math.max(0,Math.min(1,x));
export const mix = (a,b,t) => a+(b-a)*t;
export function ease(a,b,t) {
  const x = clamp((t-a)/(b-a));
  return x*x*(3-2*x);
}
export function random(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}
const radians = a => a * Math.PI/180;
const radial = a => [Math.cos(a),0,Math.sin(a)];
const up = [0,1,0];

function interpolate(s, keys, values) {
  for (let i=1; i<keys.length; i++) {
    if (s <= keys[i]) return mix(values[i-1],values[i],(s-keys[i-1])/(keys[i]-keys[i-1]));
  }
  return values.at(-1);
}

// Accumulate the normals of adjacent facets. The shader mixes them with
// each face normal to keep both the sharp edges and the curvature of the ice.
function facets(mesh, part, vertices, uv, faces, outward) {
  const smooth = vertices.map(() => [0,0,0]);
  const flat = faces.map(face => {
    const [a,b,c,d] = face.map(i => vertices[i]);
    let n = unit(cross(sub(c,a),sub(d||a,b)));
    if (dot(n,outward(mul(add(add(a,b),c),1/3),uv[face[0]][0])) < 0) n=mul(n,-1);
    for (const i of face) smooth[i]=add(smooth[i],n);
    return n;
  });
  faces.forEach((face,i) => {
    for (let k=1;k<face.length-1;k++) {
      for (const v of [face[0],face[k],face[k+1]]) {
        mesh.push(...vertices[v],...unit(smooth[v]),...flat[i],...uv[v],
                  part.born,part.free,part.id,part.hot);
      }
    }
  });
}

function petal(mesh, part, detail) {
  const {yaw,tilt,curl,length,base,width,thickness,id} = part;
  const r = random(175 + id);
  const forward = radial(yaw), side = radial(yaw+Math.PI/2);
  const lean = (r()-.5)*.1, twist = (r()-.5)*.16;
  const angle = s => tilt + curl*interpolate(s,[0,.34,.40,.70,.76,1],[0,.12,.45,.55,.88,1]);
  const span = s => width*interpolate(s,[0,.16,.37,.56,.73,.88,1],[.17,.36,.72,.93,1,.66,.02]);
  const normal = s => add(mul(forward,-Math.sin(angle(s))),mul(up,Math.cos(angle(s))));
  function spine(s) {
    let x=base, y=.03;
    for (let i=0;i<24;i++) {
      const a=angle((i+.5)/24*s);
      x+=Math.cos(a)*length*s/24;
      y+=Math.sin(a)*length*s/24;
    }
    return add(add(mul(forward,x),[0,y,0]),mul(side,lean*length*s*s));
  }
  const rows = detail ? [0,.16,.37,.56,.73,.88,1] : [0,.42,.73,1];
  const cols = detail ? [-1,-.55,0,.55,1] : [-1,0,1];
  for (const face of [1,-1]) {
    const vertices=[], uv=[], faces=[];
    rows.forEach((s,i) => cols.forEach((u,j) => {
      const inner = s>0 && s<1 && Math.abs(u)<1;
      const t = s+(inner ? .105*(r()-.5) : 0);
      const w = span(s)*(1+.08*(r()-.5));
      const z = thickness*(face>0 ? 1 : -.55)*(1-u*u)*(1-.7*s);
      const rise = z+w*(.26*Math.abs(u)**1.5+(.16+twist*s)*u);
      const k = vertices.length;
      vertices.push(add(spine(t),add(mul(side,u*w),mul(normal(t),rise))));
      uv.push([s,u]);
      if (j && i) faces.push([k-cols.length-1,k-cols.length,k,k-1]);
    }));
    facets(mesh,part,vertices,uv,faces,(_,s)=>mul(normal(s),face));
  }
  if (!detail) return;
  // Tiny spikes of rime along both margins.
  for (const sign of [-1,1]) {
    for (let s=.5+r()*.1;s<.95;s+=.075+.1*r()) {
      const w=span(s);
      const rim=add(spine(s),add(mul(side,w*sign*.97),mul(normal(s),w*(.26+.16*sign))));
      const axis=unit(sub(spine(s+.03),spine(s)));
      const size=length*(.035+.08*r()**2);
      const tip=add(rim,mul(unit(add(axis,mul(side,sign))),size));
      const delta=mul(axis,size*.23);
      facets(mesh,part,[sub(rim,delta),add(rim,delta),tip],Array(3).fill([s,sign]),[[0,1,2]],()=>normal(s));
    }
  }
}

function needle(mesh, part, k) {
  const f=k*2.39996+.3, a=radians(5+30*Math.sqrt(k/11));
  const o=add(mul(radial(f),.028*Math.sqrt(k)),[0,.05,0]);
  const d=add(mul(radial(f),Math.sin(a)),mul(up,Math.cos(a)));
  const x=unit(cross(d,[.3,.2,1])), z=cross(d,x);
  const len=.44-.012*k+.04*Math.cos(k);
  const vertices=[o], uv=[[0,0]], faces=[];
  for (const [h,r] of [[.12,.85],[.66,1]]) {
    for (let j=0;j<6;j++) {
      const turn=j*TAU/6;
      const dir=add(mul(x,Math.cos(turn)),mul(z,Math.sin(turn)));
      vertices.push(add(add(o,mul(d,h*len)),mul(dir,r*.024)));
      uv.push([h,j/6]);
    }
  }
  vertices.push(add(o,mul(d,len)));
  uv.push([1,0]);
  for(let j=0;j<6;j++){
    const n=(j+1)%6;
    faces.push([0,1+j,1+n],[1+j,1+n,7+n,7+j],[7+j,7+n,13]);
  }
  facets(mesh,part,vertices,uv,faces,p=>sub(p,add(o,mul(d,len*.5))));
}

export function flower() {
  const mesh=[], small=[], parts=[], r=random(21);
  const rings = [
    [6,1,.27,30,9,14,.07,.045],
    [6,.84,.27,52,33,44,.05,.042],
    [5,.56,.25,75,57,126,.045,.036]
  ];
  for (const [ring,[n,size,span,start,end,offset,base,thickness]] of rings.entries()) {
    for (let i=0;i<n;i++) {
      const length=size*(.925+.15*r())*(ring===0 && i===2 ? .88 : 1);
      const tilt=radians(start+5*(r()-.5));
      const curl=radians(end+(r()-.5)*8+(ring===1&&i===3?14:0)-(ring===0&&i===5?8:0))-tilt;
      const yaw=radians(offset+i*360/n+5*(r()-.5)), late=.05*r();
      const part={id:parts.length,hot:0,ring,yaw,tilt,curl,length,width:span*length,base,thickness,
        born:[0,.594,1.09][ring]+late,free:.28*ring+2*late,first:mesh.length/15};
      parts.push(part);
      petal(mesh,part,true);
      petal(small,part,false);
    }
  }
  for(let i=0;i<11;i++){
    const part={id:parts.length,hot:1,born:.95+i*.03,free:1,first:mesh.length/15};
    parts.push(part);
    needle(mesh,part,i);
    if(i%3===0) needle(small,part,i);
  }
  parts.forEach((p,i)=>{
    p.count=(parts[i+1]?.first??mesh.length/15)-p.first;
    let center=[0,0,0];
    for(let j=p.first;j<p.first+p.count;j++) center=add(center,mesh.slice(15*j,15*j+3));
    p.center=mul(center,1/p.count);
  });
  return {mesh,small,parts};
}

// Pack each flower as two attributes shared by every vertex of its instance.
export function field() {
  const r=random(12), plants=[];
  for(let tries=0; plants.length<336 && tries<50000;tries++) {
    const distance=2.3+25*r()**.72;
    const a = distance>6 ? (r()+r()+r()-1.5)*1.2 : r()*4-2;
    const x=distance*Math.sin(a), z=-distance*Math.cos(a);
    const size=(.30+.52*r())*(distance>3.2?1:.62);
    if (z>-.3 && Math.abs(x)<1.9) continue;
    if (plants.some(p=>Math.hypot(x-p[0],z-p[1])<1.02*(size+p[2]))) continue;
    const s=(Math.sqrt(1.21+13.2*(distance-.3))-1.1)/6.6;
    plants.push([x,z,size,r()*TAU,4.12+s+.12*r(),9.35+.75*(1-distance/27.3)+.25*r(),r(),1]);
  }
  for (const plant of plants) plant[2]*=1.16;
  return plants.sort((a,b)=>Math.hypot(b[0],b[1]-5)-Math.hypot(a[0],a[1]-5)).flat();
}

export function frost() {
  const out=[], r=random(42);
  function branch(x,z,a,len,level,start) {
    const n=level?3:5;
    for(let i=0;i<n;i++) {
      const angle=a+.26*(r()-.5);
      const dx=len/n*Math.cos(angle), dz=len/n*Math.sin(angle);
      const count=Math.ceil(len/n*(level===0?570:240));
      for(let j=0;j<count;j++){
        const f=j/count;
        out.push(x+f*dx+.004*(r()-.5),z+f*dz+.004*(r()-.5),start+(i+f)*len/n,level);
      }
      x+=dx;z+=dz;
      if (level<2 && i>0) for(const sign of [-1,1]) {
        if(r()<.78) branch(x,z,angle+sign*(.9+.25*r()),len*(.36+.08*r())*(1-.12*i),level+1,start+(i+1)*len/n);
      }
    }
  }
  for(let i=0;i<7;i++) branch(0,0,.35+i*TAU/7+.35*r(),1.2+1.1*r(),0,0);
  return out;
}

// Intersect triples of cutting planes, then sort each face around its normal.
// The same planes are used by the fragment shader to refract light inside the gem.
export function crystal() {
  const planes=[], mesh=[], r=random(5);
  for (const [ny,off,d,jit] of [[0,0,.205,.07],[.46,0,.2806,.02],[.24,TAU/12,.235,.03],
                                [-.52,0,.3172,0],[-.30,TAU/12,.240,.03]]) {
    for(let k=0;k<6;k++) {
      const n=mul(radial(k*TAU/6+.35+off+(r()-.5)*.06),Math.sqrt(1-ny*ny));
      planes.push([n[0],ny,n[2],d*(1+jit*(2*r()-1))]);
    }
  }
  const faces=planes.map(()=>[]);
  for(let i=0;i<30;i++) for(let j=i+1;j<30;j++) for(let k=j+1;k<30;k++) {
    const a=planes[i],b=planes[j],c=planes[k];
    const det=dot(a,cross(b,c));
    if(Math.abs(det)<1e-6) continue;
    const p=mul(add(add(mul(cross(b,c),a[3]),mul(cross(c,a),b[3])),mul(cross(a,b),c[3])),1/det);
    if (planes.some(n=>dot(p,n)>n[3]+1e-6)) continue;
    for(const index of [i,j,k]){
      if(!faces[index].some(v=>Math.hypot(...sub(v,p))<1e-5)) faces[index].push(p);
    }
  }
  faces.forEach((points,i)=>{
    if (points.length<3) return;
    const n=planes[i].slice(0,3), a=unit(cross(n,[.21,.56,1])), b=cross(n,a);
    const mid=mul(points.reduce(add),1/points.length);
    const turn=p=>Math.atan2(dot(sub(p,mid),b),dot(sub(p,mid),a));
    points.sort((x,y)=>turn(x)-turn(y));
    for(let j=1;j<points.length-1;j++) {
      for(const p of [points[0],points[j],points[j+1]]) mesh.push(...p,...n,i);
    }
  });
  return {mesh,planes:planes.flat()};
}

function sampler(mesh, stride, r) {
  const areas=[];
  let sum=0;
  for(let i=0;i<mesh.length;i+=3*stride){
    const a=mesh.slice(i,i+3), b=mesh.slice(i+stride,i+stride+3), c=mesh.slice(i+stride*2,i+stride*2+3);
    sum+=Math.hypot(...cross(sub(b,a),sub(c,a)));
    areas.push(sum);
  }
  return ()=>{
    const pick=r()*sum;
    let lo=0,hi=areas.length-1;
    while(lo<hi){
      const m=(lo+hi)>>1;
      if(areas[m]<pick) lo=m+1;
      else hi=m;
    }
    const i=lo*3*stride, x=Math.sqrt(r()), y=r()*x;
    const point=[];
    for(let j=0;j<3;j++) point.push(mesh[i+j]*(1-x)+mesh[i+stride+j]*(x-y)+mesh[i+2*stride+j]*y);
    return {point,i};
  };
}

export function grains(flowerMesh,gemMesh,count) {
  const r=random(203), from=sampler(flowerMesh,15,r), to=sampler(gemMesh,7,r);
  const data=new Float32Array(count*12);
  for(let j=0;j<count;j++){
    const {point:p,i}=from(), {point:q}=to();
    const loose=9.85+flowerMesh[i+12]+.55*(1-flowerMesh[i+9])+.18*r();
    const edge=r()<.28;
    const start=mul(q,edge?1:Math.cbrt(r()));
    data.set([...p,loose,...start,flowerMesh[i+14],r(),r(),r(),r()],j*12);
  }
  return data;
}

export function snow() {
  const r=random(14), out=[];
  for(let i=0;i<5400;i++) out.push(22*r()-11,8*r(),28*r()-22,r(),r(),r(),r(),r());
  return out;
}
