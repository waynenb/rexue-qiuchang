'use strict';
const TAU=2*Math.PI,ink='#101b40';
const keepers=[];
function cutKeeper(src){
  if(!src?.width)return;
  for(const [x,y,w,h] of [[12,115,479,797],[506,199,1024,514]]){
    const layer=document.createElement('canvas');layer.width=w;layer.height=h;
    const c=layer.getContext('2d');c.drawImage(src,x,y,w,h,0,0,w,h);
    const pixels=c.getImageData(0,0,w,h),d=pixels.data;
    for(let i=0;i<d.length;i+=4){
      const diff=d[i+1]-Math.max(d[i],d[i+2]);
      if(diff>20){
        d[i+3]=Math.max(0,255-(diff-20)*1.35);
        d[i+1]=Math.min(d[i+1],(d[i]+d[i+2])/2+12)
      }
    }
    c.putImageData(pixels,0,0);keepers.push(layer)
  }
}
function paint(c,fill,line,width=1){
  if(fill){c.fillStyle=fill;c.fill()}
  if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
}
function path(c,points,fill,line,width){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(fill)c.closePath();paint(c,fill,line,width)
}
function segment(c,x,y,u,v,col,width){path(c,[x,y,u,v],null,col,width)}
function ellipse(c,x,y,a,b,fill,line,width){
  c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);paint(c,fill,line,width)
}
function circle(c,x,y,r,fill,line,width){ellipse(c,x,y,r,r,fill,line,width)}
function box(c,x,y,w,h,r,fill,line,width){
  c.beginPath();c.roundRect(x,y,w,h,r);paint(c,fill,line,width)
}
function fade(c,y0,y1,...colors){
  const g=c.createLinearGradient(0,y0,0,y1);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
}
function sphere(c,b,football,rotation){
  const {x,y,r}=b;
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  const g=c.createRadialGradient(-45,-56,7,-20,-30,132);
  const colors=football?['#fff','#f4f8ff','#b8d4f3','#6285b5']:['#ffbd4c','#ff7b16','#ed400c','#9d1c0b'];
  colors.forEach((v,i)=>g.addColorStop([0,.48,.79,1][i],v));
  circle(c,0,0,98,g,ink,4);c.save();c.beginPath();c.arc(0,0,97,0,TAU);c.clip();
  c.rotate(rotation);
  if(football){
    c.rotate(-.23);
    for(let i=0;i<5;i++){
      path(c,[0,-35,0,-72,-36,-93],null,ink,2.6);
      path(c,[0,-72,36,-93,22,-101,-22,-101,-36,-93],'#15203c',ink,3);
      path(c,[0,-72,-29,-89,-14,-80],'#414d6c');
      path(c,[34,-92,57,-77],null,ink,2.5);
      c.rotate(TAU/5)
    }
    const pent=[];
    for(let i=0;i<5;i++)pent.push(37*Math.sin(i*TAU/5),-37*Math.cos(i*TAU/5));
    path(c,pent,fade(c,-37,34,'#3c485f','#101327','#131930'),ink,2)
  }else{
    c.rotate(-.38);
    for(let i=0;i<2;i++){
      c.scale(1,-1);c.beginPath();c.moveTo(-94,-41);c.bezierCurveTo(-25,-27,17,-73,26,-101);paint(c,null,'#451e18',6)
    }
    c.beginPath();c.moveTo(-103,3);c.quadraticCurveTo(10,-5,104,3);paint(c,null,'#411e20',6);
    c.beginPath();c.moveTo(-21,-101);c.bezierCurveTo(-50,-47,-48,40,-21,101);paint(c,null,'#411e20',6);
    for(let y=-96;y<99;y+=7)for(let x=-96;x<99;x+=7)circle(c,x+(y%2)*2,y,1.25,'#541e0826')
  }
  c.restore();
  c.beginPath();c.arc(0,0,91,3.65,5.38);paint(c,null,'#fff9de91',4);
  c.beginPath();c.arc(0,0,89,.4,1.45);paint(c,null,'#09133a32',9);
  c.restore()
}
function gym(c,m){
  const {w,mid}=m;
  c.save();c.beginPath();c.rect(0,510,w,290);c.clip();
  c.fillStyle=fade(c,510,800,'#fcac4c','#ffcf77','#ec8c32');c.fillRect(0,510,w,290);
  for(let i=0;i<27;i++){
    const t=i/27,y=510+290*t*(.37+.63*t),step=4+14*t;
    c.fillStyle=i%2?'#9c420e15':'#fff5ce25';c.fillRect(0,y,w,step);
    segment(c,0,y,w,y,'#82320e35',1);
    for(let x=(i*79)%182-226;x<w;x+=Math.floor(155+i*7)){
      segment(c,x,y,x+(x-mid)*.022,y+step,'#8f3d1e4a',1)
    }
  }
  const r=Math.min(182,w*.31);
  path(c,[mid-r,516,mid+r,516,mid+r*1.61,669,mid-r*1.61,669],fade(c,510,670,'#0868c6','#1099ea'),'white',5);
  ellipse(c,mid,668,r*1.61,48,null,'white',4);
  ellipse(c,mid,553,r*.68,15,null,'#daf7ff',3);
  ellipse(c,mid,567,r*3.22,214,null,'#fffbec',6);
  segment(c,0,516,w,516,'#fff6dd',6);
  c.restore();
}
function backboard(c,m){
  const {r}=m,{x,y}=m.hoop();
  ellipse(c,x+24,535,126*r/60,12,'#0b234542');
  const stem=r*.4;
  box(c,x-stem/2,y,stem,530-y,4,'#243e78',ink,4);
  box(c,x-stem*.5,y+14,stem*.28,506-y,2,'#85bfe0');
  box(c,x-stem*.98,432,stem*1.96,102,5,'#0954be',ink,4);
  segment(c,x-stem*.66,438,x-stem*.66,522,'#3b97ed',5);
  c.save();c.translate(x,y);c.scale(r/60,r/60);
  box(c,-159,-139,318,164,10,'#0b3678',ink,6);
  box(c,-155,-145,310,161,9,fade(c,-145,18,'#78d9feda','#daffffeb'),ink,6);
  path(c,[-142,-132,-78,-132,-140,-42],'#ffffff9c');
  path(c,[57,-134,93,-134,-5,5,-41,5],'#ffffff55');
  box(c,-145,-135,290,141,4,null,'#fff',7);
  box(c,-64,-79,128,79,1,null,'#ef3a13',8);
  box(c,-32,-13,64,22,3,'#d4370f',ink,3);
  for(const a of [-1,1])for(const b of [-123,-6])circle(c,a*133,b,3.5,'#476688');
  ellipse(c,0,0,60,11,null,ink,12);
  ellipse(c,0,0,60,11,null,'#ff5914',7);
  c.restore()
}
function basketNet(c,m){
  const {r}=m,{x,y}=m.hoop();
  const swish=m.phase==='result'&&m.success?Math.max(0,1-m.timer*3):0;
  const pull=Math.sin(swish*Math.PI);
  c.save();c.translate(x,y);c.scale(r/60,r/60);
  for(let pass=0;pass<2;pass++){
    for(let k=0;k<=10;k++){
      const u=k/5-1;
      for(const d of [-1,1]){
        const v=u+d*.48;
        const end=(Math.abs(v)>1?2*Math.sign(v)-v:v);
        path(c,[u*57,9-7*u*u,(u+end)*21,43,end*(34+pull*8)+pull*9,81+pull*21-4*end*end],null,pass?'white':'#17356082',pass?2.9:5.6);
      }
    }
    c.beginPath();c.ellipse(0,0,60,11,0,0,Math.PI);paint(c,null,pass?'#ff5314':ink,pass?8:13)
  }
  segment(c,-30,10,18,10,'#ffba51',2);
  c.restore()
}
function grass(c,m){
  const y=m.line-5;
  c.fillStyle=fade(c,y,800,'#9ad942','#54be3d','#179853');c.fillRect(0,y,m.w,800-y);
  for(let i=-10;i<10;i+=2){
    const a=m.w*.09,b=m.w*.22;
    path(c,[m.mid+a*i,y,m.mid+a*(i+1),y,m.mid+b*(i+1),800,m.mid+b*i,800],'#00663d25')
  }
  for(let i=0;i<375;i++){
    const v=(i*113%389)/389,x=(i*i*137%1559)/1559*m.w,yy=mix(y,800,v);
    segment(c,x,yy,x+v*5,yy-1,i%2?'#226b461b':'#d6ff902b',.9+v)
  }
  segment(c,0,m.line,m.w,m.line,'white',6);
  const u=m.field*.83;
  path(c,[m.mid-u,m.line,m.mid-1.4*u,m.line+64,m.mid+1.4*u,m.line+64,m.mid+u,m.line],null,'#f6ffeb',5);
  ellipse(c,m.mid,682,26,7,'#f8fff3');
  c.save();c.beginPath();c.rect(0,690,m.w,110);c.clip();
  ellipse(c,m.mid,612,m.field*1.24,155,null,'#f8fff3',6);c.restore()
}
function goal(c,m){
  const {field:w,mid:x}=m,h=w/3,y=515-h,u=w/100;
  c.save();c.translate(x,y);
  path(c,[-w*.5,h,w*.5,h,w*.43,h*.87,-w*.43,h*.87],'#123f606e');
  box(c,-w/2,0,w,h,0,'#12386759');
  const ripple=m.phase==='result'&&m.success?Math.sin(m.timer*19)*Math.exp(-m.timer*5)*u*2:0;
  const net='#fffD';
  for(let i=0;i<=36;i++){
    const a=(i/36-.5)*w;
    path(c,[a,0,a+ripple,h*.91,a,h],null,net,u*.18)
  }
  for(let i=0;i<=12;i++){
    const a=i*h/12;
    path(c,[-w/2,a,0,a+ripple,w/2,a],null,net,u*.18)
  }
  for(const a of [-1,1])path(c,[a*w/2,0,a*w*.45,h*.9,a*w/2,h],null,'#c1e6ed',.56*u);
  segment(c,-w*.45,h*.9,w*.45,h*.9,'#c1e6ed',u*.52);
  for(const [color,width] of [['#15365f',2.47],['#b7d6f6',1.99],['#fff',1.49]])
    path(c,[-w/2,h,-w/2,0,w/2,0,w/2,h],null,color,u*width);
  c.restore()
}
function keeper(c,m){
  const {field:w,mid}=m,s=m.shot;
  const moving=m.phase!=='ready';
  const t=moving?(m.phase==='shoot'?m.timer/m.duration:1):0;
  const dir=moving?s.dir:1;
  const lean=clamp((t-.17)*1.32,0,1);
  const start=mid+(moving?s.start:m.keeper())*w;
  const dive=moving&&s.dive&&t>.39;
  const bodyH=w*.255;
  c.save();
  if(dive){
    const stop=start+dir*w*s.reach;
    const reach=bodyH*1.26;
    const tx=mix(start+dir*reach*.54,stop,lean),ty=515-w*mix(.14,clamp(s.y,.105,.252),lean)+
       (m.phase==='result'?Math.min(1,m.timer*2.9)*w*Math.max(0,clamp(s.y,.105,.252)-.104):0);
    ellipse(c,tx-dir*reach*.46,520,w*.147,w*.013,'#003b4c66');
    c.translate(tx,ty);c.scale(dir,1);
    if(s.y<.15)c.rotate(.35);
    c.drawImage(keepers[1],-reach,-reach*.11,reach,reach*.502)
  }else{
    const tx=start+(moving?dir*Math.min(s.reach,.052)*w*lean:0);
    const up=moving?clamp((s.y-.215)*w*lean,0,w*.073):Math.sin(m.clock*7)*w*.004;
    ellipse(c,tx,520,w*.092,w*.013,'#003b4c66');
    c.drawImage(keepers[0],tx-bodyH*.30,519-bodyH-up,bodyH*.6,bodyH)
  }
  c.restore()
}
function aimLine(c,m){
  if(m.phase!=='ready'||!m.cross)return;
  const {x,y}=m.cross;
  for(let i=1;i<15;i++){
    const p=m.flight(i/15,m.cross);
    circle(c,p.x,p.y,5-i*.13,'#ffffffea','#182b6982',1.7)
  }
  const r=Math.min(22,m.field*.042);
  const aligned=m.mode===0&&m.basketAim().hit;
  if(aligned)circle(c,x,y,r,'#0bf275aa');
  for(const [col,lw] of [[ink,7],[aligned?'#37ff80':'#ffde19',4]]){
    circle(c,x,y,r,null,col,lw);
    for(let n=0;n<4;n++){
      const a=n*Math.PI*.5;
      segment(c,x+r*.71*Math.cos(a),y+r*.71*Math.sin(a),x+r*1.35*Math.cos(a),y+r*1.35*Math.sin(a),col,lw)
    }
  }
}
function shooting(c,m){
  if(m.mode===0){gym(c,m);backboard(c,m)}
  else{
    grass(c,m);
    c.save();c.translate(0,m.line-515);goal(c,m);keeper(c,m);c.restore()
  }
  aimLine(c,m);
  const b=m.ball();
  const play=m.phase!=='ready';
  const t=play?m.timer/m.duration:0;
  if(m.phase==='shoot'){
    for(let i=7;i>0;i--){
      const p=m.flight(Math.max(0,t-i*.019),m.target());
      circle(c,p.x,p.y,p.r*(1-i*.078),m.mode?'#dcf9ff3a':'#ffcf2d66')
    }
  }
  const end=m.mode?m.line:551;
  const ground=m.phase==='result'?end:mix(m.mode?685:697,end,t);
  ellipse(c,b.x,ground,b.r*.98,b.r*.17,'#12244a46');
  const front=m.mode===0&&(m.phase!=='result'||m.success);
  if(m.mode===0&&!front)basketNet(c,m);
  if(b.r>0&&b.y-b.r<800)sphere(c,b,m.mode===1,(play?t+(m.phase==='result'?1:0):0)*4.2);
  if(front)basketNet(c,m)
}
function racket(c,x,y,s,angle,accent){
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(angle);
  segment(c,0,67,0,216,ink,13);segment(c,0,67,0,216,'#d0dffa',6);
  segment(c,0,158,0,225,ink,22);segment(c,0,158,0,225,accent,14);
  for(let a=161;a<222;a+=10)segment(c,-7,a+4,7,a,'#182d596e',2);
  c.save();ellipse(c,0,0,59,75,'#ddfcff46');c.clip();
  for(let i=-70;i<=70;i+=10){
    segment(c,i,-76,i,76,'#fff',1.7);segment(c,-60,i,60,i,'#fff',1.7)
  }
  c.restore();
  ellipse(c,0,0,59,75,null,ink,14);ellipse(c,0,0,59,75,null,accent,8);
  c.beginPath();c.ellipse(0,0,61,77,0,3.35,5.23);paint(c,null,'#fff',3);
  c.restore()
}
function bird(c,x,y,s,angle){
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(-angle);
  path(c,[-11,0,-29,-55,29,-55,11,0],'#fffbef',ink,4);
  for(let k=-3;k<=3;k++){
    const u=k*8;
    path(c,[k*2,-6,u-5,-47,u,-57+Math.abs(k),u+5,-47],'#fff','#91afca',1.5)
  }
  ellipse(c,0,-53,28,5,'#eff9ff',ink,2);
  circle(c,0,0,13,'white',ink,3);box(c,-14,-11,28,9,3,'#f33743',ink,2);
  c.restore()
}
function badminton(c,m){
  const {mid,w,near,far,size}=m;
  const width=y=>mix(far,near,(y-342)/422)*.5;
  c.fillStyle=fade(c,337,800,'#0b72c8','#054f9d');c.fillRect(0,337,w,463);
  const mark=(y,a,b)=>segment(c,mid+a*width(y),y,mid+b*width(y),y,'white',3);
  const len=(a,b,k)=>segment(c,mid+width(a)*k,a,mid+width(b)*k,b,'white',3);
  path(c,[mid-far/2,342,mid+far/2,342,mid+near/2,764,mid-near/2,764],fade(c,342,764,'#099f8d','#24cc9d','#13b6a6'),'white',5);
  for(const k of [-.88,.88])len(342,764,k);
  for(const y of [359,419,565,719])mark(y,-1,1);
  len(342,419,0);len(565,764,0);
  const s=m.shuttle();
  const swing=Math.sin(m.botSwing/.27*Math.PI);
  const bx=mid+far*m.botX/2;
  ellipse(c,bx,348,41*size,7,'#102c533d');
  racket(c,bx,217-23*swing,.57*size,m.botHand*(.42-swing*.96),'#ff565e');
  const netW=width(477)+16;
  c.fillStyle='#0b174866';c.fillRect(mid-netW,367,netW*2,101);
  for(let i=-netW;i<netW;i+=12)segment(c,mid+i,367,mid+i,468,'#102b4e99',1.3);
  for(let y=368;y<=468;y+=10)segment(c,mid-netW,y,mid+netW,y,'#102b4e99',1.3);
  for(const a of [-netW,netW])box(c,mid+a-5,355,10,128,3,'#ffc524',ink,3);
  segment(c,mid-netW,367,mid+netW,367,'white',8);
  segment(c,mid-netW,468,mid+netW,468,'#e3f7fc',3);
  const ready=m.phase==='ready',inbound=m.phase==='incoming',hot=m.canSmash()&&!m.smash;
  if(ready||inbound){
    for(const a of [-1,1]){
      const x=mid+Math.min(w*.38,near*.44)*a;
      c.save();c.translate(x,509);c.scale(size*a*.88,size*.88);
      const lit=m.selected===a||hot;
      circle(c,0,0,39,lit?'#ffe53c':'#072467a8',lit?ink:'white',3);
      path(c,[-15,12,12,-12,-5,-12,12,-12,12,5],null,lit?ink:'white',7);
      c.restore()
    }
  }
  const px=mid+m.playerX*near/2,sw=Math.sin(m.swing/.31*Math.PI);
  const ry=621-sw*47;
  ellipse(c,s.x,350+s.z*357,9+s.z*12,4,'#0c334f77');
  if(inbound){
    c.beginPath();c.arc(px,ry,90*size,-Math.PI/2,-Math.PI/2+TAU*clamp(m.timer/m.duration,0,1));paint(c,null,hot?'#ffea00':'#fff',6)
  }
  racket(c,px,ry,size,m.hand*(-.38+.84*sw),hot?'#ffe433':'#a275ff');
  const drop=m.phase==='result'?Math.min(1,m.timer*2.3)*103:0;
  bird(c,s.x,s.y+drop,(.6+.48*s.z)*size,s.angle)
}
function drawCourt(c,m){
  c.save();c.lineCap=c.lineJoin='round';
  if(m.mode===2)badminton(c,m);else shooting(c,m);
  for(const e of m.effects){
    c.save();c.translate(e.x,e.y);c.rotate(e.life*12);
    c.globalAlpha=Math.min(1,e.life*5);c.fillStyle=e.color;c.fillRect(-6,-3,12,6);c.restore()
  }
  c.restore()
}
