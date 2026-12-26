import * as T from './vendor/three.module.min.js';
import {clamp,mix,jerseys} from './match.js';
const PI=Math.PI, TAU=PI*2, navy=0x112246, white=0xfffdf4;
const team=[0xff3433,0x1462fa],trim=[0xffbc1b,0x42faff];
const xyz=(obj,x,y,z)=>{obj.position.set(x,y,z);return obj};
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);return xyz(g,x,y,z)
}
function paint(w,h,fn){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const c=canvas.getContext('2d');fn(c,w,h);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
const solid=(color,extras={})=>new T.MeshBasicMaterial({color,...extras});
function mesh(parent,geometry,material,x=0,y=0,z=0){
 const o=new T.Mesh(geometry,typeof material==='number'?new T.MeshLambertMaterial({color:material}):material);
 parent.add(o);return xyz(o,x,y,z)
}
function cube(p,col,x,y,z,w,h,d){return mesh(p,new T.BoxGeometry(w,h,d),col,x,y,z)}
function egg(p,col,x,y,z,w,h=w,d=w){
 const o=mesh(p,new T.SphereGeometry(1,16,12),col,x,y,z);o.scale.set(w,h,d);return o
}
function tube(p,col,x,y,z,a,b,h,n=16){return mesh(p,new T.CylinderGeometry(a,b,h,n),col,x,y,z)}
function ring(p,col,x,y,z,r,t){
 const o=mesh(p,new T.TorusGeometry(r,t,7,36),col,x,y,z);o.rotation.x=PI/2;return o
}
function segment(p,col,a,b,r){
 const A=new T.Vector3(...a),B=new T.Vector3(...b);
 const mid=A.clone().lerp(B,.5),o=tube(p,col,...mid.toArray(),r,r,A.distanceTo(B),8);
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());return o
}
function plane(p,mat,w,h,x,y,z){return mesh(p,new T.PlaneGeometry(w,h),mat,x,y,z)}
function ground(p,mat,w,h,x,y,z){const o=plane(p,mat,w,h,x,y,z);o.rotation.x=-PI/2;return o}
function shadow(p,w,h){
 const tex=paint(96,96,c=>{
  const g=c.createRadialGradient(48,48,9,48,48,47);g.addColorStop(0,'#081732aa');g.addColorStop(1,'#08173200');c.fillStyle=g;c.fillRect(0,0,96,96)
 });
 return ground(p,solid(white,{transparent:true,map:tex,depthWrite:false}),w,h,0,.018,0)
}
function stadiumFloor(m){
 const pad=4,W=m.w*2+pad*2,L=m.l*2+pad*2;
 return paint(1536,2048,(c,width,height)=>{
  c.scale(width/W,height/L);c.translate(W*.5,L*.5);
  const w=m.w,l=m.l;
  function rect(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
  function line(x,y,X,Y){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
  function circ(x,y,r,a=0,b=TAU){c.beginPath();c.arc(x,y,r,a,b);c.stroke()}
  c.strokeStyle='white';c.lineWidth=.095;c.lineCap='round';
  let seed=174;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  rect(-W/2,-L/2,W,L,['#1362bb','#208249','#1063b6'][m.m]);
  if(m.m===0){
   const woods=['#ffc274','#ffb969','#f2ac5d','#ffc980','#f5b568','#ffbd72'];
   for(let i=-w;i<w;i+=.25){
    for(let j=-l-rand()*2;j<l;j+=2.2){
     rect(i,j,.25,2.2,'#da8748');rect(i,j,.242,2.18,woods[Math.floor(rand()*6)])
    }
   }
   rect(-w,-l-3,2*w,3,'#1362bb');rect(-w,l,2*w,3,'#1362bb');
   for(const s of [-1,1]){
    c.save();c.scale(1,s);
    rect(-2.36,l-5.7,4.72,5.7,'#117cca');c.strokeRect(-2.36,l-5.7,4.72,5.7);
    circ(0,l-5.7,1.78);circ(0,l-1.38,1.28,PI,TAU);
    circ(0,l-1.38,6.36,PI,TAU);for(const a of [-1,1])line(6.36*a,l-1.38,6.36*a,l);
    c.restore()
   }
   c.fillStyle='#12366f';c.beginPath();c.arc(0,0,2.05,0,TAU);c.fill();circ(0,0,2.05);
  }else if(m.m===1){
   for(let i=-l;i<l;i+=2.5)rect(-w,i,2*w,2.51,(i+l)%5?'#44b95d':'#60ca66');
   for(let i=0;i<62000;i++)rect((rand()-.5)*W,(rand()-.5)*L,.024+rand()*.05,.04,i%3?'#13703428':'#b2ff8470');
   circ(0,0,3.1);circ(0,0,.15);
   for(const s of [-1,1]){
    const {boxHalfWidth,boxDepth}=m.cfg;
    c.save();c.scale(1,s);c.strokeRect(-boxHalfWidth,l-boxDepth,boxHalfWidth*2,boxDepth);c.strokeRect(-4.4,l-2.1,8.8,2.1);
    circ(0,l-3.85,.11);circ(0,l-3.85,2.36,PI+.61,TAU-.61);
    circ(-w,l,.8,1.5*PI,TAU);circ(w,l,.8,PI,1.5*PI);c.restore()
   }
  }else{
   rect(-w,-l,2*w,2*l,'#0ca680');
   for(const s of [-1,1]){
    line(s*(w-.55),l,s*(w-.55),-l);
    line(-w,s*2.2,w,s*2.2);line(0,s*2.2,0,s*l);
    line(-w,s*(l-.92),w,s*(l-.92))
   }
  }
  if(m.m!==2)line(-w,0,w,0);c.strokeRect(-w,-l,2*w,2*l);
  if(m.m===0){
   c.fillStyle='#ffcc1d';c.beginPath();c.moveTo(.08,-1.45);c.lineTo(-.86,.23);c.lineTo(-.18,.23);c.lineTo(-.46,1.45);c.lineTo(.95,-.32);c.lineTo(.25,-.32);c.lineTo(.61,-1.45);c.fill()
  }
 })
}
function sportsWall(p,x,z,w,angle){
 const map=paint(1024,128,c=>{
  c.fillStyle='#082755';c.fillRect(0,0,1024,128);c.fillStyle='#0967c7';
  c.beginPath();c.moveTo(710,0);c.lineTo(1024,0);c.lineTo(1024,128);c.lineTo(581,128);c.fill();
  c.fillStyle='white';c.font='italic 1000 74px Microsoft YaHei, sans-serif';c.fillText('热血球场',52,91);
  for(let x=400;x<610;x+=56){c.fillStyle='#ffdf2d';c.beginPath();c.moveTo(x,28);c.lineTo(x+37,28);c.lineTo(x+10,102);c.lineTo(x-27,102);c.fill()}
  c.font='italic 1000 58px Arial';c.fillStyle='#fff';c.fillText('ARENA',703,87);
  c.fillStyle='#81eaff';c.fillRect(0,0,1024,6)
 });
 map.wrapS=T.RepeatWrapping;map.repeat.x=Math.round(w/7);
 plane(p,solid(white,{map}),w,.86,x,.43,z).rotation.y=angle
}
function terraces(scene,m){
 const seats=paint(1536,230,(c,w,h)=>{
  let seed=311;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const shirts=['#fc6560','#ffde45','#6c85c6','#319dff','#f5faff','#174086','#42d7da','#ed5b92'];
  c.fillStyle='#254676';c.fillRect(0,0,w,h);
  for(let row=0;row<8;row++){
   const y=row*27+12;
   c.fillStyle='#83acd7';c.fillRect(0,y+7,w,7);
   c.fillStyle='#135398';c.fillRect(0,y+14,w,5);
   for(let k=0;k<83;k++){
    if(rand()<.12)continue;
    const x=k*19+rand()*4,y1=y+rand()*6;
    c.fillStyle=shirts[Math.floor(rand()*shirts.length)];
    c.beginPath();c.arc(x,y1+12,9,PI,TAU);c.fill();
    c.fillStyle=rand()<.5?'#ffe0ae':'#d89064';c.beginPath();c.arc(x,y1-1,5.8,0,TAU);c.fill();
    c.fillStyle=rand()<.7?'#2a3157':'#7f4230';c.beginPath();c.arc(x,y1-2,6.5,PI,TAU);c.fill()
   }
  }
  for(let x=0;x<w;x+=384){
   c.fillStyle='#6986ac';c.fillRect(x,0,24,h);
   for(let y=0;y<h;y+=14){c.fillStyle='#bcdeea';c.fillRect(x,y,24,5)}
  }
  c.fillStyle='#daeefe';c.fillRect(0,0,w,5);c.fillRect(0,h-11,w,6)
 });
 seats.wrapS=T.RepeatWrapping;seats.repeat.x=2;
 const mat=solid(0xffffff,{map:seats});
 const a=m.w+9,b=m.l+9;
 for(const s of [-1,1]){
  const row=plane(scene,mat,a*2,3.8,0,1.84,-s*b);row.rotation.y=s===1?0:PI;
  plane(scene,mat,b*2,3.8,s*a,1.84,0).rotation.y=-s*PI/2;
 }
}
function stringNet(p,w,h,x,y,z,angle,color='#ffffff'){
 const map=paint(128,128,c=>{
  c.strokeStyle=color;c.lineWidth=10;c.strokeRect(0,0,128,128)
 });
 map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(w*4,h*4);
 const mat=solid(white,{map,transparent:true,opacity:.86,side:T.DoubleSide,depthWrite:false});
 const net=plane(p,mat,w,h,x,y,z);net.rotation.y=angle;return net
}
function fixtures(p,m,s){
 const root=group(p,0,0,-s*m.l);root.rotation.y=s===1?0:PI;
 if(m.m===0){
  cube(root,navy,0,1.89,-.82,.22,3.78,.24);
  cube(root,0x1044ad,0,.95,-.82,.58,1.9,.63);
  cube(root,0x2bbfff,0,1.62,-.47,.55,.12,.04);
  segment(root,navy,[0,2.68,-.82],[0,3.56,.83],.12);
  const board=group(root,0,3.56,.79);
  cube(board,solid(0xb0f4ff,{transparent:true,opacity:.5,depthWrite:false}),0,0,0,2.8,1.65,.08);
  for(const a of [-1,1]){
   cube(board,navy,1.4*a,0,0,.075,1.72,.12);cube(board,navy,0,.83*a,0,2.83,.08,.13);
   cube(board,white,.6*a,-.11,.07,.06,.73,.06);cube(board,white,0,-.11+.35*a,.07,1.23,.055,.06)
  }
  cube(board,0xff4821,0,-.5,.13,.36,.13,.3);
  ring(root,0xff3d0c,0,3.05,1.38,.47,.047);
  for(let i=0;i<12;i++)for(const a of [-1,1]){
   const t=i*PI/6,t1=t+a*PI/4;
   segment(root,white,[Math.cos(t)*.46,3.04,1.38+.46*Math.sin(t)],[Math.cos(t1)*.29,2.36,1.38+.29*Math.sin(t1)],.014)
  }
  ring(root,white,0,2.36,1.38,.29,.019);
  ground(root,solid(navy,{opacity:.23,transparent:true}),.73,2.8,0,.011,.54)
 }else{
  for(const a of [-1,1]){
   tube(root,white,3.22*a,1.36,0,.085,.085,2.72);
   stringNet(root,1.4,2.7,3.22*a,1.35,-.7,PI/2);
   segment(root,white,[3.22*a,0,-1.4],[3.22*a,2.71,-1.4],.045);
   segment(root,white,[3.22*a,2.71,-1.4],[3.22*a,2.71,0],.045)
  }
  segment(root,white,[-3.22,2.7,0],[3.22,2.7,0],.094);
  stringNet(root,6.44,2.7,0,1.35,-1.4,0);
  stringNet(root,6.44,1.4,0,2.7,-.7,0).rotation.x=PI/2;
 }
 return root
}
function buildField(scene,m){
 const map=stadiumFloor(m);
 terraces(scene,m);
 ground(scene,solid(0x56b750),150,150,0,-.08,0);
 ground(scene,solid(0xcc6950),m.w*2+17,m.l*2+17,0,-.06,0);
 for(const a of [1,-1]){
  for(let k=0;k<5;k++){
   ground(scene,solid(white),.05,m.l*2+17,a*(m.w+4.35+k*.95),-.042,0);
   ground(scene,solid(white),m.w*2+17,.05,0,-.042,a*(m.l+4.35+k*.95))
  }
 }
 ground(scene,solid(white,{map}),m.w*2+8,m.l*2+8,0,0,0);
 const a=m.w+3.65,b=m.l+3.65;
 sportsWall(scene,0,-b,2*a,0);sportsWall(scene,0,b,2*a,PI);
 sportsWall(scene,a,0,2*b,-PI/2);sportsWall(scene,-a,0,2*b,PI/2);
 if(m.m!==2)return [fixtures(scene,m,1),fixtures(scene,m,-1)];
 for(const s of [-1,1]){
  tube(scene,0xf9a60d,(m.w+.12)*s,.86,0,.076,.076,1.72);
  cube(scene,navy,(m.w+.12)*s,.15,0,.42,.3,.55)
 }
 const net=stringNet(scene,2*m.w+.22,1.18,0,.958,0,0,'#0c204a');
 net.material.map.repeat.multiplyScalar(1.9);
 cube(scene,white,0,1.55,0,2*m.w+.26,.083,.042);
 cube(scene,navy,0,.36,0,2*m.w+.26,.026,.023);
 return []
}
function numberTag(i){
 return paint(196,218,(c,w)=>{
  c.textAlign='center';c.fillStyle='white';c.font='bold 41px Arial';c.fillText(i%2?'BLUE':'RED',w/2,37);
  c.font='italic 1000 172px Arial';c.fillText(String(jerseys[i]),w/2,190,182)
 })
}
function racket(parent){
 const rod=group(parent,0,-.39,0);
 tube(rod,navy,0,-.15,0,.027,.027,.36);tube(rod,white,0,-.41,0,.016,.016,.38);
 const frame=mesh(rod,new T.TorusGeometry(.25,.021,7,32),0xffae0a,0,-.865,0);frame.scale.y=1.22;
 for(let i=-3;i<=3;i++){
  const x=i*.065,u=Math.sqrt(.25**2-x*x);
  segment(rod,white,[x,-.865-u*1.22,0],[x,-.865+u*1.22,0],.005);
  segment(rod,white,[-u,-.865+x*1.22,0],[u,-.865+x*1.22,0],.005)
 }
 return rod
}
function actor(scene,i,sport){
 const red=i%2===0,kit=team[i%2],edge=trim[i%2],skin=red?0xffb77c:0xf5ac77,hair=i>=2?0x1d2442:red?0x30192b:0x562c1b;
 const root=group(scene),body=group(root,0,.82,0),head=group(body,0,.88,-.015);
 // Tapered jersey and contrasting waistband.
 const shirt=tube(body,kit,0,.297,0,.367,.286,.6);shirt.scale.z=.72;
 tube(body,navy,0,.012,0,.30,.31,.12).scale.z=.73;
 tube(body,white,0,.068,0,.3,.3,.045).scale.z=.73;
 tube(body,edge,0,.585,0,.15,.21,.058).scale.z=.94;
 tube(body,skin,0,.625,0,.122,.135,.145);
 const tag=solid(white,{map:numberTag(i),transparent:true,alphaTest:.1});
 plane(body,tag,.35,.415,0,.33,.259).rotation.x=.09;
 plane(body,tag,.23,.26,0,.317,-.253).rotation.y=PI;
 egg(head,skin,0,.022,0,.354,.377,.344);
 egg(head,hair,0,.12,.064,.382,.35,.359);
 // Sculpted tufts angled into the direction of travel.
 for(let k=0;k<13;k++){
  const a=TAU*k/13;
  const tuft=tube(head,k%3?hair:(red?0x45253b:0x733b22),Math.sin(a)*.255,.342+.046*Math.cos(3*a),Math.cos(a)*.245,.006,.145,.335+.075*Math.sin(k*3),6);
  tuft.rotation.z=-.61*Math.sin(a)-.28;tuft.rotation.x=.88*Math.cos(a)+.22;
 }
 for(let j=0;j<5;j++){
  const tuft=tube(head,hair,(j-2)*.09,.27,-.278,.09,.004,.27,6);
  tuft.rotation.z=-.48;tuft.rotation.x=.32
 }
 tube(head,i>=2?edge:kit,0,.123,.025,.39,.388,.112,24).scale.z=.98;
 tube(head,white,0,.144,.025,.393,.393,.019,24).scale.z=.98;
 egg(head,kit,.19,.095,.355,.081,.068,.062);
 for(const k of [-1,1]){
  egg(head,skin,.346*k,-.027,.011,.067,.088,.061);
  egg(head,white,.13*k,-.018,-.314,.072,.091,.026);
  egg(head,navy,.124*k,-.02,-.332,.044,.069,.019);
  egg(head,white,.12*k,.008,-.352,.014);
  const brow=cube(head,hair,.135*k,.046,-.334,.15,.032,.032);brow.rotation.z=.21*k;
  const tie=cube(head,kit,.19+.049*k,-.02,.39,.06,.224,.033);tie.rotation.z=k*.57;
 }
 cube(head,0x85392d,0,-.165,-.303,.096,.015,.02);
 const arms=[],legs=[];
 for(let j=0;j<2;j++){
  const side=j?1:-1;
  const arm=group(body,side*.343,.503,0);arms.push(arm);
  egg(arm,sport===1?kit:skin,0,0,0,.123,.141,.124);
  tube(arm,sport===1?kit:skin,0,-.109,0,.122,.09,.245);
  if(sport===1)tube(arm,edge,0,-.21,0,.1,.1,.046);
  const elbow=group(arm,0,-.207,0);arm.elbow=elbow;
  egg(elbow,skin,0,0,0,.092);
  tube(elbow,skin,0,-.148,0,.095,.083,.27);
  tube(elbow,j?edge:white,0,-.253,0,.09,.09,.09);
  egg(elbow,skin,0,-.35,0,.106,.118,.092);
  if(sport===1){
   arm.glove=group(elbow,0,-.38,0);
   egg(arm.glove,white,0,0,0,.14,.165,.115);
   tube(arm.glove,edge,0,.115,0,.107,.133,.075)
  }
  if(sport===2&&j)arm.racket=racket(elbow);
  const leg=group(root,.154*side,.804,0);legs.push(leg);
  tube(leg,navy,0,-.116,0,.163,.146,.295);
  tube(leg,kit,0,-.245,0,.15,.15,.057);
  tube(leg,skin,0,-.316,0,.111,.101,.132);
  const knee=group(leg,0,-.349,0);leg.knee=knee;
  egg(knee,skin,0,0,0,.106);
  tube(knee,white,0,-.158,0,.106,.084,.286);
  tube(knee,kit,0,-.096,0,.107,.102,.045);
  egg(knee,kit,0,-.328,-.075,.13,.109,.222);
  egg(knee,white,0,-.391,-.074,.139,.052,.234);
  cube(knee,edge,side*.104,-.321,-.103,.046,.057,.195)
 }
 const base=group(scene);ring(base,solid(kit),0,.035,0,.68,.037);ring(base,solid(white),0,.032,0,.62,.016);
 const marker=tube(base,solid(edge),0,.029,-.84,0,.13,.31,3);marker.rotation.x=-PI/2;
 const selected=ring(base,solid(0xffe229),0,.049,0,.77,.047);
 const shade=shadow(scene,1.72,1.12);
 function highlight(active){
  selected.visible=marker.visible=active;
  base.scale.setScalar(active?1:.78)
 }
 function pose(m){
  const p=m.p[i],walk=Math.min(1,Math.hypot(p.vx,p.vz)/m.cfg.speed),step=Math.sin(p.gait)*walk;
  const dribbling=m.owner===i&&sport===0;
  const hit=p.swing>0?Math.sin(clamp(p.swing/.47,0,1)*PI):0;
  xyz(root,p.x,p.y,p.z);root.rotation.set(0,p.yaw,0,'YXZ');
  let extension=0;
  if(p.dive){
   const {dir,tilt,hip}=p.dive,offset=.82*Math.sin(tilt);
   extension=p.dive.extension;
   // Rotate around the hips so the gloves lead and the legs trail the dive.
   root.rotation.z=-dir*p.s*tilt;
   if(!dir)root.rotation.x=-tilt;
   root.position.x-=dir*offset;
   if(!dir)root.position.z+=p.s*offset;
   root.position.y=hip-.82*Math.cos(tilt);
  }
  body.position.y=.82+walk*Math.abs(step)*.055;
  body.rotation.x=-.06-.12*walk-(p.burst>0?.26:0);body.rotation.y=.1*step;
  head.rotation.x=-body.rotation.x*.6;
  base.position.set(p.x,0,p.z);base.rotation.y=p.yaw;
  if(m.local2v2)highlight(m.seats.includes(i));
  else selected.visible=false;
  shade.position.x=p.x+.08;shade.position.z=p.z+.06;shade.scale.setScalar(1-.22*p.y);
  for(let j=0;j<2;j++){
   const side=j?1:-1,a=arms[j],l=legs[j];
   l.rotation.x=side*step*.76;
   l.knee.rotation.x=-.08-Math.max(0,-Math.cos(p.gait)*side)*walk*.67;
   l.rotation.z=side*.065;
   if(p.y>0){l.rotation.x=j?.47:-.17;l.knee.rotation.x=-.66}
   a.rotation.set(.18-step*.62*side,0,side*(.22+walk*.11));
   a.elbow.rotation.x=.34+.32*walk;
   if(j&&dribbling){a.rotation.x=.29+.46*m.ball.y;a.elbow.rotation.x=.2}
   if((p.hold&&sport===0)||(hit&&p.anim==='shoot')){
    a.rotation.x=1.38+hit*1.47;a.elbow.rotation.x=1.41-hit*1.19;a.rotation.z=side*.08
   }
   if(hit&&p.anim==='block'){a.rotation.x=1.42+hit*1.5;a.rotation.z=side*.18}
   if(hit&&j&&p.anim==='kick'){l.rotation.x=1.45*hit;l.knee.rotation.x=0}
   if(a.glove){
    a.glove.visible=!!p.dive;
    a.position.y=.503+.17*extension;a.scale.y=1+.23*extension
   }
   if(p.dive){
    a.rotation.x=mix(.18,PI-.38,extension);a.rotation.z=side*(.22-.19*extension);
    a.elbow.rotation.x=.16;
    l.rotation.x=extension*(j?.42:-.12);l.knee.rotation.x=-.4*extension
   }
   if(a.racket){
    a.rotation.z=.79+hit*.61;a.rotation.x=.42+1.43*hit;
    a.elbow.rotation.x=.62+.67*hit;
    a.racket.rotation.order='ZXY';a.racket.rotation.z=.97;a.racket.rotation.x=.19+hit*.82;a.racket.rotation.y=1.12;
   }
  }
 }
 return {pose,highlight}
}
function makeBall(parent,sport){
 const root=group(parent);
 if(sport===0){
  egg(root,0xff6b09,0,0,0,.232);
  for(let i=0;i<3;i++){
   const seam=ring(root,navy,0,0,0,.232,.009);
   seam.rotation.set(i===0?PI/2:0,i===1?PI/2:0,0)
  }
  for(const side of [-1,1]){
   const seam=ring(root,navy,0,.155*side,0,.174,.009);
   seam.rotation.x=PI/2
  }
 }else if(sport===1){
  egg(root,white,0,0,0,.227);
  const ico=new T.IcosahedronGeometry(1,0),seen=new Set();
  for(let i=0;i<ico.attributes.position.count;i++){
   const a=new T.Vector3().fromBufferAttribute(ico.attributes.position,i);
   const id=a.toArray().join(',');
   if(seen.has(id))continue;seen.add(id);
   const dot=tube(root,navy,0,0,0,.076,.086,.025,5);
   dot.position.copy(a).multiplyScalar(.209);
   dot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),a.normalize())
  }
  ico.dispose()
 }else{
  egg(root,0xffe947,0,0,0,.112);
  tube(root,0xe22c29,0,.075,0,.103,.108,.078);
  tube(root,white,0,.225,0,.192,.088,.265,12);
  ring(root,0xc8ecff,0,.36,0,.187,.017);
  for(let i=0;i<10;i++){
   const a=TAU*i/10;
   segment(root,0x90ccee,[.09*Math.cos(a),.09,.09*Math.sin(a)],[.19*Math.cos(a),.36,.19*Math.sin(a)],.008)
  }
 }
 return root
}
export {makeBall,shadow,group,solid,ring,paint,ground,actor,buildField};
