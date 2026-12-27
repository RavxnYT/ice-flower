import {noise} from './materials.js';

const camera = `
uniform vec3 EYE, CW_, CU, CV;
uniform float TF, ASP, SHY, T, MIR, BA, PH, RING, RESCALE;
uniform vec2 RES;
vec4 project(vec3 p) {
    if (MIR>0.) p.y = -.04-p.y;
    vec3 d = p-EYE;
    float z = dot(d, CW_);
    return vec4(dot(d, CU)/(ASP*TF), dot(d, CV)/TF+SHY*z, .1*z-.08, z);
}
`;

const garden = `
layout(location=5) in vec4 root;
layout(location=6) in vec4 life;
mat3 turn(float a) {
    float c=cos(a), s=sin(a);
    return mat3(c,0,-s, 0,1,0, s,0,c);
}
`;

export const petals = `
${camera}
${garden}
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 face;
layout(location=3) in vec2 st;
layout(location=4) in vec4 part;
uniform mat3 hinge[28];
uniform float GROW, HI;
uniform vec3 HP;
out vec3 P, N, Nf, Q;
out vec2 su;
flat out vec4 inf, lit;
flat out float pt;
void main() {
    gl_Position = vec4(9,9,9,1);
    bool field = life.w>.5;
    float age = field ? T-life.y : T-9.85;
    float growth = GROW;
    if (field) {
        float x = min((T-life.x)/1.75,1.);
        if (x<0. || age>2.) return;
        growth = 2.25*x*(1.6-.6*x);
    }
    if (growth<part.x || age-part.y>1.2) return;
    pt = part.z;
    mat3 pose = hinge[int(pt)];
    vec3 pivot = vec3(0,.03,0);
    vec3 q = pose*(pos-pivot)+pivot;
    N = pose*normal;
    Nf = pose*face;
    Q = q;
    su = st;
    inf = vec4(growth-part.x,age-part.y,part.w,field ? .95 : HI);
    lit = vec4(1,1,1,-99);
    if (field) {
        mat3 rot = turn(root.w);
        q = rot*q*root.z+vec3(root.x,0,root.y);
        N = rot*N;
        Nf = rot*Nf;
        float radius = length(root.xy);
        float gap = exp(-root.x*root.x/1.1-max(-root.y-2.,0.)/5.);
        float dist = (RING-radius)/(.5+.10*radius);
        vec3 tint = mix(vec3(.76,1.,1.08),vec3(1.,.98,1.04),life.z);
        lit = vec4(tint*mix(.80,.50,smoothstep(4.,22.,radius))*(1.-.45*gap)
            *(1.+(T>7.6?.7:1.3)*exp(-dist*dist)),clamp(dist,-50.,50.));
    } else {
        float s = (length(q-HP)-PH*1.55)/.14;
        q += normalize(q-HP+1e-4)*BA*exp(-s*s)*.030;
    }
    P = q;
    gl_Position = project(q);
}
`;

