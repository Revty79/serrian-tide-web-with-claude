import { dot, rect, line, poly, oval, glow, noise, sky } from "./pixels.mjs";

export const ink="151022", gold="f4b44e", shine="ffed9d", wood="804137", dark="452335";

export function star(x,y,c,n=1) {
  line(x-n,y,x+n,y,c);
  line(x,y-n-1,x,y+n+1,c);
  dot(x,y,"ffffff");
}
export function lamp(x,y,t=0) {
  rect(x-3,y-4,7,10,ink);
  rect(x-4,y-4,9,2,"9c5737");
  rect(x-2,y-2,5,6,"fc7e21");
  rect(x-1,y-2,2,5,shine);
  rect(x-3,y+4,7,1,gold);
  dot(x,y-6,gold);
  glow(x,y,17+t%3,"ff8917",.63);
  rect(x-1,y-1,2,3,"fffccb");
}
export function pine(x,y,h,wind=0,tint=0) {
  h=Math.round(h);
  const [dark,low,mid,top] = [
    ["10243a","174251","227064","6db86f"],
    ["10142c","1c2644","24466a","407883"],
    ["123745","1e6852","45a558","c2e770"],
  ][tint];
  rect(x-1,y-6,3,7,"392335");
  for(let k=3;k>=0;k--){
    const u=x+(k<2?wind:0), a=y-h+Math.round(h*k*.17);
    const w=Math.max(2,Math.round(h*(.12+k*.04))), b=a+Math.round(h*.36);
    poly(dark,u,a-1,u+w,b,u+1,b+2,u-w,b);
    poly(low,u,a,u+w-2,b-2,u-1,b,u-w+1,b-1);
    poly(mid,u,a,u+1,b-5,u-2,b-3,u-w+1,b-1);
    line(u,a,u-w+2,b-4,top);
    for(let i=1;i<w;i+=3) {
      dot(u-i,b-3-i%3,top);
      rect(u+i,b-1,1,2,dark);
    }
  }
}
export function peak(x,y,h,shadow="324572",sun="8593c4") {
  const p=y-h;
  poly(shadow,x-h,y,x-4,p+7,x,p,x+5,p+7,x+h,y);
  poly(sun,x-h,y,x-4,p+7,x,p,x-2,p+14,x-7,p+20,x-5,p+19,x-11,y);
  poly("e4f6ff",x-11,p+15,x,p,x+8,p+12,x+3,p+10,x,p+6,x-3,p+12,x-4,p+9);
  poly("b2c8eb",x,p,x+8,p+12,x+3,p+10,x,p+7);
}

export function platform(x,y,w,h,base,rim,light,depth=6) {
  oval(x,y+depth+1,w,h,ink);
  oval(x,y+depth,w,h,base);
  for(let i=-w+1;i<w;i+=3) {
    const bottom=y+Math.round(h*Math.sqrt(1-(i/w)**2));
    rect(x+i,bottom,2,depth,noise(i,y)>.45?rim:ink,.6);
  }
  oval(x,y+1,w,h,rim);
  oval(x,y,w,h,light);
  oval(x,y,w-1,h-1,rim);
  for(let i=0;i<95;i++) {
    const u=Math.round(noise(i)*w*2-w),v=Math.round(noise(i,3)*h*2-h);
    if((u/w)**2+(v/h)**2<.82) rect(x+u,y+v,1+i%3,1,i%2?light:base,.48);
  }
}
export function crate(x,y,w=13) {
  rect(x,y,w,w,ink);
  rect(x+1,y+1,w-2,w-2,wood);
  for(let i=3;i<w;i+=3) rect(x+i,y+1,1,w-2,dark);
  line(x+1,y+w-2,x+w-2,y+1,"c87938",2);
  rect(x,y,w,2,"cb8543");
  rect(x,y+w-2,w,2,"9c5533");
  rect(x+2,y,3,1,shine);
}
export function forest(x,y,count,size,seed,tint=1) {
  for(let i=0;i<count;i++) pine(x+i*7,y+i%3,size*(.55+noise(i,seed)*.6),0,tint);
}

