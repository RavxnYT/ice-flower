// Pen paths from dedication.py. Every six numbers after the start describe
// a cubic Bézier segment in baseline coordinates.
const CAP_L = [
    [-20, -55, -31, -24, 47, -57, 44, -91,
     42, -113, 10, -94, 10, -53, 10, -17, 9, 4, -13, 4,
     -31, 4, -25, -14, -4, -9, 20, -4, 35, 14, 49, -10],
];
const LOWER_Y = [
    [-7, -10, 0, -21, 0, -57, 0, -33, 0, -14, -5, 1, 7, 0,
     19, -1, 30, -30, 30, -42],
    [30, -42, 30, -9, 33, 57, 8, 57, -10, 57, -4, 34, 18, 21,
     40, 8, 47, -15, 56, -34],
];
const LOWER_N = [
    [0, -34, 7, -48, 7, -42, 7, -26, 7, -15, 6, -6, 6, 0],
    [6, 0, 8, -15, 21, -43, 32, -43, 46, -43, 24, 0, 42, 0,
     50, 0, 57, -15, 65, -34],
];
const CAP_B = [
    [4, -83, 3, -49, 5, -17, -1, 0],
    [-22, -54, -50, -93, 49, -117, 52, -80, 54, -60, 24, -45, 10, -46,
     -4, -48, 57, -60, 58, -29, 59, 4, -17, 18, -17, -5,
     -17, -12, -10, -14, -7, -12],
];
const LOWER_O = [
    [25, -42, 5, -51, -9, -5, 10, 0, 29, 5, 42, -44, 25, -42,
     14, -41, 26, -17, 48, -32],
];
const LOWER_UL = [
    [0, -42, 1, -23, -6, 0, 7, 0, 19, 0, 31, -34, 31, -43],
    [31, -43, 31, -24, 26, 0, 38, 0, 50, 0, 74, -60, 74, -82,
     74, -111, 55, -82, 55, -39, 55, 0, 68, 13, 85, -16],
];
const LOWER_S = [
    [-5, -32, 6, -39, 9, -54, 5, -50, -4, -40, 24, -23, 23, -12,
     22, 3, -9, 7, -8, -9, -7, -21, 14, 24, 54, -13],
]

const NAME = [[0, CAP_L], [56, LOWER_Y], [112, LOWER_N], [177, LOWER_N],
        [305, CAP_B], [377, LOWER_O], [428, LOWER_UL], [512, LOWER_O], [565, LOWER_S]]

export function lettering() {
  const ink=[];
  function line(x1,y1,x2,y2,taper=false) {
    const n=Math.ceil(Math.hypot(x2-x1,y2-y1)/.65);
    for(let i=0;i<n;i++){
      const k=i/n;
      ink.push(540+x1+k*(x2-x1),1446+y1+k*(y2-y1),taper?5-3*k:6,0);
    }
  }
  function arc(x,y,rx,ry,start,end,n) {
    for(let i=0;i<n;i++){
      const t=start+(end-start)*i/n;
      ink.push(x+rx*Math.cos(t),y+ry*Math.sin(t),6,0);
    }
  }
  line(-43,12,-43,-12);
  line(-43,-12,-28,-12);
  line(-43,-1,-31,-1);
  arc(540,1446,11,12,0,2*Math.PI,112);
  line(29,12,29,-12);
  line(29,-12,37,-12);
  arc(577,1441,7,7,-Math.PI/2,Math.PI/2,32);
  line(37,2,29,2);
  line(36,2,45,12);
  for(const side of [-1,1]) line(side*72,0,side*185,0,true);

  // Resample along the pen path so that its speed and luminosity stay even.
  const first=ink.length;
  for(const [offset,letter] of NAME) for(const stroke of letter){
    let previous, left=0;
    for(let i=0;i+7<stroke.length;i+=6) {
      for(let k=0;k<=80;k++){
        const t=k/80, u=1-t;
        const at=j=>u**3*stroke[j]+3*t*u*u*stroke[j+2]+3*t*t*u*stroke[j+4]+t**3*stroke[j+6];
        const x=540+1.32*(offset+at(i)-.38*at(i+1)-300);
        const y=1630+1.32*at(i+1);
        if(previous){
          const dx=x-previous[0],dy=y-previous[1],length=Math.hypot(dx,dy);
          for(;left<length;left+=.65){
            ink.push(previous[0]+dx*left/length,previous[1]+dy*left/length,
                     5.5+10*Math.max(0,dy/length)**2,0);
          }
          left-=length;
        }
        previous=[x,y];
      }
    }
  }
  for(let i=first;i<ink.length;i+=4) ink[i+3]=.12+.88*(i-first)/(ink.length-first-4);
  return ink;
}