// Vapor condenses into a rotating crystal. Each point has an independent
// takeoff time and follows a helical path from a facet to its destination.
export const grains = `
${camera}
${garden}
layout(location=0) in vec4 origin;
layout(location=1) in vec4 goal;
layout(location=2) in vec4 seed;
uniform vec3 CC;
uniform mat3 CR;
uniform float SOL, OPN, ENERGY;
out vec3 col;
void main() {
    gl_Position=vec4(4,4,4,1);
    gl_PointSize=1.;
    bool field=life.w>.5;
    float age=T-origin.w-(field?life.y-9.85:0.);
    vec3 j=seed.xyz*2.-1.;
    vec3 p=origin.xyz;
    float k=1.-exp(-max(age,0.)/.30);
    float twinkle=.07+5.*pow(seed.w,7.);
    vec3 tint=mix(vec3(.18,.46,1.1),vec3(.65,1.,1.3),seed.y);
    if(goal.w>.5) tint=vec3(1.7,.8,.37);
    float intensity=smoothstep(-.14,.2,age)*twinkle;
    p+=k*((p-vec3(0,.15,0))*.045+j*(.018+.04*seed.x));
    if (field) {
        if (age<-.14) return;
        float span=2.5+2.7*seed.y;
        if (age>=span) return;
        p = turn(root.w)*p*root.z+vec3(root.x,0,root.y);
        p+=vec3(sin(age*1.3+seed.x*20.)*.10*age, (.16+.46*seed.w)*(age-k*.30),
                cos(age*1.1+seed.y*20.)*.10*age);
        float z=dot(p-EYE,CW_);
        if(z<.8) return;
        intensity*=root.z*root.z*28./(z*z)*(1.-smoothstep(span-1.3,span,age));
    } else {
        vec3 dest=CR*goal.xyz+CC;
        float ice=1.-smoothstep(-.06,.1,goal.y-SOL);
        if (T<2.) {
            p=dest+(j*.075+normalize(goal.xyz+.001)*(.1+.3*seed.x))*OPN;
            float rest=(.08+.2*twinkle)*(1.-.84*ice);
            intensity=(1.-smoothstep(.28,.96,OPN))*mix(rest,.21+.38*twinkle,smoothstep(0.,.42,OPN));
        } else if (T>=12.) {
            float land=mix(13.25,15.,clamp(goal.y/1.22+.5+.16*j.z,0.,1.));
            float s=clamp((T-max(12.+.4*seed.z,land-1.7))/(land-max(12.+.4*seed.z,land-1.7)),0.,1.);
            float h=s*s*s*(s*(6.*s-15.)+10.);
            vec3 a=p-CC,b=dest-CC;
            float theta=atan(a.z,a.x);
            theta+=(mod(atan(b.z,b.x)-theta+3.14159,6.28318)-3.14159)*h+1.1*sin(3.14159*h);
            vec2 xz=CC.xz+mix(length(a.xz),length(b.xz),h)*vec2(cos(theta),sin(theta));
            p=vec3(xz.x,mix(p.y,dest.y,h),xz.y);
            intensity=mix(intensity,.08+.2*twinkle, smoothstep(.65,1.,h))*(1.-.84*ice);
        }
    }
    if(p.y<-.02) return;
    if(MIR>0.) intensity*=MIR*exp(-p.y*.6);
    col=tint*intensity*ENERGY;
    gl_Position=project(p);
    gl_PointSize=max(1.5,(3.+2.5*seed.z)*RESCALE);
}
`;

export const dotFragment = `
in vec3 col;
out vec4 o;
void main() {
    vec2 p=gl_PointCoord-.5;
    o=vec4(col*exp(-dot(p,p)*22.),1);
}
`;

export const frost = `
${camera}
layout(location=0) in vec4 branch;
uniform float REACH, GLOW, TIP;
out vec3 col;
void main(){
    gl_Position=vec4(9,9,9,1);
    gl_PointSize=1.;
    float age=REACH-branch.z;
    if(age<0.) return;
    float r=length(branch.xy);
    float s=(r-PH*2.)/.18;
    float light=GLOW*.42/(.36+r*r)+.9*BA*exp(-s*s)*(1.-PH);
    col=(vec3(.12,.42,1.05)*(light+.05)*(1.-.22*branch.w)
        +vec3(.45,.85,1.1)*TIP*exp(-age/.16)*1.7)*.28;
    gl_Position=project(vec3(branch.x,-.02,branch.y));
    gl_PointSize=max(1.8,4.7*RESCALE);
}
`;

export const snow = `
${camera}
layout(location=0) in vec4 flake;
layout(location=1) in vec4 seed;
uniform float LP;
out vec3 col;
flat out vec2 k;
void main(){
    vec3 p=flake.xyz;
    p.y=mod(p.y-LP*8./6.2831853,8.);
    p.xz+=(.06+.16*seed.xy)*sin((1.+floor(3.*seed.zw))*LP+6.28*seed.xy);
    float z=dot(p-EYE,CW_);
    float size=(3.4+8.5*pow(flake.w,3.))*5./max(z,.7);
    float a=.50*smoothstep(.7,1.6,z)*pow(clamp(size/5.,.1,1.),1.3)
      *smoothstep(0.,.25,p.y)*(1.-smoothstep(7.2,8.,p.y))*(1.-smoothstep(17.,48.,size));
    col=vec3(.45,.75,1.)*a;
    gl_Position=z>.7 ? project(p) : vec4(3,3,3,1);
    k=vec2(6.28*seed.y+LP*(seed.w>.5?1.:-1.),size*RESCALE);
    gl_PointSize=max(k.y,3.)+2.;
}
`;

