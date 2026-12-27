import {add, sub, mul, unit, cross, dot, mix, clamp, ease, TAU} from './geometry.js';

export const duration = 982/60;
const hit=.36, beat=duration/18;
const pulses=[4,6,8].map(n=>hit+n*beat);
const light=pulses[2]+.92;
const up=[0,1,0], axis=unit([.38,.92,.05]);
const rad=d=>d*Math.PI/180;

// Piecewise cubic interpolation with zero slope at local extrema.
function curve(t,...keys) {
  if(t<=keys[0]) return keys[1];
  if(t>=keys.at(-2)) return keys.at(-1);
  let i=0;
  while(t>keys[i+2]) i+=2;
  const slope=j=>(keys[j+3]-keys[j+1])/(keys[j+2]-keys[j]);
  const tangent=j=>{
    if(j===0||j===keys.length-2) return 0;
    const a=slope(j-2), b=slope(j);
    return a*b<=0 ? 0 : 2*a*b/(a+b);
  };
  const h=keys[i+2]-keys[i], x=(t-keys[i])/h;
  return mix(keys[i+1],keys[i+3],x*x*(3-2*x)) + h*x*(1-x)*((1-x)*tangent(i)-x*tangent(i+2));
}

// Matrices are column-major, with local y running along a shard.
function basis(direction,spin) {
  const a=unit(cross(direction,[0,0,1])), b=unit(cross(a,direction));
  const x=add(mul(a,Math.cos(spin)),mul(b,Math.sin(spin)));
  return [...x,...direction,...cross(x,direction)];
}
function transform(m,v) {
  return [0,1,2].map(i=>m[i]*v[0]+m[i+3]*v[1]+m[i+6]*v[2]);
}

function crystalPose(t) {
  if(t>hit && t<=6) {
    const s=ease(.5,1.5,t), d=unit(axis.map((x,i)=>mix(x,up[i],s)));
    return {CR:basis(d,.9*hit), CC:add([0,-.02,0],mul(d,.41+.2*Math.exp(-(t-hit)/.035)))};
  }
  if(t>6) t-=duration;
  const h=t<-.45 ? .85+.018*Math.sin((t+.45)*2.6)*ease(0,.5,-.45-t)
                   : .85*(1-((t+.45)/(hit+.45))**2);
  return {CR:basis(axis,.9*t),CC:add([0,-.02,0],mul(axis,.61+h))};
}

const shards=[
  [.55,-.22,25,.74,.078],[1.75,-.12,17,.62,.062],[2.75,-.26,34,.48,.064],
  [3.85,-.18,21,.68,.072],[4.75,-.28,40,.36,.052],[5.55,-.10,15,.52,.054],[.05,-.30,46,.30,.044]
];
export function pieces({CR,CC,OPN}) {
  const out=[{CENTER:CC,BASIS:CR,SCALE:[1,1,1],SHARD:0}];
  for(const [az,y,tilt,len,r] of shards){
    const angle=rad(mix(tilt,64,OPN));
    const d=[Math.cos(az)*Math.sin(angle),Math.cos(angle),Math.sin(az)*Math.sin(angle)];
    const offset=add([Math.cos(az)*.10,mix(y,-.36,OPN),Math.sin(az)*.10],mul(d,len*.36));
    out.push({CENTER:add(CC,transform(CR,offset)),BASIS:basis(transform(CR,d),az),
              SCALE:[r/.205,len/1.22,r/.205],SHARD:1});
  }
  return out;
}

function hinges(parts,t,pulse) {
  const matrices=new Float32Array(28*9);
  const breathe=ease(3.5,5,t)*(1-ease(7.6,8.6,t));
  for(const part of parts){
    const offset=9*part.id;
    if(part.hot) { matrices.set([1,0,0,0,1,0,0,0,1],offset); continue; }
    const opened=ease(.8+.909*part.ring,3.9+.5*part.ring,t);
    const a=rad((1-opened)*7+breathe*.55*Math.sin(t*2.1+part.id*1.7)-1.5*pulse);
    const x=-Math.sin(part.yaw), z=Math.cos(part.yaw), s=Math.sin(a), c=Math.cos(a), k=1-c;
    matrices.set([c+x*x*k,z*s,x*z*k, -z*s,c,x*s, x*z*k,-x*s,c+z*z*k],offset);
  }
  return matrices;
}

