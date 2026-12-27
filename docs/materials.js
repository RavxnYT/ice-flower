// WebGL 2 versions of the procedural sky, ice and bloom shaders from ice_flower.py.
// No images or environment maps are needed.
export const noise = `
float h2(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*.1031);
    q += dot(q, q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(h2(i), h2(i+vec2(1, 0)), f.x), mix(h2(i+vec2(0, 1)), h2(i+vec2(1, 1)), f.x), f.y);
}
float power(float a, float b) { return pow(abs(a), b); }
`;

export const world = `
in vec2 uv;
uniform vec2 RES;
uniform vec3 EYE, CW_, CU, CV, CC;
uniform float ASP, TF, SHY, A, LP, RING, RA, LOW, T, WARM, GLOW;
out vec4 o;
${noise}
// curtains with a sharp lower edge; LP makes one full turn per loop
vec3 aurora(vec3 d) {
    vec3 s = vec3(0);
    float az = atan(d.x, -d.z), y = d.y;
    vec2 q = vec2(cos(LP), sin(LP));
    for (int i = 0; i<3; i++) {
        float n = float(i), a = az*(1.+.25*n)+n*1.7;
        float b = .125+.045*n+(.034+.01*n)*sin(a*5.2+q.x*.55+n*2.)+.016*sin(a*12.5-q.y*.8+n)+(.10-.12*n)*az;
        float bend = a+.045*sin(a*17.+y*9.+q.y*.7)+.10*(y-b)*sin(n*2.+1.);
        float ray = .22+.55*power(vn(vec2(bend*34.+q.x*.8, n*7.+q.y*.8)), 1.5)
            +.75*power(vn(vec2(bend*95.+q.y*1.2, n*5.+q.x*.9)), 2.5);
        float big = .25+1.1*vn(vec2(a*4.+q.x*.5, n*9.+q.y*.5)), u = y-b, h = (.058+.030*n)
            *(.6+.8*vn(vec2(bend*20., n+q.x*.5)));
        float e = smoothstep(-.012, .012, u)*exp(-max(u, 0.)/h);
        vec3 c = mix(vec3(.10, 1.0, .72), mix(vec3(.10, .55, 1.0), vec3(.62, .22, 1.0),
            smoothstep(.06, .16, u)), smoothstep(.015, .075, u));
        c += vec3(.55, .10, .40)*exp(-power((u-.002)/.010, 2.))*.35;
        s += c*ray*big*e*(1.-.27*n);
    }
    return s;
}
const float CABIN = -.075;
const mat2 M2 = mat2(.8, .6, -.6, .8);
// mountains: a height map, found by marching along the ray
float ridge(vec2 p, int oc) {
    float a = .5, s = 0., w = 1.;
    for (int i = 0; i<oc; i++) {
        float n = 1.-abs(2.*vn(p)-1.);
        n *= n;
        s += a*n*w;
        w = clamp(n*1.6, 0., 1.);
        a *= .5;
        p = M2*p*2.07+3.1;
    }
    return s;
}
float hgt(vec2 p, int oc) {
    float R = length(p);
    return 21.*power(ridge(p*.021+vec2(5.3, 1.7), oc), 1.7)*smoothstep(56., 112., R)
        *(1.-.35*smoothstep(150., 210., R));
}
// stars and milky way
vec3 night(vec3 d, float st) {
    float az = atan(d.x, -d.z);
    vec3 c = mix(vec3(.0026, .0075, .021), vec3(.0008, .0018, .0075), smoothstep(0., .45, d.y))*LOW;
    vec3 au = aurora(d);
    c += au*sqrt(au)*A*.24;
    float mw = (d.y-.20)*.8-az*.62+.05*sin(az*9.);
    float band = exp(-mw*mw/.012)*(.35+.9*vn(vec2(az*22., d.y*22.))*vn(vec2(az*61., d.y*61.)+4.)*2.);
    c += vec3(.030, .036, .070)*band*.42*LOW*st;
    for (int k = 0; k<3; k++) {
        float s = k == 0 ? 52. : k == 1 ? 95. : 170.;
        vec2 g = vec2(az, d.y)*s, i = floor(g), f = fract(g)-.5;
        float r = h2(i+float(k)*31.);
        vec2 of = vec2(h2(i+3.), h2(i+7.))*.6-.3;
        float px = s*.00066;
        c += step((k == 0 ? .965 : k == 1 ? .94 : .88)-.12*band, r)
            *exp(-dot(f-of, f-of)/(px*px*(k == 0 ? 2.0 : 1.1)))*mix(vec3(.55, .75, 1.15), vec3(1.1, .86, .66),
            step(.8, h2(i+11.)))*(k == 0 ? .62 : k == 1 ? .30 : .17)*st*LOW*smoothstep(.04, .14, d.y);
    }
    return c+vec3(.0022, .0095, .019)*exp(-max(d.y, 0.)*15.)*(LOW+1.2*A);
}
// the shore is flat around the cabin and curves elsewhere
float away(float az) {
    return smoothstep(.10, .34, abs(az-CABIN));
}
float coast(float az) {
    return 46.+away(az)*(13.*(vn(vec2(az*3.4+1.7, 1.3))-.5)+3.*(vn(vec2(az*12., 4.))-.5));
}
vec3 land(vec3 ro, vec3 d, float st, int oc) {
    vec3 c = night(d, st);
    float az = atan(d.x, -d.z), sh = -ro.y/coast(az);
    if (d.y<.20 && LOW>.36) {
        float t = 54., dt = st>.5 ? 1.55 : 3.8, pt = t;
        bool hit = false;
        for (int i = 0; i<(st>.5 ? 82 : 30); i++) {
            vec3 p = ro+d*t;
            if (p.y<hgt(p.xz, oc)) {
                hit = true;
                break;
            }
            pt = t;
            t += dt;
            dt *= st>.5 ? 1.004 : 1.012;
            if (p.y>26.) break;
        }
        if (hit) {
            for (int i = 0; i<6; i++) {
                float m = (pt+t)*.5;
                vec3 p = ro+d*m;
                if (p.y<hgt(p.xz, oc)) t = m;
                else pt = m;
            }
            vec3 p = ro+d*t;
            float e = .22;
            vec3 n = normalize(vec3(hgt(p.xz-vec2(e, 0), oc)-hgt(p.xz+vec2(e, 0), oc), 2.*e,
                hgt(p.xz-vec2(0, e), oc)-hgt(p.xz+vec2(0, e), oc)));
            float snow = smoothstep(.50, .72, n.y+.22*vn(p.xz*.9)-.10+.012*p.y),
                mo = max(dot(n, normalize(vec3(-.72, .42, .45))), 0.);
            vec3 al = mix(vec3(.020, .026, .045), vec3(.34, .44, .66), snow);
            vec3 li = vec3(.075, .125, .235)*mo*mo*.85+vec3(.0025, .0055, .014)
                +A*.42*(vec3(.020, .115, .090)*max(n.y, 0.)+vec3(.050, .020, .095)*max(n.x, 0.));
            vec3 m = al*li*LOW;
            float fog = 1.-exp(-max(t-60., 0.)/150.)*.96;
            fog = clamp(fog+.35*exp(-p.y*.55), 0., 1.);
            c = mix(m, vec3(.0022, .0080, .0165)*(LOW+.9*A), fog*.66);
        }
    }
    // shore and pine trees
    float bank = sh+.0045+.0030*vn(vec2(az*24., 3.))*(.3+.7*away(az));
    if (d.y<bank) c = vec3(.016, .032, .062)*(LOW+.9*A)*(.45+.65*vn(vec2(az*60., d.y*900.)));
    for (int k = 0; k<3; k++) {
        float fr = k == 0 ? 120. : k == 1 ? 86. : 62., hh = (k == 0 ? .021 : k == 1 ? .029 : .040)
            *(.40+.95*vn(vec2(az*(9.+3.*float(k)), float(k)*5.)));
        if (k == 2) hh *= smoothstep(.05, .11, abs(az-CABIN));
        vec3 tc = mix(vec3(.0030, .0085, .0165), vec3(.0008, .0022, .0055), float(k)*.5)*(LOW+.8*A);
        float x = az*fr, i0 = floor(x);
        for (int q = -1; q<2; q++) {
            float id = i0+float(q), r = h2(vec2(id, float(k)*7.+2.));
            if (vn(vec2(id/fr*(13.+4.*float(k)), float(k)*9.+2.))+.22*(h2(vec2(id, 31.))-.5)<(k == 0
                ? .36 : k == 1 ? .46 : .52)) continue;
            float H = hh*(.42+.95*r), cx = (id+.5+.5*(h2(vec2(id, 9.+float(k)))-.5))/fr;
            float y = (d.y-sh-.002-.0012*float(2-k))/H, dx = abs(az-cx)/H;
            if (y<0. || y>1. || H<.006) continue;
            float sw = fract(y*6.5+r), w = (1.-y)*.30*(.55+.60*(1.-sw))+.012, a = smoothstep(w, w-.055, dx);
            vec3 b = tc+vec3(.030, .060, .105)*(LOW*.35+.65*A)*smoothstep(.55, .0, sw)*smoothstep(-.1, .4,
                (cx-az)/H/w+.35)*.55;
            c = mix(c, b, a);
        }
    }
    {
        // cabin with one warm window
        vec2 q = vec2(az-CABIN, d.y-sh-.0035)/.0125;
        float aw = .10;
        float wall = smoothstep(aw, -aw, max(abs(q.x)-1., max(q.y-.95, -q.y)));
        float rf = 1.85-abs(q.x)*.80;
        float roof = smoothstep(aw, -aw, max(abs(q.x)-1.28, max(q.y-rf, .72-q.y+.0)));
        float sn = smoothstep(.42, .12, rf-q.y);
        c = mix(c, vec3(.0050, .0046, .0060)*LOW, wall);
        c = mix(c, mix(vec3(.004, .006, .012), vec3(.050, .085, .130)*(.4+.6*A), sn)*LOW, roof);
        vec2 w = abs(q-vec2(.28, .45));
        float win = smoothstep(aw, -aw, max(w.x-.27, w.y-.24));
        c += WARM*(vec3(1.7, .78, .24)*win*.85+vec3(1.4, .55, .15)*.050
            *exp(-dot(q-vec2(.28, .3), q-vec2(.28, .3))/3.2));
    }
    return c;
}
// distance to the nearest cell border, for hairline cracks
vec2 vor(vec2 p) {
    vec2 n = floor(p), f = fract(p), mg, mr;
    float md = 9., id = 0.;
    for (int j = -1; j<2; j++) for (int i = -1;i<2;i++) {
        vec2 g = vec2(i, j), v = g+vec2(h2(n+g), h2(n+g+17.))-f;
        float d = dot(v, v);
        if (d<md) {
            md = d;
            mr = v;
            mg = g;
            id = h2(n+g+5.);
        }
    }
    md = 9.;
    for (int j = -2; j<3; j++) for (int i = -2;i<3;i++) {
        vec2 g = mg+vec2(i, j), v = g+vec2(h2(n+g), h2(n+g+17.))-f;
        if (dot(mr-v, mr-v)>1e-5) md = min(md, dot(.5*(mr+v), normalize(v-mr)));
    }
    // A closer site outside the initial search can flip the signed distance.
    // The crack's exponential falloff needs its magnitude on either side.
    return vec2(abs(md), id);
}
void main() {
    vec2 p = uv*2.-1.;
    vec3 d = normalize(CW_+CU*p.x*ASP*TF+CV*(p.y-SHY)*TF);
    if (d.y>-EYE.y/coast(atan(d.x, -d.z))+.0045) {
        o = vec4(land(EYE, d, 1., 5), 1);
        return;
    }
    float t = (EYE.y+.02)/max(-d.y, 1e-4);
    vec2 g = (EYE+d*t).xz;
    float R = length(g), far = exp(-t*.05), nr = exp(-t*.13);
    vec2 n = (vec2(vn(g*1.3), vn(g*1.3+9.))-.5)*.040+(vec2(vn(g*6.), vn(g*6.+9.))-.5)*.026*far;
    vec3 r = normalize(vec3(d.x+n.x*.6, -d.y+abs(n.y)*.35, d.z+n.y*1.2));
    float F = .06+.80*power(1.-abs(d.y), 4.);
    vec3 c = t>62. ? vec3(.016, .032, .062)*(LOW+.9*A)*.6 : land(vec3(g.x, 0., g.y), r, .25, 3)*F
        *(.80+.40*vn(g*.8));
    // inside the ice: cracks at two depths and frozen bubbles
    vec3 lit = vec3(.030, .095, .19)*(.10+.9*exp(-R*R*.30))+vec3(.012, .070, .072)*A+vec3(.05, .17, .34)*RA
        *exp(-power((R-RING)/.9, 2.));
    float px = t*TF*2./RES.y/max(-d.y, .10);
    vec2 dp = d.xz/-d.y, wv = vec2(vn(g*7.), vn(g*7.+4.))*.045+vec2(vn(g*21.), vn(g*21.+4.))*.012;
    vec2 v1 = vor(g*.55+wv), v2 = vor((g+dp*.10)*1.5+wv*1.5+7.);
    float w1 = .0035+px*.42, w2 = .004+px*1.1, on = smoothstep(.30, .62, vn(g*.9+3.));
    float cr = exp(-power(v1.x/w1, 2.))*(.0035/w1*.6+.4)*(.45+.8*vn(g*5.))+.10*exp(-v1.x/.035)*vn(g*16.)
        *vn(g*47.)*2.+.40*on*exp(-power(v2.x/w2, 2.))*(.004/w2*.7+.3);
    float bb = 0.;
    {
        vec2 q = (g+dp*.03)*7.5, i = floor(q), f = fract(q)-.5;
        float z = h2(i+40.);
        if (z>.70 && vn(i*.13+2.)>.60) {
            vec2 of = vec2(h2(i+1.), h2(i+2.))*.5-.25;
            float rr = (.05+.15*power(h2(i+6.), 2.)), l = length(f-of), e = .02+px*7.5;
            bb += smoothstep(rr+e, rr-e, l)*(.30+.5*smoothstep(rr*.4, rr, l));
        }
    }
    c += lit*(cr*mix(.30, .50, A)+bb*.16)*nr;
    // the ring of the heartbeat
    float rg = RING>0. ? exp(-power((R-RING+.10*(vn(g*3.)-.5)*min(RING, 2.))/(.014+.013*RING), 2.))
        *(.25+1.5*vn(g*vec2(7., 7.)+3.)*vn(g*2.3))*smoothstep(1.2, 4.2, t)
        +.045*exp(-max(RING-R, 0.)/(.5+.12*RING))*step(R, RING) : 0.;
    c += rg*RA*vec3(.045, .20, .42)*(.55+.9*vn(g*9.)*far+.25*(1.-far));
    c += vec3(.05, .16, .34)*exp(-R*R*.9)*.10*RA;
    // light of the crystal on the ice
    float hh = max(CC.y, .0)+.22;
    vec2 cg = g-CC.xz;
    c += GLOW*(lit*cr*.8+vec3(1., .45, .18)*cr*.022)*hh*hh/(dot(cg, cg)*1.4+hh*hh)/(.6+hh);
    o = vec4(c, 1);
}
`;

