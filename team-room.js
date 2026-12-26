import { init } from './ohmygame/client.js';
import { createMultiplayerClient, Smoother } from './ohmygame/multiplayer.js';
import { sports, clamp } from './match.js';

// One room seat per keyboard. Red advances one copy of the physics for all four
// players. Blue sends its two sticks and an ordered, acknowledged set of button edges.
const modelKeys=['owner','last','age','elapsed','score','phase','winner','rally','flight','grab','ball'];
const playerKeys=['p0','p1','p2','p3'];
const effectNames=['goal','kick','throw','dash','dive','save','bounce','steal','block','point','pass','hit'];
const round=(k,x)=>typeof x==='number'?Math.round(x*1000)/1000:x;
const axis=n=>Number.isFinite(n)?clamp(n,-1,1):0;
const message={
 not_configured:'联机服务尚未配置', room_limit:'房间已满或暂时无法建房',
 request_failed:'无法进入房间，请确认房间码有效、比赛尚未开始。',
 offline:'无法连接联机服务，请检查网络。', timeout:'连接超时，请重试。',
 connection_closed:'连接已断开，请重新进房。', not_connected:'连接中断，请重试。',
 opponent_left:'对方已退出房间。可以重新建房或加入其他比赛。',
 sign_in_required:'请先登录 OhMyGame。',busy:'正在连接，请稍候。'
};