function shelves(x,y,n) {
  rect(x,y,n,65,ink);
  for(let j=0;j<4;j++){
    for(let i=2;i<n-4;i+=4) {
      const h=6+Math.floor(noise(i,j)*7), u=y+13+j*16;
      rect(x+i,u-h,3,h,["8a3e43","3f6970","a4753a","553660","774141"][(j+i)%5]);
      rect(x+i,u-h+2,3,1,gold,.6);
      rect(x+i,u-2,3,1,shine,.45);
    }
    rect(x,y+13+j*16,n,3,dark);
    rect(x,y+13+j*16,n,1,"b17147");
  }
}
function columns(x) {
  rect(x,0,13,72,ink);
  rect(x+1,0,11,70,"40335f");
  rect(x+3,0,3,70,"625488");
  rect(x+9,0,2,70,"302749");
  for(const y of [12,15,62,68]) {
    rect(x-2,y,17,4,"45345b");
    rect(x-2,y,17,1,"ac845f");
    rect(x,y,5,1,shine);
  }
}
function paving(top,color,edge) {
  rect(0,top,176,96-top,color);
  for(let j=0;j<10;j++) {
    const y=top+j*6;
    for(let i=-1;i<12;i++) {
      const x=i*16+(j%2)*8;
      rect(x,y,15,5,edge,.32+noise(i,j)*.5);
      rect(x+1,y,12,1,"ffd294",.14);
      rect(x+2,y+1,2,1,"fff6bc",.12);
    }
  }
}
function village(x,y,w,roof) {
  rect(x,y-10,w,12,"774b4a");
  rect(x+2,y-10,w-6,12,"d99361");
  rect(x+w-7,y-19,3,10,"613748");
  poly(ink,x-4,y-9,x+4,y-18,x+w-4,y-18,x+w+3,y-9);
  poly(roof,x-3,y-10,x+4,y-18,x+w-5,y-18,x+w+1,y-10);
  for(let j=1;j<8;j+=2) rect(x+3-j*.6,y-18+j,w-8+j,1,"ffc87e",.38);
  for(let j=4;j<w-3;j+=6) {
    rect(x+j,y-8,4,6,dark);
    rect(x+j+1,y-7,2,4,shine);
    glow(x+j,y-6,7,"ffbb44",.45);
  }
}