export const ice = `
in vec3 P, N, Nf, Q;
in vec2 su;
flat in vec4 inf;
flat in vec4 lit;
flat in float pt;
out vec4 o;
uniform vec3 EYE, HP;
uniform float T, MIR, A, LOW, BA, PH;
${noise}
const vec3 KEY = normalize(vec3(-.55, .75, .50));
vec3 env(vec3 r) {
    vec3 c = mix(vec3(.004, .010, .028), vec3(.020, .050, .115), smoothstep(-.2, .9, r.y));
    c += vec3(.9, 1.25, 1.6)*smoothstep(.90, .985, dot(r, KEY))+vec3(.20, .42, .80)*smoothstep(.86, .98,
        dot(r, normalize(vec3(.75, .35, .35))));
    c += A*(vec3(.05, .75, .52)*exp(-power((r.y-.42+.18*sin(r.x*5.))/.16, 2.))+vec3(.42, .16, .75)
        *exp(-power((r.y-.75)/.16, 2.)))*.75*smoothstep(.5, -.6, r.z);
    return c;
}
void main() {
    vec3 e = P;
    vec3 eye = EYE;
    if (MIR>0.) eye.y = -.04-eye.y;
    vec3 V = normalize(eye-e);
    if (dot(Nf, V) <= 0.) discard;
    bool hot = inf.z>.5;
    float s = su.x, u = abs(su.y), near = min(u, min(abs(u-.55), .5)), left = hot ? inf.x-s : inf.x
        -(.72*s+.55*near);
    float fw = max(fwidth(left), 1e-4);
    if (left<0.) discard;
    float age = inf.y-(1.-s)*.6-.10*sin(s*17.+pt*2.1)*cos(su.y*5.+pt), n1 = vn(vec2(s*26., su.y*9.)+pt*7.),
        n2 = vn(vec2(s*70., su.y*26.)+pt*3.), n3 = vn(vec2(s*190., su.y*70.)+pt*5.);
    // the petal dissolves from the tip to the base
    float keep = 1.-smoothstep(-.02, .26, age+.22*(n2-.5));
    if (keep <= 0.) discard;
    vec3 Nn = normalize(mix(normalize(Nf+1e-6), normalize(N+Nf*1e-3+1e-6), .70)
        +.10*(vec3(n1, n2, vn(vec2(s*40., su.y*60.)+pt))-.5));
    if (dot(Nn, V)<0.) Nn = normalize(Nn-1.02*dot(Nn, V)*V);
    float cs = clamp(dot(Nn, V), 0., 1.), Fr = .03+.97*power(1.-cs, 5.);
    vec3 R = reflect(-V, Nn), c;
    float a;
    float r = length(Q-HP);
    float sp = power(max(dot(R, KEY), 0.), 110.)*4.5+power(max(dot(R, normalize(vec3(.75, .35, -.55))), 0.), 70.)
        *1.8;
    if (hot) {
        c = mix(vec3(1.35, .42, .14), vec3(1.9, 1.25, .70), s)*(.30+.55*inf.w)*(.35+.65*cs)+Fr*env(R)+sp*.4;
        a = .92;
    } else {
        float ed = max(1.-u, 0.);
        // frost on the tips, the rim and the veins, clear ice between them
        float fr = clamp(smoothstep(.56, 1.10, s+.30*u*s+.46*(n1*.6+n2*.4-.5))*.92+.60*smoothstep(.14, .0, ed
            +.05*(n2-.5))+.20*smoothstep(.05, .0, abs(u-.55))+.22*smoothstep(.035, .0, u), 0., 1.);
        float df = power(max(dot(Nn, KEY)*.55+.45, 0.), 1.6), bk = power(max(-dot(Nn, KEY)*.5+.5, 0.), 2.);
        vec3 sky = vec3(.030, .075, .160)*(.55+.45*Nn.y)*(.55+.45*LOW)+A*(vec3(.015, .130, .100)*max(Nn.y, 0.)
            +vec3(.060, .022, .110)*max(-Nn.z, 0.));
        vec3 li = vec3(.34, .46, .62)*df+sky*1.5;
        // light of the heart passing through the ice
        vec3 heart = (vec3(1.40, .52, .17)*exp(-r*r/.052)+vec3(.50, .26, .36)*.24*exp(-r*r/.17)
            +vec3(.045, .21, .46)*.95*exp(-r*r/.60))*inf.w;
        float str = .65+.7*vn(vec2(s*3.+pt, su.y*34.)), th = .35+.65*smoothstep(0., .5, ed);
        vec3 body = vec3(.012, .085, .205)*(.6+1.2*bk)*th*str+heart*(.42+.5*str)*th+vec3(.02, .10, .22)
            *power(1.-cs, 2.);
        vec3 frost = vec3(.74, .88, 1.)*li*(.72+.5*n3)+heart*.42;
        c = mix(body, frost, fr)+Fr*env(R)*(1.-.75*fr)*1.4+sp*(1.-.85*fr)*vec3(.8, .95, 1.1);
        c += vec3(.55, .85, 1.1)*(.42*exp(-ed/.020)+.16*exp(-max(1.-s, 0.)/.02))*(.35+li.b);
        // glitter
        float gl = h2(floor(vec2(s*150., su.y*60.))+pt*13.);
        c += step(.985, gl)*fr*vec3(.8, .95, 1.1)*.55*power(max(sin(gl*900.+dot(V, vec3(9., 7., 11.))*2.), 0.),
            6.);
        a = clamp(.40+.54*fr+.35*Fr+.12*th, 0., .97);
    }
    float sh = BA*exp(-power((r-PH*1.55)/.14, 2.));
    c *= 1.+1.1*sh;
    // sparks of light run along the veins when the heart beats
    if (!hot) {
        bool hero = lit.w<-90.;
        float R0 = length(P.xz), d = hero ? PH*1.55-r : (lit.w+.35-r*1.1)*.30;
        float go = (d>0. ? exp(-d/.30) : exp(-d*d/.0050))*(hero ? BA*(T>5. ? 1.9 : 1.) : 1.7*smoothstep(15., 6.,
            R0)*(T>7.6 ? .65 : 1.));
        if (go>.004) {
            float y = su.y+.085*(vn(vec2(s*7., pt*5.+floor(su.y*1.8+9.)))-.5)*smoothstep(0., .3, s), v = abs(y),
                w = max(fwidth(su.y), 1e-4), ws = max(fwidth(s), 1e-4);
            float m = min(v, abs(v-.55)), side = abs(fract((s-.20*abs(v-.275))*8.+pt*.37)-.5)/8.,
                hs = step(.35, h2(vec2(floor((s-.20*abs(v-.275))*8.+pt*.37), floor(y*3.6)+pt)));
            float br = .25+.75*smoothstep(.35, .70, vn(vec2(s*31., floor(y*3.6)+pt*3.))), taper = 1.-.65*s;
            float vw = .0125*taper+.6*w, core = exp(-power(m/vw, 2.))*min(1., .016/vw+.15)*br, sw = .0026+.6*ws,
                twig = hs*exp(-power(side/sw, 2.))*min(1., .003/sw)*br*smoothstep(.12, .30, s);
            vec2 G = vec2(s*62., (y+2.)*21.), id = floor(G), f = fract(G)-.5;
            float g = h2(id+pt*17.), g2 = h2(id+pt*5.+31.);
            f -= .5*vec2(g2-.5, fract(g*57.)-.5);
            float dens = .10*exp(-m/.16)+.55*exp(-m/.035)+.30*hs*exp(-side/.006), tw = .45+.55*sin(T*8.+g2*40.);
            float grain = step(1.-dens, g)*exp(-dot(f, f)*(14.+20.*g2))*(.5+2.6*power(g2, 5.))*max(tw, .1)
                *smoothstep(.07, .025, w);
            vec3 tint = mix(vec3(1.70, .86, .36), vec3(.50, 1.05, 1.45), smoothstep(.10, .62, r));
            c *= 1.-.30*min(go, 1.);
            c += tint*go*(2.1*core+1.1*twig+.30*exp(-m/.10)+9.*grain)*(.65+.35*cs)*smoothstep(1.02, .80, s);
        }
    }
    // the freezing edge while the petal grows
    c += vec3(.45, .95, 1.25)*exp(-left/.030)*.9*step(inf.x, 2.2)*(hot ? 0. : 1.);
    c += vec3(.5, .85, 1.2)*.9*smoothstep(.05, .20, age+.22*(n2-.5))*keep;
    if (P.y<-.02) discard;
    float m = MIR>0. ? MIR*exp(-P.y*.75) : 1.;
    float dist = length(P-EYE), fg = 1.-exp(-max(dist-8., 0.)/26.);
    c = c*lit.rgb*.62;
    c = mix(c, vec3(.004, .016, .032)*(LOW+A), fg*.75);
    a *= keep*m*smoothstep(0., 1.5*fw, left);
    c = clamp(c, vec3(0), vec3(6));
    if (any(isnan(c)) || isnan(a)) discard;
    o = vec4(c*a, a);
}
`;

