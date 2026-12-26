// All targets are in court coordinates. The choice of who challenges for
// the ball is shared by both players, even when one is human-controlled.
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const limit=(x,r)=>Math.min(r,Math.max(-r,x));
function run(a,p,x,z,speed){
 const dx=x-p.x,dz=z-p.z,k=speed/Math.max(.62,Math.hypot(dx,dz));
 a.x=dx*k;a.z=dz*k
}

function doubles(m,p,mate,a){
 const f=m.flight,side=p.i<2?-p.s:p.s;
 if(m.owner===p.i){
  if(m.age>.94){
   a.x=side*.56;m.action(p.i,true)
  }
  return
 }
 if(f?.target===p.team){
  const d=distance(p,f.end),other=distance(mate,f.end);
  // Give the human first choice on a shuttle they can already reach.
  const mine=m.computer(mate.i)?d<other||(d===other&&p.i<2):d+.22<other&&other>1.66;
  if(mine){
   if(f.time-f.remaining>.17)run(a,p,f.end.x,f.end.z,.74);
   if(f.remaining<.32&&distance(p,m.ball)<1.7&&p.reach<=0){
    // Aim into both lanes and vary the depth, without perfect returns.
    const late=m.rally>=4&&Math.random()<Math.min(.26,.028*(m.rally-3));
    if(late){p.miss=m.rally;return}
    const across=Math.random()<.58?-1:1;
    p.aim=across*p.s*(.4+Math.random()*.49);
    p.drop=m.rally>2&&Math.random()<.28;
    m.action(p.i,true,m.rally>2&&!f.smash&&Math.random()<.22)
   }
   return
  }
 }
 // Stay on the other side of the lane so a partner can get to the net.
 const flank=Math.abs(mate.x)>.78?-Math.sign(mate.x):side;
 run(a,p,flank*1.73,p.s*(Math.abs(mate.z)>5.4?3.55:4.95),.56)
}

function clearLane(p,mate,opponents){
 const x=mate.x-p.x,z=mate.z-p.z,len=x*x+z*z;
 return !opponents.some(o=>{
  const t=((o.x-p.x)*x+(o.z-p.z)*z)/len;
  return t>0&&t<1&&Math.hypot(o.x-p.x-t*x,o.z-p.z-t*z)<1.2
 })
}

function attack(m,p,mate,a,opponents){
 const soccer=m.m===1,held=m.elapsed-p.since;
 const guard=distance(p,opponents[0])<distance(p,opponents[1])?opponents[0]:opponents[1];
 const gap=distance(p,guard),range=m.range(p);
 if(p.hold){
  if(soccer)a.x=p.aim;
  if(p.wind>=p.skill)m.action(p.i,false);
  return
 }
 const advanced=(p.z-mate.z)*p.s;
 const canPass=held>.39&&m.elapsed-m.lastPass[p.team]>1.85&&!mate.dive&&distance(p,mate)>2.2&&clearLane(p,mate,opponents);
 if(canPass&&(advanced>2.2||gap<2.6&&advanced>-4||!m.computer(mate.i)&&range>7&&held>1.15)){
  m.pass(p.i);return
 }
 if(held>.35&&(range<(soccer?11.2:6.7)||held>4.9)){
  if(soccer){
   const keeper=opponents[0].z*p.s<opponents[1].z*p.s?opponents[0]:opponents[1];
   a.x=(keeper.x>0?-1:1)*(.54+Math.random()*.44);
  }
  m.action(p.i,true);p.skill=soccer?.63+Math.random()*.23:.7+(Math.random()-.5)*.38;
  return
 }
 const lane=guard.x>p.x?-1:1;
 run(a,p,gap<3.4?limit(p.x+lane*2.8,m.w*.72):p.x*.36,-p.s*(m.l-1.8),.83)
}

function defend(m,p,o,a,dt){
 const gap=distance(p,o);
 run(a,p,o.x+o.vx*.12+.48*Math.sin(m.elapsed*2.9+p.i),o.z+p.s*1.22+o.vz*.12,.76);
 if(gap<1.82&&p.lock<=0&&o.guard<=0){
  p.budget+=dt;
  if(p.budget>.73){m.action(p.i,true);p.budget=0}
 }else p.budget=0
}

function looseBall(m,p,a,first){
 const b=m.ball,f=m.flight,s=p.s;
 if(f?.pass){
  if((m.last^2)===p.i)run(a,p,f.end.x,f.end.z,.88);
  else if(p.team!==m.last%2&&first)run(a,p,b.x+b.vx*.13,b.z+b.vz*.13,.8);
  return
 }
 if(f){
  run(a,p,first?f.end.x:p.x*.65,f.end.z+s*(first?0:2.6),.76);
  if(f.target===p.team&&f.time-f.remaining>.12&&p.lock<=0&&distance(p,b)<1.5&&b.y<2.75)m.action(p.i,true);
  return
 }
 if(m.inOwnBox(p)&&b.vz*s>4&&m.last%2!==p.team&&p.saveCD<=0){
  const t=(p.z-b.z)/b.vz;
  if(t>0&&t<.27&&Math.abs(b.x+b.vx*t-p.x)<3.3){m.action(p.i,true,true);return}
 }
 if(first||distance(p,b)<2.3)run(a,p,b.x+b.vx*.14,b.z+b.vz*.14,.86);
 else run(a,p,b.x*.28,s*(m.l-2.4),.74)
}

export function playTeam(m,team,dt){
 const pair=[m.p[team],m.p[team+2]],carrier=m.p[m.owner];
 const opponents=[m.p[1-team],m.p[3-team]];
 const target=carrier||m.flight?.end||m.ball;
 const closer=distance(pair[0],target)<=distance(pair[1],target)?pair[0]:pair[1];
 for(const p of pair){
  if(!m.computer(p.i))continue;
  const a=m.inputs[p.i],mate=m.p[p.i^2];
  a.x=a.z=0;
  if(p.dive)continue;
  if(m.m===2){
   if(p.miss!==m.rally)doubles(m,p,mate,a);
   continue
  }
  if(!carrier)looseBall(m,p,a,p===closer);
  else if(carrier===p)attack(m,p,mate,a,opponents);
  else if(carrier===mate){
   const wing=Math.abs(mate.x)>.9?-Math.sign(mate.x):Math.sign(p.x)||1;
   run(a,p,wing*m.w*.45,limit(mate.z-p.s*m.l*.32,m.l-2.4),.78)
  }else if(p===closer)defend(m,p,carrier,a,dt);
  else{
   const depth=m.m===1?m.l-2.6:Math.min(m.l-2.35,Math.max(1.7,carrier.z*p.s+3.6));
   run(a,p,limit(carrier.x*.4,2.3),depth*p.s,.79)
  }
 }
}
