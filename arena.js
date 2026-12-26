'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
const H=800;
class Match{
  constructor(i){
    this.mode=i;this.score=this.rival=this.used=this.clock=0;
    this.phase='ready';this.timer=0;this.keys=new Set();this.effects=[];
    this.cross=null;this.pressed=false;this.cueText='';
    this.playerX=0;this.botX=0;this.swing=this.botSwing=0;this.rally=0;
    this.hand=1;this.botHand=-1;
    this.history=[];
    this.resize();
  }
  resize(){
    this.w=innerWidth*H/innerHeight;this.mid=this.w/2;
    this.field=Math.min(830,this.w*.89);
    this.line=515-clamp((780-this.w)*.25,0,108);
    if(this.mode===1)$('#match').style.setProperty('--horizon',(this.line/8)+'vh');
    this.r=Math.min(60,this.w*.12);
    this.size=Math.min(1,this.w/700+.24);
    this.far=Math.min(440,this.w*.73);this.near=Math.min(940,this.w*1.18);
    this.cross=null;
  }
  hud(){
    const s=sports[this.mode];
    $('#scoreboard').innerHTML=this.mode===2?
      '你 <b>'+this.score+'</b><em></em><small>抢五</small><em></em><b>'+this.rival+'</b> 对手':
      s.title+' <b>'+this.score+'</b><em></em><small>第 '+Math.min(this.used+1,s.limit)+' / '+s.limit+' 球</small>';
    if(this.mode!==2){
      const row=document.createElement('div');row.className='attempts';
      for(let i=0;i<s.limit;i++){
        const dot=document.createElement('span');
        if(i<this.history.length)dot.className=this.history[i]?'hit':'lost';
        else if(i===this.used)dot.className='current';
        row.append(dot)
      }
      $('#scoreboard').append(row)
    }
    this.hint()
  }
  setCue(text){
    if(this.cueText!==text){this.cueText=text;$('#cue').innerHTML=text}
  }
  hint(){
    if(this.phase==='result'||this.phase==='shoot')return this.setCue('');
    if(this.mode===0){
      if(this.pressed&&this.cross&&this.basketAim().hit)return this.setCue('<strong>瞄准了，松手投篮！</strong>');
      return this.setCue(this.used<2?'点击篮圈投篮 · 按住可瞄准':'按住瞄准 · 准星变绿时松手')
    }
    if(this.mode===1)return this.setCue('点击球门空当射门 · 避开门将');
    if(this.phase==='ready')return this.setCue('点击左侧或右侧发球');
    if(this.phase==='away')return this.setCue('对方接球中');
    if(this.canSmash()&&!this.smash)return this.setCue('<strong>现在点击左侧或右侧扣杀！</strong>');
    if(this.selected)return this.setCue((this.selected<0?'↖ 左路':'右路 ↗')+(this.smash?' <strong>扣杀！</strong>':' · 已准备回球'));
    this.setCue('点击左侧或右侧回球 · 变黄可扣杀')
  }
  hoop(t=this.clock){
    const level=Math.max(0,this.used-1);
    const a=Math.min(this.w*.21,215)*Math.min(1,level*.37);
    return {x:this.mid+a*Math.sin(t*(.54+.086*level)),y:303+Math.max(0,level-4)*6*Math.sin(t*1.19)}
  }
  keeper(){
    return .225*Math.sin(this.clock*(1.26+this.used*.17))+.024*Math.sin(this.clock*3)
  }
  releaseInput(){this.keys.clear();this.pressed=false;this.cross=null}
  aim(x,y){
    this.cross={x:clamp(x,0,this.w),y:clamp(y,0,700)}
  }
  pointer(type,x,y){
    if(screen!=='playing')return;
    if(this.mode===2){
      if(type==='down')this.strike(x<this.mid?-1:1);
      return
    }
    if(this.phase!=='ready')return;
    if(type==='down')this.pressed=true;
    if(type==='up'&&!this.pressed)return;
    if(y>565&&type!=='move'){this.cross=null;if(type==='up')this.pressed=false;return}
    if(y<566||this.pressed)this.aim(x,y);
    else this.cross=null;
    if(type==='up'){
      this.pressed=false;this.shoot()
    }
  }
  key(code,down){
    if(!down){this.keys.delete(code);return}
    if(screen!=='playing')return;
    if(this.mode===2){
      if(['ArrowLeft','ArrowRight','Space','Enter'].includes(code))this.strike(code==='ArrowLeft'?-1:code==='ArrowRight'?1:-this.hand);
      return
    }
    if(this.phase!=='ready')return;
    if(!this.cross)this.aim(this.mid,this.mode===0?303:this.line-this.field/6);
    if(code==='Space'||code==='Enter'){this.shoot();return}
    this.keys.add(code);this.moveAim(.037)
  }
  moveAim(dt){
    const dx=+this.keys.has('ArrowRight')-this.keys.has('ArrowLeft');
    const dy=+this.keys.has('ArrowDown')-this.keys.has('ArrowUp');
    if(!dx&&!dy)return;
    const step=Math.min(this.field*.72,464)*dt;
    if(this.cross)this.aim(this.cross.x+step*dx,this.cross.y+step*dy)
  }
  basketAim(){
    const end=this.hoop(this.clock+.69);
    const dx=(this.cross.x-end.x)/this.r,dy=(this.cross.y-end.y)/this.r;
    return {hit:Math.hypot(dx,dy*.8)<.72,dir:Math.sign(dx)||1}
  }
  shoot(){
    if(!this.cross||this.phase!=='ready')return;
    this.phase='shoot';this.timer=0;this.duration=this.mode===0?.69:.46;this.hint();
    const {x,y}=this.cross;
    if(this.mode===0){
      const {hit,dir}=this.basketAim();
      this.success=hit;
      const end=this.hoop(this.clock+this.duration);
      this.shot={x:((hit?mix(x,end.x,.48):x)-this.mid)/this.r,y:((hit?end.y:y)-303)/this.r,dir};
      sound('swish')
    }else{
      const gx=(x-this.mid)/this.field,gy=(this.line-y)/this.field;
      const inNet=Math.abs(gx)<.495&&gy>0&&gy<1/3;
      const start=this.keeper(),dx=gx-start;
      const reach=.21+.018*this.used;
      const save=inNet&&Math.hypot(dx,(gy-.13)*.74)<reach;
      this.success=inNet&&!save;
      this.shot={x:gx,y:gy,start,save,inNet,dir:Math.sign(dx)||1,
        dive:Math.abs(dx)>.093,reach:Math.min(Math.abs(dx),reach-.023)};
      sound('kick')
    }
    this.releaseInput()
  }
  target(){
    const a=this.shot;
    return this.mode===0?{x:this.mid+a.x*this.r,y:303+a.y*this.r}:
      {x:this.mid+a.x*this.field,y:this.line-a.y*this.field}
  }
  flight(t,target){
    const basket=this.mode===0;
    const arc=basket?Math.min(222,target.y*.54+55):72;
    const from=basket?632:685-54*this.size;
    const r0=(basket?65:53)*this.size,r1=basket?this.r*.49:this.field*.023;
    const u=basket?t:(1.5-.5*t)*t;
    return {x:mix(this.mid,target.x,u),y:mix(from,target.y,u)-4*arc*t*(1-t),r:mix(r0,r1,u)}
  }
  ball(){
    if(this.phase==='ready')return this.flight(0,{x:0,y:0});
    const target=this.target(),a=this.shot;
    if(this.phase==='shoot')return this.flight(this.timer/this.duration,target);
    const ball=this.flight(1,target),t=this.timer;
    if(this.mode===0){
      if(this.success){
        const ring=this.hoop();
        ball.x=mix(ball.x,ring.x,clamp(t*14,0,1));
        ball.y=ring.y+this.r*(t*7+5*t*t)
      }else{
        ball.x+=a.dir*220*t;ball.y+=1250*t*t-205*t;
      }
    }else if(this.success){
      ball.r*=1-.22*Math.min(1,t*6);
      ball.y=Math.min(this.line-ball.r,ball.y+510*t*t-54*t)
    }else if(a.save){
      ball.x+=a.dir*this.field*.47*t;ball.y+=870*t*t-264*t;ball.r*=1+t*1.6
    }else ball.r*=Math.max(.04,1-1.56*t);
    return ball
  }
  canSmash(){return this.phase==='incoming'&&this.timer/this.duration>=.675}
  strike(dir){
    if(this.phase==='ready'){this.send(dir,false);return}
    if(this.phase!=='incoming')return;
    this.selected=dir;this.smash=this.canSmash();this.hint()
  }
  send(dir,power){
    this.phase='away';this.swing=.31;this.hand=dir;
    this.timer=0;this.duration=power?.53:1.02;
    this.from=this.playerX;this.to=dir*(power?.85:.74);
    this.selected=0;this.power=power;this.rally++;
    if(power)this.burst(this.mid+this.playerX*this.near/2,614,12);
    this.hint();sound(power?'kick':'hit')
  }
  receive(){
    this.phase='incoming';this.timer=0;
    this.botX=this.to;this.from=this.botX;this.botHand=-Math.sign(this.to);this.botSwing=.27;
    this.duration=Math.max(.79,1.26-this.rally*.062-(this.rival+this.score)*.013);
    this.to=(Math.random()<.5?-1:1)*(.24+Math.random()*.42);
    this.power=false;this.selected=0;this.smash=false;this.hint();sound('hit')
  }
  shuttle(){
    if(this.phase==='ready')return {x:this.mid,y:596,z:1,angle:.45};
    if(this.phase==='result')return this.lastBird;
    const away=this.phase==='away',t=clamp(this.timer/this.duration,0,1);
    const p=t*(1.37-.37*t),z=away?1-p:p;
    const a=away?this.near:this.far,b=away?this.far:this.near;
    const x=this.mid+mix(this.from*a,this.to*b,p)/2;
    const arc=this.power?72:174;
    const y=mix(218,610,z)-arc*4*t*(1-t);
    const angle=Math.atan2((this.to*b-this.from*a)*.5*(1.37-.74*t),(away?-392:392)*(1.37-.74*t)-arc*4*(1-2*t));
    return {x,y,z,angle}
  }
  updateRally(dt){
    this.swing=Math.max(0,this.swing-dt);this.botSwing=Math.max(0,this.botSwing-dt);
    const t=this.timer/this.duration;
    if(this.phase==='away'){
      const speed=Math.max(1.01,1.56+.035*this.rival-.09*(this.rally-1));
      if(this.timer>.15)this.botX+=clamp(this.to-this.botX,-speed*dt,speed*dt);
      if(t>=1){
        if(Math.abs(this.to-this.botX)<.17)this.receive();
        else this.point(true)
      }
    }else if(this.phase==='incoming'){
      this.playerX=mix(this.playerX,this.to,Math.min(1,dt*7));
      this.botX*=Math.exp(-dt*.97);
      this.hint();
      if(t>=1){
        if(this.selected)this.send(this.selected,this.smash);
        else this.point(false)
      }
    }
  }
  burst(x,y,count=32){
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2,v=80+Math.random()*350;
      this.effects.push({x,y,vx:Math.sin(a)*v,vy:Math.cos(a)*v-154,life:.72+Math.random()*.2,color:['#fff','#ffcf0d','#ff3850','#3ffffa'][i%4]})
    }
  }
  point(win){
    if(this.mode===2)this.lastBird=this.shuttle();else this.history.push(win);
    this.phase='result';this.timer=0;
    if(win){
      this.score++;
      const spot=this.mode===2?this.lastBird:this.target();
      this.burst(spot.x,spot.y);
    }else if(this.mode===2)this.rival++;
    const good=['好球！ +1','进球！ +1',this.power?'扣杀！ +1':'得分！ +1'];
    const bad=['差一点！',this.shot?.save?'被扑出！':'射偏了！','对手得分'];
    banner(win?good[this.mode]:bad[this.mode],!win);sound(win?'goal':'miss');this.hud()
  }
  update(dt){
    this.timer+=dt;
    this.clock+=dt;
    this.effects=this.effects.filter(e=>{
      e.x+=e.vx*dt;e.y+=e.vy*dt;e.vy+=850*dt;e.life-=dt;return e.life>0
    });
    if(this.phase==='result'){
      if(this.timer>1.03){
        this.used++;
        if((this.mode===2?Math.max(this.score,this.rival):this.used)>=sports[this.mode].limit){finish();return}
        this.phase='ready';this.timer=0;this.rally=0;this.playerX=this.botX=0;
        this.hud()
      }
      return
    }
    if(this.mode===2){this.updateRally(dt);return}
    if(this.phase==='ready'){this.moveAim(dt);this.hint()}
    else if(this.phase==='shoot'&&this.timer>=this.duration)this.point(this.success)
  }
  snapshot(){
    let target=this.mode===0?this.hoop():this.mode===1?{keeper:this.mid+this.keeper()*this.field,goalWidth:this.field}:this.shuttle();
    return {sport:sports[this.mode].name,score:this.score,opponent:this.rival,attempt:this.used+(screen==='result'?0:1),phase:this.phase,
      seconds:+this.timer.toFixed(2),aim:this.cross,view:[this.w,H],target,rally:this.rally,canSmash:this.canSmash(),queued:this.selected}
  }
}
function launchGame(){
  let viewport='';
  class Court extends Phaser.Scene {
    preload(){this.load.image('keeper','assets/keeper.png')}
    create(){
      cutKeeper(this.textures.get('keeper').getSourceImage());
      this.surface=this.textures.createCanvas('surface',2,2);
      this.layer=this.add.image(0,0,'surface').setOrigin(0);
      for(const [event,type] of [['pointerdown','down'],['pointermove','move'],['pointerup','up']]){
        this.input.on(event,p=>{
          if(session&&screen==='playing')session.pointer(type,p.x/this.scale.width*session.w,p.y/this.scale.height*H)
        })
      }
      this.input.on('pointerupoutside',()=>session?.releaseInput());
      this.input.on('gameout',()=>session?.releaseInput());
      window.addEventListener('resize',()=>viewport='');
      this.ready=true
    }
    update(time,delta){
      if(!this.ready||!session){viewport='';return}
      if(screen!=='playing'&&viewport)return;
      const key=innerWidth+'x'+innerHeight;
      if(key!==viewport){
        viewport=key;session.resize();
        const dpr=Math.min(devicePixelRatio||1,2,1920/Math.max(innerWidth,innerHeight));
        const w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);
        this.scale.resize(w,h);this.surface.setSize(w,h);this.layer.setSize(w,h);this.scale.updateBounds()
      }
      if(screen==='playing')session.update(Math.min(.055,delta/1000));
      if(!session)return;
      const c=this.surface.context;
      c.setTransform(this.scale.width/session.w,0,0,this.scale.height/H,0,0);
      c.clearRect(0,0,session.w,H);
      drawCourt(c,session);
    }
  }
  new Phaser.Game({type:Phaser.CANVAS,width:2,height:2,parent:'arena',transparent:true,banner:false,
    scale:{mode:Phaser.Scale.NONE},scene:Court,audio:{noAudio:true},input:{keyboard:false},fps:{target:60}});
  window.__OHMYGAME_PLAYTEST__=()=>({screen,dialog:sheet.open?$('#sheet-title').textContent:null,best,...session?.snapshot()});
}