export const quad = `
out vec2 uv;
void main() {
    vec2 p = vec2(gl_VertexID&1, gl_VertexID>>1)*2.;
    uv = p;
    gl_Position = vec4(p*2.-1., 0, 1);
}
`;

export const down = `
in vec2 uv;
uniform sampler2D S;
out vec4 o;
void main() {
    vec2 t = 1./vec2(textureSize(S, 0));
    vec4 c = texture(S, uv)*4.;
    for (int i = 0; i<4; i++) c += texture(S, uv+t*vec2(i&1, i>>1)*2.-t);
    for (int i = 0; i<4; i++) c += texture(S, uv+t*(vec2(i&1, i>>1)*4.-2.))*.5;
    o = c/10.;
}
`;

export const up = `
in vec2 uv;
uniform sampler2D S, B;
uniform float K;
out vec4 o;
void main() {
    vec2 t = 1./vec2(textureSize(S, 0));
    vec4 c = vec4(0);
    for (int y = -1; y<2; y++) for (int x = -1;x<2;x++) c += texture(S, uv+t*vec2(x, y))
        *float((2-abs(x))*(2-abs(y)));
    o = texture(B, uv)+c/16.*K;
}
`;

export const final = `
in vec2 uv;
uniform sampler2D S, B;
out vec4 o;
void main() {
    vec3 c = texture(S, uv).rgb*1.25+texture(B, uv).rgb*vec3(.85, .97, 1.12)*.24;
    float m = max(c.r, max(c.g, c.b));
    vec2 v = uv-.5;
    // keeps the hue when it gets bright
    vec3 x = 1.-exp(-1.45*c);
    vec3 h = c/max(m, 1e-4)*(1.-exp(-1.45*m));
    c = mix(x, h, .45);
    c += vec3(.0010, .0022, .0085)*(1.-.8*dot(v, v));
    c *= 1.-.55*dot(v, v);
    c = pow(clamp(c, 0., 1.), vec3(1./2.2));
    o = vec4(c+(fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453)-.5)*1.6/255., 1);
}
`;