export function perform(m,index,key,down){
 if(key===2){if(down)m.pass(index);return}
 if(key===3){m.p[index].hold=false;return}
 m.action(index,down,key===1)
}
export class TeamRoom{
 constructor(ui){
  this.ui=ui;this.active=false;this.game=null;this.sport=0;
  this.startup=this.init()
 }
 async init(){
  try{
   this.local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
   const sdk=await init({allowLocalhost:this.local});
   this.client=createMultiplayerClient(sdk,{
    onReady:(id,code)=>{this.id=id;this.code=code||this.code},
    onStatus:status=>{
     this.status=status;
     if(!this.active)return;
     if(status==='closed'||status==='error')this.fail({code:'connection_closed'});
     if(status==='reconnecting')this.ui.status('网络中断，正在重连…')
    },
    onSnapshot:s=>{if(this.active)this.snapshot(s)},
    onMessage:(from,msg)=>{
     if(!this.active||msg?.type!=='leaving'||from===this.id)return;
     if(!this.client.snapshot?.state.players.some(p=>p.playerId===from))return;
     // Let the SDK finish delivering the peer's final snapshot and leave event.
     const id=this.id;
     setTimeout(()=>{
      if(!this.active||id!==this.id)return;
      if(this.done){this.leave(false);this.ui.departed()}
      else{this.leave(false);this.ui.error(message.opponent_left)}
     },120)
    },
    onCommandResult:r=>{if(this.active&&!r.accepted)this.fail(r.error)},
    onError:e=>{if(this.active&&this.status!=='reconnecting')this.fail(e)}
   });
   this.active=true;
   if(!(await this.client.reconnect()))this.active=false
  }catch(e){this.active=false;this.error=message[e.code]||'无法加载联机服务，请稍后刷新。'}
 }
 async enter(sport,code=''){
  await this.startup;
  if(this.error||!this.client){this.ui.error(this.error);return}
  this.active=true;this.sport=sport;this.waitKey='';this.code=code;this.id=null;
  this.synced=this.paused=this.away=this.done=false;
  try{
   if(code)await this.client.joinRoom({roomCode:code,displayName:'蓝队'});
   else await this.client.createRoom({displayName:'红队 · '+sports[sport].name})
  }catch(e){if(this.active)this.fail(e)}
 }
 command(type){
  try{this.client.sendCommand(type)}catch(e){this.fail(e)}
 }
 leave(notify=true){
  this.active=false;
  if(notify&&this.status==='connected'){
   try{this.client.emit({type:'leaving'})}catch{}
  }
  this.game=null;this.round=null;this.code='';this.id=null;this.waitKey='';
  this.ui.status('');
  try{this.client?.leave()}catch{}
 }
 fail(e){
  this.lastError=e?.code||e?.name||'unknown';
  this.lastDetail=e?.message?.slice(0,132);
  const msg=message[e?.code]||'房间连接失败，请检查房间码或重新建房。';
  this.leave(false);this.ui.error(msg)
 }
 get connected(){return this.active&&this.status==='connected'&&this.both}
 get stopped(){return !this.connected||this.paused||this.away||!this.synced}
 prepare(team,packet){
  this.lastError=this.lastDetail=undefined;
  this.team=team;this.round=packet?.round??Date.now();
  this.paused=false;this.away=false;this.synced=false;
  this.seq=this.ack=packet?.ack||0;this.buttons=[];this.effects=[];this.fx=0;
  this.stamp=-1;this.sent=0;this.received=0;this.done=false;this.endReported=false;
  this.smooth=new Smoother({intervalMs:this.client.tickMs,angles:['yaw'],snapDistance:2.8,mode:'damped'});
  this.game=this.ui.begin(this.sport,team);
  if(packet)this.apply(packet,true);
  if(team===0&&packet){this.fx=packet.fx||0;this.stamp=packet.stamp||0}
 }
 snapshot({state:s}){
  const id=this.client.playerId||this.id;
  if(!id)return;
  const host=s.players.find(p=>p.playerId===s.ownerId);
  const guest=s.players.find(p=>p.playerId!==s.ownerId);
  const team=id===s.ownerId?0:1;
  this.both=!!(host?.connected&&guest?.connected);
  if(s.phase==='closed'||!host||!s.players.some(p=>p.playerId===id)){
   this.fail({code:'connection_closed'});return
  }
  if(s.phase==='lobby'){
   const sport=sports.findIndex(c=>host.displayName?.includes(c.name));
   if(sport>=0)this.sport=sport;
   const code=this.client.roomCode||this.code;
   this.team=team;this.code=code;
   const key=[team,code,this.both,this.sport].join('/');
   if(this.waitKey!==key){
    this.waitKey=key;this.ui.wait(team,this.sport,code,this.both)
   }
   return
  }
  if(s.phase!=='playing'&&s.phase!=='finished')return;
  if((!guest||this.game&&team!==this.team)&&s.phase==='playing'){this.fail({code:'connection_closed'});return}
  const states=s.game?.players||{};
  const red=states[s.ownerId],blue=states[guest?.playerId];
  this.winners=[s.ownerId,guest?.playerId];
  // A fresh round starts with empty owner states. The guest waits for the
  // first red frame, so it never guesses which court or serving side to use.
  const newGame=!this.game||(this.done&&s.phase==='playing'&&this.previous==='finished');
  if(newGame){
   if(team&&!red?.model){this.ui.status('正在同步球场…');return}
   if(red?.model)this.sport=red.mode;
   if(!sports[this.sport]){this.fail();return}
   this.prepare(team,red?.model?red:null)
  }
  this.previous=s.phase;
  if(!team){
   if(blue?.round===this.round){
    this.synced=true;
    this.away=!!blue.paused;
    this.readBlue(blue)
   }
  }else if(red?.round===this.round){
   this.synced=true;
   this.away=!!red.paused;
   if(red.stamp>this.received)this.apply(red,false)
  }
  // Releases while the other keyboard is paused may never reach the host.
  if(!team&&this.stopped)for(const p of this.game.p){p.hold=false;p.wind=0}
  if(s.phase==='finished'){
   this.finished(s.winnerPlayerId===s.ownerId?0:1)
  }else if(!team&&red?.model?.phase==='end'&&!this.endReported){
   this.endReported=true;
   try{this.client.finishRound([this.winners[this.game.winner]])}catch(e){this.fail(e)}
  }
 }
 finished(winner){
  if(this.done)return;
  this.done=true;this.game.phase='end';this.game.winner=winner;
  this.game.score[winner]=this.game.cfg.win;
  this.ui.status('');this.ui.finish(winner)
 }
 readBlue(packet){
  const m=this.game;
  if(!Array.isArray(packet.moves)||!Array.isArray(packet.buttons))return;
  for(const action of packet.buttons.slice(-16)){
   if(!Array.isArray(action))continue;
   const [seq,i,key,down,x,z]=action;
   if(!Number.isSafeInteger(seq)||seq<=this.ack||![1,3].includes(i)||![0,1,2,3].includes(key))continue;
   this.ack=seq;
   if(!this.stopped){
    m.inputs[i].x=axis(x);m.inputs[i].z=axis(z);perform(m,i,key,!!down)
   }
  }
  for(const i of [1,3]){
   const a=m.inputs[i];a.x=axis(packet.moves[i-1]);a.z=axis(packet.moves[i]);
   if(this.stopped)m.p[i].hold=false;
   else if(a.x||a.z)m.start()
  }
 }
 button(index,key,down){
  if(this.stopped)return;
  const m=this.game;
  if(this.team===0){perform(m,index,key,down);return}
  const {x,z}=m.inputs[index];
  this.buttons.push([++this.seq,index,key,down?1:0,x,z]);
  if(this.buttons.length>16)this.buttons.shift();
  this.publish()
 }
 record(type,p){
  if(this.team||!this.game||!effectNames.includes(type))return;
  this.effects.push([++this.fx,type,p?.i,p?.label]);
  if(this.effects.length>5)this.effects.shift()
 }
 publish(){
  if(!this.game||!this.active||this.done||this.status!=='connected')return;
  const m=this.game;
  let frame;
  if(this.team){
   const a=m.inputs[1],b=m.inputs[3];
   frame={moves:[a.x,a.z,b.x,b.z],buttons:this.buttons.slice()}
  }else{
   // Top-level player fields keep dives within the room's JSON depth limit
   // and let the SDK omit unchanged teammates from delta updates.
   const model={};
   for(const key of modelKeys)if(m[key]!==undefined)model[key]=m[key];
   frame={model,mode:m.m,stamp:++this.stamp,ack:this.ack,fx:this.fx,effects:this.effects}
   for(const p of m.p)frame[playerKeys[p.i]]=p;
  }
  frame.round=this.round;frame.paused=this.paused;
  try{this.client.setState(JSON.parse(JSON.stringify(frame,round)))}
  catch(e){if(e.code!=='not_connected')this.fail(e)}
 }
 apply(packet,first){
  const m=this.game,data=packet.model;
  const players=playerKeys.map(key=>packet[key]);
  if(players.some((p,i)=>p?.i!==i)||!Array.isArray(data?.score)||!data.ball)return;
  this.received=packet.stamp;this.ack=packet.ack;
  this.seq=Math.max(this.seq,this.ack);this.buttons=this.buttons.filter(a=>a[0]>this.ack);
  const reset=first||data.phase==='ready'&&m.phase!=='ready';
  if(reset)this.smooth.retain([]);
  for(const k of modelKeys)if(k!=='ball'&&data[k]!==undefined)m[k]=structuredClone(data[k]);
  for(const [j,p] of players.entries()){
   const {x,y,z,yaw}=p;
   Object.assign(m.p[j],structuredClone(p));
   this.smooth.push('p'+j,{x,y,z,yaw})
  }
  Object.assign(m.ball,data.ball);
  this.smooth.push('ball',{x:m.ball.x,y:m.ball.y,z:m.ball.z});
  if(!first&&Array.isArray(packet.effects))for(const e of packet.effects){
   if(Array.isArray(e)&&e[0]>this.fx&&effectNames.includes(e[1]))this.ui.effect(e[1],{i:e[2],label:e[3]})
  }
  this.fx=packet.fx||0
 }
 frame(now){
  if(!this.game||!this.active||this.done)return;
  if(this.connected&&!this.away&&now-this.sent>=this.client.tickMs*.72){
   this.sent=now;this.publish()
  }
  const waiting=!this.connected?'等待另一台电脑重连…':!this.synced?'正在同步球场…':this.away?'对方已暂停，等待继续…':'';
  this.ui.status(waiting);
  if(this.team){
   for(const p of this.game.p)Object.assign(p,this.smooth.get('p'+p.i));
   Object.assign(this.game.ball,this.smooth.get('ball'))
  }
 }
}
