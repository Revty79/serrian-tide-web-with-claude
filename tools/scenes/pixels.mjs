// The pixel grid that every moving card picture is drawn on. All coordinates resolve to whole pixels.
import sharp from "sharp";
import { Buffer } from "node:buffer";
import { fileURLToPath } from "node:url";

const sources = {};
for (const name of ["warden", "guard", "bat", "fox", "wisp"]) {
  sources[name] = await sharp(fileURLToPath(new URL("sources/" + name + ".png", import.meta.url))).ensureAlpha().raw().toBuffer();
}

let width, height, data;
export function surface(w, h) {
  width = w;
  height = h;
  data = Buffer.alloc(w * h * 4);
  return data;
}

const colors = new Map();
function rgb(color) {
  if (!colors.has(color)) {
    const c = parseInt(color, 16);
    colors.set(color, [c >> 16, (c >> 8) & 255, c & 255]);
  }
  return colors.get(color);
}

const round = Math.round;
function blend(x, y, r, g, b, a) {
  x = round(x);
  y = round(y);
  if (x < 0 || x >= width || y < 0 || y >= height) return;
  const p = (y * width + x) * 4;
  const under = (1 - a) * data[p+3] / 255;
  const alpha = a + under;
  if (!alpha) return;
  data[p] = (a*r + under*data[p]) / alpha;
  data[p+1] = (a*g + under*data[p+1]) / alpha;
  data[p+2] = (a*b + under*data[p+2]) / alpha;
  data[p+3] = round(255 * alpha);
}
export function dot(x, y, color, a = 1) {
  const [r,g,b] = rgb(color);
  blend(x,y,r,g,b,a);
}
export function rect(x, y, w, h, color, a = 1) {
  for (let j=0;j<h;j++) for (let i=0;i<w;i++) dot(x+i,y+j,color,a);
}
export function line(x,y,u,v,color,size=1) {
  const n = Math.max(1,round(Math.max(Math.abs(u-x),Math.abs(v-y))));
  for(let i=0;i<=n;i++) rect(x+(u-x)*i/n, y+(v-y)*i/n, size,size,color);
}
export function poly(color,...points) {
  const ys = points.filter((_,i)=>i%2);
  for(let y=Math.ceil(Math.min(...ys));y<=Math.max(...ys);y++) {
    const xs=[];
    for(let i=0;i<points.length;i+=2) {
      const [x1,y1]=points.slice(i,i+2);
      const next=(i+2)%points.length, x2=points[next],y2=points[next+1];
      if((y1>y)!==(y2>y)) xs.push(round(x1+(x2-x1)*(y-y1)/(y2-y1)));
    }
    xs.sort((a,b)=>a-b);
    for(let k=1;k<xs.length;k+=2) rect(xs[k-1],y,xs[k]-xs[k-1]+1,1,color);
  }
}
export function oval(x,y,w,h,color,a=1) {
  for(let j=-h;j<=h;j++) {
    const r=round(w*Math.sqrt(1-(j/(h+.35))**2));
    rect(x-r,y+j,r*2+1,1,color,a);
  }
}
export function glow(x,y,r,color,strength=.5) {
  for(let i=-r;i<=r;i++) for(let j=-r;j<=r;j++) {
    const f=1-Math.hypot(i,j)/r;
    if(f>0) dot(x+i,y+j,color,strength*f*f);
  }
}
export function sky(a,b,h) {
  rect(0,0,width,height,a);
  for(let j=0;j<height;j++) rect(0,j,width,1,b,Math.min(1,j/h));
}
export function noise(x,y=0) {
  const n=Math.sin(x*31.493+y*13.485)*35298.384;
  return n-Math.floor(n);
}

// The licensed six-column movement sheets have a common (32,56) foot anchor.
export function sprite(name,x,y,index=0,scale=1,light=1.25) {
  const sheet=sources[name];
  for(let j=0;j<64*scale;j++) for(let i=0;i<64*scale;i++) {
    const u=index%6*64+Math.floor(i/scale), v=Math.floor(index/6)*64+Math.floor(j/scale);
    const p=(v*384+u)*4;
    if(!sheet[p+3]) continue;
    const value=k=>Math.min(255,sheet[p+k]*light);
    blend(x+i-32*scale,y+j-56*scale,value(0),value(1),value(2),sheet[p+3]/255);
  }
}