export const letters = `
layout(location=0) in vec4 pen;
uniform vec2 RES;
uniform float WRITE, MELT, WARM;
out vec3 col;
void main() {
    float id=float(gl_VertexID);
    vec2 r=fract(sin(vec2(id,id+17.3)*vec2(32.17,77.93))*43758.5453);
    float age=WRITE-pen.w;
    float ink=smoothstep(0.,pen.w==0.?.16:.025,age);
    float lift=smoothstep(0.,.72,MELT-.28*r.x);
    vec2 pos=pen.xy+vec2(90.*(r.y-.5),-45.-155.*r.x)*lift;
    float scale=min(RES.x/1010.,RES.y/1580.);
    pos=(pos-vec2(540.,1560.))*scale+RES*vec2(.5,.815);
    gl_Position=vec4((pos/RES-.5)*vec2(2.,-2.),0,1);
    gl_PointSize=max(2.3,mix(pen.z,4.,lift)*scale);
    vec3 ice=mix(vec3(.53,.83,1.2),vec3(1.15,.76,.67),WARM);
    if(pen.w==0.) ice=vec3(1.15,.69,.4);
    float shine=exp(-abs(age)*38.);
    col=(ice+shine*vec3(2.6,1.5,.8))*ink*(1.-lift)*(.95+.3*r.y)*1.55*scale/gl_PointSize;
}
`;

export const snowFragment = `
in vec3 col;
flat in vec2 k;
out vec4 o;
float ln(vec2 p, vec2 a, vec2 b) {
    vec2 d = b-a;
    return length(p-a-d*clamp(dot(p-a, d)/dot(d, d), 0., 1.));
}
void main() {
    vec2 p = (gl_PointCoord-.5)*(max(k.y, 3.)+2.);
    if (k.y<6.5) {
        float r = max(k.y*.28, .9);
        o = vec4(col*exp(-dot(p, p)/(r*r)), 1);
        return;
    }
    float R = k.y*.5, f = atan(p.y, p.x)+k.x, r = length(p);
    f = abs(mod(f+.5235988, 1.0471976)-.5235988);
    vec2 q = vec2(cos(f), sin(f))*r/R;
    // one of six mirrored arms with two pairs of twigs
    float d = min(ln(q, vec2(0), vec2(.95, 0)), min(ln(q, vec2(.36, 0), vec2(.52, .27)),
        ln(q, vec2(.64, 0), vec2(.76, .20))))*R;
    o = vec4(col*(exp(-d*d/.55)+.06*exp(-r*r/(R*R*.25))), 1);
}
`;

export const crystal = `
${camera}
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in float face;
uniform vec3 CENTER, SCALE;
uniform mat3 BASIS;
out vec3 p,world;
flat out vec3 n;
flat out int faceIndex;
void main(){
    p=point;
    world=CENTER+BASIS*(SCALE*point);
    n=normal;
    faceIndex=int(face);
    gl_Position=project(world);
}
`;

