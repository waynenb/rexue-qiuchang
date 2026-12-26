import { playTeam } from './team-ai.js';

export const sports=[
 {name:'篮球',english:'BASKETBALL',palette:['#dc3e12','#bf2106','#ffe0a2'],w:14,l:22,win:3,speed:5.35,
  help:'带球靠近篮筐，近距离轻按投篮。远投按住蓄力，指针到黄色区松开。防守时靠近对手抢断，篮板球跑过去捡。'},
 {name:'足球',english:'FOOTBALL',palette:['#0854cb','#073597','#a6eeff'],w:20,l:30,win:3,speed:6.9,boxHalfWidth:6.2,boxDepth:5.2,
  help:'按住蓄力，左右瞄准，松开射门。贴近对手可抢断。进入己方禁区后，冲刺键改为扑救。左右选方向，不选则自动判断来球。'},
 {name:'羽毛球',english:'BADMINTON',palette:['#7229bc','#522099','#f3c5ff'],w:8,l:15,win:5,speed:5.85,
  help:'轻按发球，跑向来球落点圆环，在球落地前挥拍。左右选方向，向后打短球，高球可以跳起扣杀。'}
];
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const mix=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const fresh=()=>({x:0,z:0,action:false,dash:false});
const ballState=(x,y,z)=>({x,y,z,vx:0,vy:0,vz:0});
// Slots 0/2 belong to red, 1/3 to blue. Scores, serves and targets belong to teams.
export const jerseys=[7,9,11,12];
const tee=(i,sport)=>({
 i,team:i%2,s:1-(i%2)*2,x:0,z:0,y:0,vx:0,vz:0,vy:0,yaw:i%2?Math.PI:0,
 gait:0,wind:0,hold:false,guard:0,burst:0,cd:0,anim:'',swing:0,
 lock:0,reach:0,leap:false,budget:0,rx:0,rz:0,think:0,skill:0,dive:null,saveCD:0
});
export class Match{
 constructor(mode,duo,onEvent,localTeam=null,local2v2=false){
  this.online=localTeam!==null;this.localTeam=localTeam;
  this.local2v2=local2v2&&!this.online;
  this.teams=this.online||this.local2v2;
  // A solo team uses both control sets, but still scores as a single player.
  this.soloTeam=this.local2v2&&!duo;
  this.seats=this.online?[localTeam,localTeam+2]:this.soloTeam?[0,2]:duo?[0,1]:[0];
  this.m=mode;this.cfg=sports[mode];this.duo=duo||this.online;
  this.w=this.cfg.w*.5;this.l=this.cfg.l*.5;this.event=onEvent;
  this.score=[0,0];this.elapsed=0;this.rally=0;this.last=0;
  this.reset(0);this.phase='ready';
 }
 reset(server){
  this.p=Array.from({length:this.teams?4:2},(_,i)=>tee(i));this.inputs=this.p.map(fresh);
  if(this.local2v2)this.lastPass=[-10,-10];
  if((this.online||this.soloTeam)&&this.score[1-server]%2)server+=2;
  this.owner=this.last=server;this.flight=null;this.grab=0;this.rally=0;
  this.age=0;this.phase='live';this.flash=0;
  for(const p of this.p){
   p.z=p.s*(this.m===2?4.7:(p.i===server?this.l*.39:this.l*.20));
   p.x=this.m===2?0:(p.i===server?-.95:1.15);
   if(this.teams){
    if(this.local2v2)p.since=this.elapsed;
    p.x=p.s*(p.i<2?-1:1)*this.w*.34;
    p.z=p.s*(this.m===2?(p.i===server?4.35:5.05):this.l*(p.i===server?.39:p.i<2?.21:.12))
   }
  }
  this.ball=ballState(0,.2,0);this.attach(this.p[server])
 }
 attach(p){
  const b=this.ball,s=p.s;
  const stride=Math.min(1,Math.hypot(p.vx,p.vz)/4)*Math.sin(p.gait);
  b.x=p.x+s*(this.m===0?.48:this.m===1?.47+.05*stride:.45);
  b.z=p.z-s*(this.m===0?.28:this.m===1?.64+.16*stride:.48);
  b.y=this.m===0?p.hold?1.77:.22+.88*Math.abs(Math.cos(this.elapsed*7)):this.m===1?.225:1.16;
  if(p.dive){
   const {dir,extension,hip,tilt}=p.dive;
   const reach=1.44*Math.sin(tilt);
   b.x=mix(b.x,p.x+dir*reach,extension);
   b.z=mix(b.z,p.z-p.s*(dir?.31:reach),extension);
   b.y=mix(b.y,hip+1.44*Math.cos(tilt),extension)
  }
  if(this.m===0&&p.hold){b.x=p.x;b.z=p.z-s*.35}
  b.vx=b.vy=b.vz=0;
 }
 start(){if(this.phase==='ready')this.phase='live'}
 computer(i){return !this.online&&!this.seats.includes(i)}
 teamAction(i){
  if(!this.local2v2||this.m===2||!this.seats.includes(i)||!['ready','live'].includes(this.phase))return;
  const mate=i^2;
  if(this.owner===i)this.pass(i);
  else if(this.owner===mate&&this.computer(mate))this.pass(mate)
 }
 inOwnBox(p){
  const depth=this.l-p.s*p.z;
  return this.m===1&&depth>=0&&depth<=this.cfg.boxDepth&&Math.abs(p.x)<=this.cfg.boxHalfWidth
 }
 startDive(p,input){
  const b=this.ball;
  const ahead=b.vz*p.s>0?clamp((p.z-b.z)/b.vz,0,.6):0;
  const offset=b.x+b.vx*ahead-p.x;
  const manual=Math.abs(input.x)>.18;
  const dir=manual?Math.sign(input.x):Math.abs(offset)>.55?Math.sign(offset):0;
  const distance=manual?1.75:clamp(Math.abs(offset)-.65,0,1.75);
  p.dive={age:0,dir,dx:dir*distance,dz:-p.s*(dir?.28:1.1),extension:0,hip:.82,tilt:0,caught:false};
  p.saveCD=1.2;p.cd=Math.max(p.cd,p.saveCD);
  p.vx=p.vz=p.burst=p.reach=p.swing=0;
  p.yaw=p.s===1?0:Math.PI;
  this.event('dive',p)
 }
 moveDive(p,dt){
  const d=p.dive;
  const progress=t=>Math.sin(Math.min(1,t/.42)*Math.PI/2);
  const step=progress(d.age+dt)-progress(d.age);
  p.x+=d.dx*step;p.z+=d.dz*step;d.age+=dt;
  if(d.age>=.72){p.dive=null;return}
  d.extension=Math.sin(Math.min(1,d.age/.25,(.72-d.age)/.26)*Math.PI/2);
  d.tilt=d.extension*1.46;
  d.hip=.82-.32*d.extension+.6*Math.sin(Math.PI*Math.min(1,d.age/.48))
 }
 trySave(p){
  const b=this.ball,d=p.dive;
  if(!d||d.age>.5||p.team===this.last%2||b.y>2.56)return false;
  // Measure from the keeper's body to the outstretched hands, mirrored for either team.
  const dx=b.x-p.x,dz=(b.z-p.z)*p.s;
  const reach=1.35*Math.min(1,d.age/.17);
  const along=d.dir?dx*d.dir:-dz,across=d.dir?dz:dx;
  if(Math.hypot(along-clamp(along,0,reach),across)>1.04)return false;
  d.caught=true;this.take(p,1.03);this.event('save',p);return true
 }
 action(i,down,alt=false){
  this.start();
  if(this.phase!=='live')return;
  const p=this.p[i],input=this.inputs[i];
  if(p.dive)return;
  if(!down){
   if(!alt&&p.hold){p.hold=false;if(this.owner===i)this.shoot(p)}
   return
  }
  if(this.m===2){
   if(this.owner===i){this.returnShot(p,false);return}
   if(this.flight?.target!==p.team)return;
   p.reach=.61;p.leap=alt;
   if(alt&&p.y<=0&&p.cd<=0){p.vy=4.35;p.cd=.72}
   this.tryRacket(p);return
  }
  if(alt){
   if(this.inOwnBox(p)){
    if(p.saveCD<=0&&!p.hold)this.startDive(p,input)
   }else if(p.cd<=0&&!p.hold){
    p.burst=.26;p.cd=1.45;p.guard=Math.max(p.guard,.31);
    p.rx=input.x;p.rz=input.z;
    if(Math.hypot(p.rx,p.rz)<.1)p.rz=-p.s;
    this.event('dash',p)
   }
  }else if(this.owner===i){
   if(!p.hold){p.hold=true;p.wind=0;p.aim=input.x;p.aimTime=this.elapsed}
  }else if(p.lock<=0&&(!this.local2v2||this.owner!==(i^2))){
   this.animate(p,this.m===0?'block':'kick',.42);
   p.lock=.69;p.reach=.26;
   if(this.m===0&&this.flight&&p.y===0)p.vy=4;
   this.steal(p)
  }
 }
 animate(p,what,time=.46){p.anim=what;p.swing=time}
 pass(i){
  if(!this.teams||this.m===2||this.owner!==i||this.p[i].dive)return;
  this.start();
  if(this.phase!=='live')return;
  const p=this.p[i],mate=this.p[i^2],b=this.ball;
  if(this.local2v2)this.lastPass[p.team]=this.elapsed;
  p.hold=false;
  const basketball=this.m===0;
  const time=clamp(dist(b,mate)/(basketball?17:19),.16,.9);
  const lead=Math.min(time,.27);
  const end={x:clamp(mate.x+mate.vx*lead,-this.w+.48,this.w-.48),
    z:clamp(mate.z+mate.vz*lead,-this.l+.72,this.l-.72),y:basketball?1.04:.23};
  this.owner=-1;this.last=i;this.grab=time+.12;
  b.y=basketball?1.26:.23;
  this.arc(end,time,false,basketball?8:3);
  this.flight.pass=true;
  this.animate(p,basketball?'shoot':'kick');this.event('pass',p)
 }
 power(p){return 1-Math.abs(1-p.wind%2)}
 range(p){return Math.hypot(p.x,this.l-1.38+p.s*p.z)}
 zone(p){return clamp(.21-this.range(p)*.009,.065,.17)}
 steal(p){
  const o=this.p[this.owner];
  if(!o||o.team===p.team||o.guard>0||dist(p,o)>1.85)return;
  o.hold=false;o.lock=.43;o.reach=0;p.reach=0;
  this.take(p,.78);this.event('steal',p)
 }
 take(p,delay=.42){
  this.owner=this.last=p.i;this.flight=null;p.guard=delay;
  if(this.local2v2)p.since=this.elapsed;
  p.reach=0;p.hold=false;p.wind=0;this.attach(p)
 }
 shoot(p){
  const s=p.s,d=this.range(p),power=this.power(p),input=this.inputs[p.i];
  this.owner=-1;this.grab=.27;this.last=p.i;
  this.animate(p,this.m===0?'shoot':'kick');
  if(this.m===0){
   const good=d<4.6||Math.abs(power-.7)<=this.zone(p);
   const err=good?0:(power<.7?-1:1)*(.9+Math.min(2,d*.12));
   const time=clamp(.56+d*.047,.76,1.52);
   this.ball=ballState(p.x,1.95,p.z-.36*s);p.vy=3.15;
   this.arc({x:good?0:err*.52,y:3.05,z:s*(-this.l+1.38-err)},time,good);
   this.event('throw',p)
  }else{
   const aim=this.shotX(p);
   const dx=aim-this.ball.x,dz=-this.l*s-this.ball.z,scale=(12+14*power)/Math.hypot(dx,dz);
   Object.assign(this.ball,{vx:dx*scale,vz:dz*scale,vy:1+power*3.8});
   this.event('kick',p)
  }
 }
 shotX(p){
  if(p.i===1&&!this.duo&&!this.teams)return this.p[0].x>=0?-2.34:2.34;
  const axis=this.inputs[p.i].x||(this.elapsed-p.aimTime<.15?p.aim:0);
  return clamp(axis*2.53,-2.53,2.53)
 }
 arc(end,time,hit,gravity=12){
  const b=this.ball;
  b.vx=(end.x-b.x)/time;b.vz=(end.z-b.z)/time;
  b.vy=(end.y-b.y)/time+.5*gravity*time;
  this.flight={end,remaining:time,time,gravity,hit,target:1-this.last%2}
 }
 tryRacket(p){
  if(p.reach<=0||this.flight?.target!==p.team)return;
  const b=this.ball;
  if(p.s*b.z>.06&&dist(b,p)<(p.leap?2.08:1.84)&&b.y<2.6+p.y+(p.leap?.38:0)&&b.y>.04){
   this.returnShot(p,p.leap&&b.y>1.45)
  }
 }
 returnShot(p,smash){
  const serving=this.owner===p.i,inp=this.inputs[p.i],s=p.s;
  const ai=p.i===1&&!this.duo&&!this.teams;
  const cpuReturn=this.local2v2&&this.computer(p.i)&&!serving;
  let aim=cpuReturn&&Number.isFinite(p.aim)?p.aim:inp.x;
  if(ai)aim=s*(this.p[0].x<0?1:-1)*(.48+.4*Math.random());
  const tx=clamp(aim*3.23,-3.23,3.23);
  const short=!serving&&(cpuReturn?p.drop:ai?this.rally%4===0:inp.z*s>.45);
  const tz=-s*(short?2.15:serving?5.55:6.35);
  const b=this.ball,span=Math.abs(b.z-tz);
  const tNet=clamp(Math.abs(b.z)/Math.max(.1,span),.12,.88);
  const g=13;
  // Guarantee a legal clear above the tape, including pickups close to the net.
  const minTime=Math.sqrt(Math.max(0,2*(1.76-b.y*(1-tNet))/(g*Math.max(.01,tNet*(1-tNet)))));
  const sec=Math.max(minTime,smash?.76:serving?1.58:1.42+Math.min(.34,span*.021));
  this.owner=-1;this.last=p.i;this.rally++;p.reach=0;
  this.animate(p,smash?'smash':'swing');this.arc({x:tx,y:.025,z:tz},sec,true,g);
  this.flight.smash=smash;this.p[1-p.team].think=this.elapsed+.14;
  this.event(smash?'kick':'hit',p)
 }
 goal(i,label){
  i=i%2;
  if(this.phase!=='live')return;
  this.score[i]++;this.phase='point';this.age=0;this.winner=i;
  this.event('point',{i,label})
 }
 cpu(dt){
  const p=this.p[1],o=this.p[0],b=this.ball,a=this.inputs[1];
  const go=(x,z,slow=1)=>{
   const dx=x-p.x,dz=z-p.z,k=slow/Math.max(.55,Math.hypot(dx,dz));a.x=dx*k;a.z=dz*k
  };
  a.x=a.z=0;
  if(this.m===2){
   if(this.owner===1){if(this.age>1.1)this.action(1,true);return}
   if(this.flight?.target===1){
    const f=this.flight;
    if(this.elapsed>p.think)go(f.end.x,f.end.z,.64+Math.min(.14,this.rally*.016));
    if(f.remaining<.30&&dist(p,b)<1.58)this.action(1,true,this.rally>3&&this.rally%4===1)
   }else go(0,-4.45,.5);
   return
  }
  if(this.owner===1){
   const d=this.range(p),near=dist(o,p)<2.45;
   if(!p.hold){
    const side=o.x>=0?-1:1;
    go(side*(near?this.w*.55:1.15),this.l-1.9,.8);
    if(d<(this.m===0?6.2:10.3))this.action(1,true);
   }else if(p.wind>=p.skill){
    this.action(1,false)
   }
   if(!p.hold)p.skill=.7+(Math.random()-.5)*.39;
  }else if(this.owner===0){
   const gap=dist(o,p);
   go(o.x+.58*Math.sin(this.elapsed*2.3),o.z-.82,.73);
   if(gap<1.68&&p.lock<=0&&o.guard<=0){
    p.budget+=dt;
    if(p.budget>.66){this.action(1,true);p.budget=0}
   }else p.budget=0;
  }else if(this.flight){
   go(this.flight.end.x,this.flight.end.z,.78);
   if(p.lock<=0&&dist(p,b)<1.2&&b.y<2.3)this.action(1,true);
  }else go(b.x,b.z,.78)
 }
 move(p,dt){
  const input=this.inputs[p.i];
  let x=input.x,z=input.z;
  if(p.burst>0){x=p.rx;z=p.rz}
  const vel=this.cfg.speed*(p.burst>0?1.98:p.hold?.26:1)/Math.max(1,Math.hypot(x,z));
  for(const key of ['guard','burst','cd','swing','lock','reach','saveCD'])p[key]=Math.max(0,p[key]-dt);
  if(p.dive){this.moveDive(p,dt);return}
  p.vx=mix(p.vx,x*vel,Math.min(1,dt*18));p.vz=mix(p.vz,z*vel,Math.min(1,dt*18));
  p.x+=p.vx*dt;p.z+=p.vz*dt;
  p.gait+=dt*Math.hypot(p.vx,p.vz)*2.55;
  const aim=p.s===1?0:Math.PI;
  let yaw=aim+clamp(-p.s*p.vx*.09,-.65,.65);
  if(this.m!==2&&this.owner!==p.i&&dist(p,this.ball)>1){
   yaw=Math.atan2(p.x-this.ball.x,p.z-this.ball.z)
  }
  p.yaw+=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw))*Math.min(1,dt*15);
  p.y=Math.max(0,p.y+dt*p.vy);p.vy=p.y>0?p.vy-dt*13:0;
  if(p.hold){
   p.wind+=dt*1.08;
   if(Math.abs(input.x)>.05){p.aim=input.x;p.aimTime=this.elapsed}
  }
  if(p.reach>0){if(this.m===2)this.tryRacket(p);else this.steal(p)}
 }
 bounds(p){
  p.x=clamp(p.x,-this.w+.47,this.w-.47);
  const limit=this.l-(this.m===0?1.47:.67);
  if(this.m===2)p.z=p.s*clamp(p.s*p.z,1.05,limit);
  else p.z=clamp(p.z,-limit,limit);
 }
 advanceBall(dt){
  const b=this.ball,f=this.flight;
  if(this.owner!==-1){this.attach(this.p[this.owner]);return}
  const g=f?f.gravity:11.2;
  b.x+=dt*b.vx;b.z+=dt*b.vz;b.y+=dt*b.vy-.5*g*dt*dt;b.vy-=g*dt;
  if(f){
   f.remaining-=dt;
   if(f.pass){
    const receiver=this.p.filter(p=>p.i!==this.last&&!p.dive&&dist(p,b)<1.06)
     .sort((a,c)=>dist(a,b)-dist(c,b))[0];
    if(receiver){
     const completed=this.local2v2&&receiver.team===this.last%2;
     this.take(receiver,completed?.96:.42);return
    }
    if(f.remaining<=0){this.flight=null;b.vx*=.22;b.vz*=.22;this.grab=.1}
    return
   }
   if(this.m===2){
    for(const p of this.p)if(this.flight===f&&p.team===f.target)this.tryRacket(p);
    if(this.flight===f&&f.remaining<=0){b.y=.10;this.goal(this.last,f.smash?'扣杀得分':'落地得分')}
    return
   }
   const def=this.p.find(p=>p.team===f.target&&p.reach>0&&dist(b,p)<1.12&&b.y<2.28+p.y);
   if(def){
    this.flight=null;b.vy=-1;b.vx*=-.4;b.vz*=-.52;this.grab=.15;this.event('block',def);return
   }
   if(f.remaining<=0){
    this.flight=null;
    if(f.hit){this.goal(this.last,'投篮命中');return}
    b.z=clamp(b.z,-this.l+.85,this.l-.85);b.vz=this.p[this.last].s*3;b.vy=.82;
    this.event('bounce',b)
   }
   return
  }
  if(b.y<=.22){
   b.y=.22;
   if(b.vy< -2.2)this.event('bounce',b);
   b.vy=b.vy< -1? -b.vy*(this.m===0?.57:.32):0;
   const drag=Math.exp(-dt*(this.m===0?1.72:2.15));
   b.vx*=drag;b.vz*=drag
  }
  if(Math.abs(b.x)>this.w-.22){b.vx*=-.72;b.x=Math.sign(b.x)*(this.w-.23)}
  if(this.m===1&&this.p.some(p=>this.trySave(p)))return;
  if(this.m===1&&Math.abs(b.z)>=this.l&&Math.abs(b.x)<3.06&&b.y<2.54){
   this.goal(b.z<0?0:1,'进球');return
  }
  if(Math.abs(b.z)>this.l){
   b.z=Math.sign(b.z)*(this.l-.15);b.vz*=-.64
  }
  this.grab=Math.max(0,this.grab-dt);
  if(b.y<1.95){
   // A fast shot needs a direct hit, an active challenge or a keeper's dive.
   const fast=this.local2v2&&this.m===1&&Math.hypot(b.vx,b.vz)>14;
   const candidates=this.p.filter(p=>!p.dive&&(p.i!==this.last||this.grab===0)&&
    dist(p,b)<(fast&&p.reach<=0?.36:this.m===1?1.03:1.26));
   candidates.sort((a,c)=>dist(a,b)-dist(c,b));
   if(candidates.length)this.take(candidates[0])
  }
 }
 tick(dt){
  if(this.phase==='ready'||this.phase==='end')return;
  this.age+=dt;
  if(this.phase==='point'){
   for(const p of this.p){p.y=Math.max(0,p.y-dt*2);p.swing=Math.max(0,p.swing-dt);p.vx*=.88;p.vz*=.88}
   if(this.m===0)this.ball.y=Math.max(.24,this.ball.y-5*dt);
   if(this.m===2)this.ball.y=.10;
   if(this.m===1)this.ball.z=clamp(this.ball.z+dt*this.ball.vz*.23,-this.l-1,this.l+1);
   if(this.age>1.52){
    if(this.score[this.winner]>=this.cfg.win){this.phase='end';this.event('end',this.winner)}
    else {this.reset(1-this.winner);if(!this.computer(this.owner))this.phase='ready'}
   }
   return
  }
  this.elapsed+=dt;
  if(this.local2v2){
   if(!this.soloTeam)playTeam(this,0,dt);
   playTeam(this,1,dt)
  }else if(!this.duo)this.cpu(dt);
  for(const p of this.p)this.move(p,dt);
  if(this.m!==2||this.teams){
   for(let i=0;i<this.p.length;i++)for(let j=i+1;j<this.p.length;j++){
    const a=this.p[i],b=this.p[j],d=dist(a,b);
    if(d>=1.02)continue;
    if(!d){a.x-=.51;b.x+=.51;continue}
    const shift=(1.02-d)*.5/Math.max(.001,d),x=(a.x-b.x)*shift,z=(a.z-b.z)*shift;
    a.x+=x;a.z+=z;b.x-=x;b.z-=z
   }
  }
  for(const p of this.p)this.bounds(p);
  this.advanceBall(dt)
 }
}