export function frame(t, parts, width, height) {
  const aspect=width/height;
  const wide=ease(.58,1.3,aspect);
  const lake=ease(2.7,6.4,t)*(1-ease(10,12.7,t))*wide;
  const el=rad(curve(t,0,45.6,2.5,45.6,6.3,11,9.8,8.2,12.7,45.6)-1.9*lake);
  const dist=curve(t,.6,4.65,2.6,4.6,3.7,4.45,6.6,6.2,9.8,6.9,12.7,4.65)-.8*lake;
  const aim=curve(t,2.7,.2,6.4,.78,9.8,.88,12.7,.2)-.36*lake;
  const LP=TAU*t/duration;
  const yaw=.2*Math.sin(LP-.1*TAU)+curve(t,2.9,0,6.4,-.2,9.6,.06,12.4,0);
  const q=t-hit;
  const jolt=q>0?.022*Math.exp(-q/.09)*Math.cos(q*40):0;
  const at=[0,aim+jolt,0];
  const EYE=add(at,mul([Math.sin(yaw)*Math.cos(el),Math.sin(el),Math.cos(yaw)*Math.cos(el)],dist));
  const CW_=unit(sub(at,EYE)), CU=unit(cross(CW_,up)), CV=cross(CU,CW_);
  // Give the tilted crystal clearance on tall phones as it crosses the loop seam.
  const flight=1-ease(.05,1.2,t)+ease(12,15,t);
  const TF=mix(.485,.414,wide)*Math.max(1,(.48+.14*flight)/aspect);
  const SHY=mix(.1,.145-.055*flight,wide);
  let BA=0, PH=0, RING=0, RA=0;
  pulses.forEach((time,i)=>{
    const age=t-time;
    if(age>=0 && age<.85){
      PH=age/.85;
      BA=(i?.75:1)*clamp(age/.06)*(1-ease(.75,1,PH));
    }
    const s=age-.12;
    if(s>=0 && s<2.4){
      RING=.3+1.1*s+[3.3,6,52][i]*s*s;
      RA=[1,.55,.60][i]*Math.exp(-s/(i?.9:1.2))*ease(0,.25,s);
    }
  });
  const {CR,CC}=crystalPose(t);
  const early=t<6;
  const OPN=early?1-(1-clamp((t-.6)/.95))**2.2:0;
  const x=early?ease(.6,1.6,t):1-ease(12,13.7,t);
  const HP=CC.map((v,i)=>mix(v,i===1?.24:0,x));
  const warmTime=t-light;
  const WARM=warmTime<0?0:(1-Math.exp(-warmTime/.07))*(1+.9*Math.exp(-warmTime/.28))*(1-ease(10.6,12,t));
  const GROW=curve(t,.72,0,1.15,.36,1.75,.68,2.35,1.15,3.70,2.2);
  return {
    T:t, RES:[width,height], ASP:aspect, TF, SHY, LP, EYE, CW_, CU, CV, CR, CC, HP,
    RESCALE:Math.max(.34,height/mix(1920,1450,wide)), GROW, BA, PH, RING, RA, WARM, OPN,
    HI:.5*BA+curve(t,0,1,1.6,.95,3.6,.85,4.1,1.15,6.2,.85,11.6,.8,14.6,1),
    A:curve(t,pulses[1]+.1,0,pulses[1]+1.5,1,10.3,1,12.2,0),
    LOW:.35+.65*curve(t,3.4,0,5.4,.55,pulses[1]+1.3,1,10.3,1,12.4,0),
    GLOW:early?(1-.45*ease(.7,2.6,t))*(1-ease(3,5,t)):ease(13.4,15,t),
    SOL:early?.75-1.5*ease(.54,1,t):-.72+1.47*ease(14.15,15.2,t),
    OPEN:early?1-ease(1.15,1.75,t):-1,
    MIR:curve(t,3.2,.17,6.2,.42,9.8,.42,12,.17),
    REACH:q<=0?0:3.5*(1-Math.exp(-q/.55))*(1-ease(10.3,11.9,t)),
    TIP:curve(t,1,1,2.6,0,10.3,0,10.7,.5,12,.5),
    WRITE:(t-pulses[1])/(light-pulses[1])*1.03, MELT:ease(10.45,12,t),
    hinge:hinges(parts,t,BA*Math.sin(Math.PI*Math.min(1.6*PH,1)))
  };
}