export function backdrop(id) {
  const themes={
    heavens:["0a102a","6d46a4"], realms:["172544","f4ad66"], worlds:["164578","94dcdf"],
    admin:["17142b","a66a3a"], commons:["0d1126","394d7b"],
    convergence:["140e26","b23936"], shop:["482957","ffba70"],
    tavern:["1c1020","6d3a2b"], hall:["0d1126","3b4a78"], golden:["4a2a5a","ffb765"],
    stars:["070a24","3c3f92"], mist:["1d2c3a","7f9a94"],
  };
  sky(...themes[id],54);
  if(id!=="tavern"&&id!=="mist") for(let i=0;i<95;i++) dot(noise(i)*176,noise(i,4)*45,"fff4bc",noise(i,2));
  switch(id) {
    case "heavens":
      for(let j=0;j<15;j++) {
        oval(12*j,46+noise(j)*10,13,5,"df93ff",.3);
        line(4*j,48+j,35+j,48+j,"654899");
      }
      paving(59,"221934","564576");
      for(const x of [4,32,131,159]) columns(x);
      for(const x of [23,152]) {
        line(x,0,x,35,"bd8650");
        lamp(x,35);
      }
      for(let i=0;i<15;i++) star(45+noise(i,1)*88,noise(i,2)*38,"f3d3ff");
      break;
    case "admin":
      for(let i=0;i<5;i++) {
        const x=i*17+46;
        rect(x,0,14,44,"302646");
        rect(x+2,7,10,34,"996381");
        line(x+2,25,x+10,15,"ffbc73");
        line(x+3,15,x+11,25,"ffbc73");
      }
      shelves(0,-2,48);
      shelves(128,-2,48);
      paving(62,"311b28","6b3835");
      for(const x of [34,130]) {
        columns(x);
        lamp(x+6,35);
      }
      for(const x of [5,151]) for(let j=0;j<4;j++) rect(x+j%2*2,72-j*4,17,3,j%2?"b6703a":"86403b");
      break;
    case "shop":
      for(let i=0;i<12;i++) village(i*17,34+i%4*2,18,"853d41");
      for(let i=0;i<7;i++) village(i*29-4,55+i%3*3,27,"b64737");
      paving(58,"663644","be7552");
      for(let j=0;j<16;j++){
        const y=6+Math.sin(j/5)*12,x=j*12;
        line(x,y,x+12,6+Math.sin((j+1)/5)*12,dark);
        poly(j%2?"e8b344":"a53238",x,y,x+7,y,x+3,y+9);
      }
      for(const x of [15,153]){
        rect(x,35,3,35,dark);
        lamp(x+1,32);
        crate(x-6,61,16);
        crate(x+4,73);
      }
      break;
    case "convergence":
      for(let i=0;i<18;i++) {
        const x=i*11;
        poly("301931",x-12,51,x,noise(i)*34+12,x+10,51);
        poly("21152b",x-10,0,x+8,0,x,noise(i,6)*25+3);
      }
      rect(0,50,176,48,"852239");
      for(let j=0;j<210;j++) rect(noise(j)*176,50+noise(j,6)*46,1+j%8,1,["eb4832","ffad38","591c37"][j%3]);
      paving(73,"231628","4c2b40");
      for(const x of [2,23,139,161]){
        columns(x);
        glow(x+5,51,35,"ff6021",.65);
        lamp(x+5,44);
      }
      break;
    case "tavern":
      for(let i=0;i<16;i++) {
        rect(i*11,0,10,60,i%3?"4a2a2c":"543032");
        rect(i*11,0,1,60,"2b1720"); rect(i*11+4,(i*7)%40,1,14,"6b4038",.6);
      }
      rect(0,8,176,5,"2b1720"); rect(0,8,176,1,"a8643c");
      rect(0,40,176,2,"2b1720");
      for(const x of [12,136]) {
        rect(x-2,16,32,23,"2b1720"); rect(x,18,28,19,"1b2b5a");
        oval(x+19,24,4,4,"fff1c9"); for(let i=0;i<9;i++) dot(x+1+noise(i,x)*26,19+noise(i,x+1)*15,"fff4bc",.8);
        rect(x+13,18,2,19,"2b1720"); rect(x,26,28,2,"2b1720"); rect(x-3,38,34,3,"a8643c");
      }
      for(const x of [48,120]) {
        rect(x-10,30,26,3,wood); rect(x-10,30,26,1,"d98a4a");
        for(let i=0;i<5;i++) { rect(x-8+i*5,25-i%2,3,5+i%2,["3f8f8a","b8433f","d9a441","7455a8","5d8f4a"][(i+x)%5]); dot(x-8+i*5,26,"fff6d0"); }
      }
      paving(60,"2c1820","7a4630");
      for(const x of [2,166]) { rect(x,0,8,66,"2b1720"); rect(x+1,0,5,66,"6b3d31"); rect(x+2,0,1,66,"a8643c"); }
      for(const x of [60,112]) { line(x,0,x,13,"6b4a3a"); lamp(x,18); }
      crate(20,66,15); crate(146,67,14);
      break;
    case "hall":
      for(let j=0;j<11;j++) for(let i=-1;i<12;i++) {
        const x=i*16+(j%2)*8; rect(x,j*6,15,5,"2b3659",.5+noise(i,j)*.5); rect(x+1,j*6,13,1,"5b6c9c",.35);
      }
      for(const x of [24,136]) {
        rect(x-10,14,22,46,"10142c"); oval(x,15,10,9,"10142c"); oval(x,16,8,7,"1e2a4e"); rect(x-8,17,17,43,"1e2a4e");
        rect(x-1,8,2,52,"10142c"); for(let y=22;y<60;y+=9) rect(x-8,y,17,1,"10142c");
      }
      paving(61,"161b33","44507c");
      for(const x of [2,48,120,162]) { columns(x); glow(x+5,38,24,"ff8a2a",.5); lamp(x+5,36); }
      break;
    case "golden":
      oval(88,44,26,24,"ffe9a8"); oval(88,44,23,21,"fff6cf"); glow(88,44,60,"ffce6a",.55);
      for(let j=0;j<9;j++) rect(noise(j)*150,10+j*4,18+noise(j,2)*40,1,"ffd9a0",.45);
      for(const [x,h] of [[22,24],[48,15],[140,21],[164,13]]) { poly("7a4462",x-h*1.3,60,x,60-h,x+h*1.3,60); poly("d98a5a",x-h*1.3,60,x,60-h,x-h*.25,60); }
      for(let k=0;k<4;k++) for(let x=0;x<176;x++) {
        const y=58+k*9+Math.round(Math.sin(x/(17+k*5)+k*2)*(2+k));
        rect(x,y,1,40,["b0603f","c4733f","a65a3c","87443a"][k]); dot(x,y,"ffd489",.85); if((x+k*5)%7===0) rect(x,y+3+k,3,1,"ffd489",.3);
      }
      break;
    case "stars":
      for(let i=0;i<90;i++) dot(noise(i,9)*176,noise(i,8)*56,["cfe3ff","ffe7b0","d9b8ff"][i%3],.4+noise(i,7)*.6);
      for(let x=0;x<176;x++) { const y=18+Math.round(Math.sin(x/21)*6+Math.sin(x/9)*2); for(let j=0;j<16;j++) dot(x,y+j,j<7?"62ffd0":"7f8bff",.26*(1-j/16)); }
      for(let i=0;i<7;i++) star(10+i*25,6+noise(i,3)*28,"e6efff",i%3?0:1);
      oval(24,17,7,7,"dfe8ff"); oval(27,15,6,6,"161a45"); glow(24,17,20,"9fb7ff",.35);
      for(const x of [12,40,136,160]) peak(x,62,12+noise(x)*12,"1b2150","4b5396");
      rect(0,60,176,40,"18235c");
      for(let j=0;j<190;j++) rect(noise(j)*176,61+noise(j,7)*35,2+j%7,1,["8ea8ff","62ffd0","2b3a86"][j%3],.35);
      break;
    case "mist":
      oval(128,18,10,10,"dfe8dc",.7); glow(128,18,30,"e8f2e0",.35);
      for(const x of [12,44,92,150]) peak(x,60,20+noise(x)*14,"3d5560","6f8a8a");
      for(let k=0;k<3;k++) forest(k*4,58+k*5,25,13+k*3,k+3,k===2?0:1);
      rect(0,64,176,32,"2c4440");
      for(let j=0;j<230;j++) rect(noise(j)*176,64+noise(j,7)*32,2+j%6,1,["4f7257","6f9468","233733"][j%3],.6);
      for(let k=0;k<5;k++) for(let x=0;x<176;x++) { const y=34+k*9+Math.round(Math.sin(x/(19+k*3)+k)*3); for(let j=0;j<5;j++) dot(x,y+j,"dcebe4",.14); }
      for(const x of [6,158]) { rect(x,38,11,32,"2b3b40"); rect(x+1,38,9,32,"8b9a92"); rect(x+2,38,2,32,"b8c4b4"); rect(x+7,38,2,32,"66766f"); rect(x-2,68,15,4,"8b9a92"); poly("4f7257",x,38,x+6,46,x+11,39,x+11,36,x,35); }
      break;
    default: {
      const day=id==="worlds", dusk=id==="realms";
      oval(131,20,9,9,day?"fff8bd":"fff1c9");
      glow(131,20,32,day?"ffeea5":"ffd47c",.45);
      for(const x of [9,45,81,110,158]) peak(x,57,18+noise(x)*20,day?"3c7797":"323052",day?"85aac3":"755674");
      forest(2,56,26,16,6,day?0:1);
      rect(0,57,176,40,day?"217a9b":"253c60");
      for(let j=0;j<160;j++) rect(noise(j)*176,57+noise(j,7)*42,2+j%7,1,j%3?"ddfbff":"191c39",.27);
      if(!day) paving(68,dusk?"45323a":"191628",dusk?"90583a":"4c3141");
      for(const x of [1,139]) {
        forest(x,70,6,46,x,day?0:1);
        pine(x+16,83,69,0,day?0:1);
        if(!day) {
          crate(x+21,70);
          if(dusk) {
            rect(x+16,40,2,35,wood);
            lamp(x+16,43);
          }
        }
      }
    }
  }
  for(let x=0;x<176;x++) for(let y=0;y<96;y++) {
    const edge=Math.abs(x-88)/88;
    dot(x,y,"0a0921",.1+.34*edge**3+.36*(Math.abs(y-48)/48)**4);
  }
}
