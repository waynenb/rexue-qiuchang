import * as T from './vendor/three.module.min.js';
import {clamp,mix} from './match.js';
import {makeBall,shadow,group,solid,ring,paint,ground,actor,buildField} from './scene.js';
const TAU=2*Math.PI;
export class Arena{
 constructor(el){
  this.el=el;
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  this.renderer.setClearColor(0x79d6ff);el.append(this.renderer.domElement);
  this.sky=new T.TextureLoader().load(new URL('./assets/stadium.png',import.meta.url).href);
  this.sky.colorSpace=T.SRGBColorSpace;
  this.cam=[0,1].map(()=>new T.PerspectiveCamera(54,1,.07,110));
  this.size()
 }
 size(){
  const scale=Math.min(1.65,devicePixelRatio||1,1630/Math.max(innerWidth,innerHeight));
  this.renderer.setPixelRatio(scale);
  this.renderer.setSize(innerWidth,innerHeight,false);
  this.portrait=innerHeight>innerWidth;
 }
 dispose(){
  if(!this.scene)return;
  this.scene.traverse(o=>{
   o.geometry?.dispose();
   if(o.material){o.material.map?.dispose();o.material.dispose()}
  });
  this.scene=null;this.meshes=null;this.gates=null;this.renderer.renderLists.dispose()
 }
 build(m){
  this.dispose();this.size();
  const scene=this.scene=new T.Scene();scene.background=this.sky;
  const daylight=new T.HemisphereLight(0xfffaff,0xd9e7ff,1.93);scene.add(daylight);
  const sun=new T.DirectionalLight(0xfff1d6,1.96);sun.position.set(6,11,5);scene.add(sun);
  this.gates=buildField(scene,m);
  this.meshes=m.p.map(p=>actor(scene,p.i,m.m));
  this.ball=makeBall(scene,m.m);
  if(m.m===1){
   this.aim=group(scene);
   ring(this.aim,solid(0xffe121),0,0,0,.57,.065).rotation.x=0;
   ring(this.aim,solid(0x0e2147),0,0,0,.65,.032).rotation.x=0
  }
  this.shade=shadow(scene,.81,.68);
  this.mark=group(scene);
  ring(this.mark,solid(0xffed0e),0,.052,0,.78,.057);
  ring(this.mark,solid(0xffffff),0,.051,0,.91,.021);
  this.cameras=[null,null];this.t=0;this.lastPlayers=null
 }
 follow(m,i,dt,w,h){
  const p=m.p[m.seats[i]],b=m.ball,s=p.s,cam=this.cam[i],aspect=w/h;
  // When the other view already follows the ball, keep this camera on the runner.
  let dx=b.x-p.x,dz=b.z-p.z;
  if(m.soloTeam&&m.m!==2){
   const mate=m.p[m.seats[1-i]];
   const distance=Math.hypot(dx,dz),other=Math.hypot(b.x-mate.x,b.z-mate.z);
   const pull=mix(1,2/Math.max(2,distance),clamp((distance-other)/4,0,1));
   dx*=pull;dz*=pull
  }
  const behind=clamp(dz*s,0,27);
  const gap=Math.abs(dx);
  const spread=clamp((gap-2.7)/Math.max(.53,aspect)*.62,0,9);
  const retreat=behind+spread;
  const doubles=m.local2v2&&m.m===2;
  const far=doubles?6.45:m.m===2?5.2:5.6;
  const x=p.x*.9+dx*(.14+clamp(spread*.08,0,.35));
  const z=p.z+s*(far+retreat);
  const lift=3.25+retreat*.55+clamp((Math.abs(p.x)-m.w*.65)*.26,0,1.3);
  const focusX=.86*p.x+.36*dx;
  const focusZ=p.z-s*(m.m===2?3.55:4.35)+s*(behind-Math.max(0,behind-10)*.32);
  // Keep the shuttle under the scoreboard on high clears in local doubles.
  const focusHeight=doubles?1.73+clamp((b.y-3)*.21,0,.86):m.m===2?1.29:1.1;
  const target={x:x+.46*s,z,y:lift,tx:focusX,ty:focusHeight,tz:focusZ};
  if(!this.cameras[i])this.cameras[i]=target;
  const c=this.cameras[i];
  for(const key in target)c[key]=mix(c[key],target[key],1-Math.exp(-dt*10.5));
  cam.aspect=aspect;cam.fov=(doubles?61:54)+clamp((1.15-aspect)*26,0,22);
  cam.position.set(c.x,c.y,c.z);cam.lookAt(c.tx,c.ty,c.tz);cam.updateProjectionMatrix();
  const zoom=clamp(1.45/aspect,1,2.16);
  const horizon=.5-(c.y-c.ty)/(Math.hypot(c.z-c.tz,c.x-c.tx)*2*Math.tan(cam.fov*Math.PI/360));
  const repeat=clamp(.74/(horizon+.042),1.55,4.8);
  this.sky.repeat.set(1/zoom,repeat);
  this.sky.offset.set((1-1/zoom)*.5,1-repeat);
  return cam
 }
 render(m,dt){
  if(!this.scene)return;
  if(this.lastPlayers!==m.p){this.cameras=[null,null];this.lastPlayers=m.p}
  const b=m.ball,r=this.renderer;
  this.t+=dt;
  this.meshes.forEach(model=>model.pose(m));
  this.ball.position.set(b.x,b.y,b.z);
  if(m.m===2){
   const u=new T.Vector3(-b.vx,-b.vy,-b.vz);
   if(u.lengthSq()>.01)this.ball.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.normalize())
  }else if(m.phase==='live'){
   const v=m.owner<0?b:m.p[m.owner];
   this.ball.rotation.x+=dt*(m.m===0?-3:v.vz*3);this.ball.rotation.z-=dt*v.vx*2.4
  }
  this.shade.position.x=b.x;this.shade.position.z=b.z;
  this.mark.visible=m.m===2&&!!m.flight&&m.phase==='live';
  if(this.mark.visible){
   const t=m.flight.end;this.mark.position.set(t.x,0,t.z);
   this.mark.scale.setScalar(.93+.08*Math.sin(this.t*8))
  }
  r.setScissorTest(true);
  const w=innerWidth,h=innerHeight,split=m.seats.length===2;
  for(let i=0;i<m.seats.length;i++){
   const p=m.p[m.seats[i]];
   const vertical=split&&this.portrait,W=split&&!vertical?w/2:w,H=vertical?h/2:h;
   if(m.soloTeam)for(const slot of m.seats)this.meshes[slot].highlight(slot===p.i);
   const x=vertical?0:i*W,y=vertical?(1-i)*H:0;
   const cam=this.follow(m,i,dt,W,H);
   if(m.m===1){
    this.aim.visible=p.hold;
    if(this.aim.visible)this.aim.position.set(m.shotX(p),1.28,-p.s*(m.l-.1))
   }
   // See the home goal on defence, without putting the goal frame between camera and carrier.
   const homeSide=b.z*p.s,behind=(b.z-p.z)*p.s;
   this.gates.forEach((o,j)=>{
    o.visible=p.team===j||homeSide>m.l-3.4&&(behind>(m.m===1?.5:2.1)||m.phase==='point')
   });
   r.setViewport(x,y,W,H);r.setScissor(x,y,W,H);r.render(this.scene,cam)
  }
  r.setScissorTest(false)
 }
}