export const crystalFragment = `
${noise}
in vec3 p,world;
flat in vec3 n;
flat in int faceIndex;
uniform vec3 EYE,SCALE;
uniform float SOL, MIR, SHARD, OPEN;
uniform mat3 BASIS;
uniform vec4 planes[30];
out vec4 o;
vec3 env(vec3 d) {
    float a = atan(d.x, d.z);
    vec3 c = mix(vec3(.004, .010, .030), vec3(.016, .040, .10), smoothstep(-.5, .9, d.y));
    c += vec3(.10, .95, .80)*.55*exp(-power((a+1.15+.35*d.y)/.20, 2.))*smoothstep(-.35, .5, d.y);
    c += vec3(.55, .28, 1.1)*.60*exp(-power((a-1.75-.3*d.y)/.24, 2.))*smoothstep(-.6, .3, d.y);
    c += vec3(.25, .60, 1.15)*.50*exp(-power((abs(a)-2.75)/.16, 2.));
    c += vec3(.75, .95, 1.2)*3.2*smoothstep(.955, .985, dot(d, normalize(vec3(-.45, .80, .42))));
    c += vec3(.35, .70, 1.2)*.9*smoothstep(.90, .99, dot(d, normalize(vec3(.75, .15, .55))));
    return c;
}

// Trace refraction from the visible facet to the next exit plane. Total
// internal reflection sends the ray back through the crystal up to three times.
vec3 transmit(vec3 origin,vec3 dir) {
    vec3 c=vec3(0), trans=vec3(1);
    for(int j=0;j<3;j++) {
        float lengthToExit=10.;
        int exitPlane=0;
        for(int i=0;i<30;i++) {
            float s=dot(planes[i].xyz,dir);
            if (s<=.00001) continue;
            float d=(planes[i].w-dot(planes[i].xyz,origin))/s;
            if(d<lengthToExit) {
                exitPlane=i;
                lengthToExit=d;
            }
        }
        vec3 q=origin+vec3(0,.10,0);
        vec3 nearBud=q+dir*clamp(-dot(q,dir),0.,lengthToExit);
        float r=length(nearBud*vec3(1,.54,1));
        float veins=.24+.76*pow(abs(cos(atan(nearBud.z,nearBud.x)*3.)),8.);
        c+=trans*vec3(1.3,.55,.17)*(.17*exp(-r*r/.03)+veins*exp(-r*r/.005));
        origin+=dir*lengthToExit;
        trans*=exp(-max(lengthToExit,0.)*vec3(1.5,.42,.16));
        vec3 N=planes[exitPlane].xyz;
        vec3 ray=refract(dir,-N,1.33);
        if(dot(ray,ray)>.01) {
            vec3 spread=.034*vec3(1,-.15,.5);
            c+=trans*vec3(env(BASIS*(ray+spread)).r,env(BASIS*ray).g,env(BASIS*(ray-spread)).b);
            break;
        }
        c+=trans*vec3(.009,.037,.08);
        dir=reflect(dir,-N);
        origin-=N*.0001;
    }
    return c;
}
void main(){
    vec3 eye=EYE;
    if(MIR>0.) eye.y=-.04-eye.y;
    vec3 d=normalize(transpose(BASIS)*(world-eye)/SCALE);
    if (dot(n,d)>=0. || world.y<-.021) discard;
    float alpha = 1.-smoothstep(-.06,.06,p.y-SOL);
    if(SHARD>.5 && OPEN>=0.) alpha=OPEN;
    if(alpha<.002) discard;
    float edge=1.;
    for(int i=0;i<30;i++) if(i!=faceIndex) {
        float a=dot(planes[i].xyz,n);
        edge=min(edge,(planes[i].w-dot(p,planes[i].xyz))/sqrt(max(1.-a*a,.0001)));
    }
    edge=max(0.,edge);
    vec3 ripples=vec3(vn(p.xy*23.),vn(p.zy*22.),vn(p.xz*20.))-.5;
    vec3 N=normalize(n+.018*ripples);
    float F=.019+.981*power(1.-clamp(-dot(d,N),0.,1.),5.);
    vec3 c=transmit(p-n*.0001,refract(d,N,1./1.33));
    c=mix(c,env(BASIS*reflect(d,N))*2.,F);
    float frost=vn(p.xy*98.+p.z*70.)*.54+vn(p.xz*210.)*.46;
    float e=edge/(SHARD>.5?.005:.0025);
    c+=vec3(.42,.83,1.2)*(.56*exp(-e*e)+.11*exp(-edge/.011)
        +.06*smoothstep(.48,.8,frost)+.65*exp(-power((p.y-SOL)/.035,2.)));
    alpha*=SHARD>.5?.80:.95;
    if(MIR>0.) alpha*=MIR;
    o=vec4(.61*c*alpha,alpha);
}
`;
