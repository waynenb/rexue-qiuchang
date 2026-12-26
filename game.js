import {Match, sports, clamp, jerseys} from './match.js';
import {TeamRoom,perform} from './team-room.js';
import {Arena} from './view.js';
import {setupKeyboard,physicalKey} from './keyboard.js';
import {Gamepads,moveFocus} from './gamepads.js';
const $=s=>document.querySelector(s);
const icons = {
  controller:'<path d="M7 5h10c3 0 4 3 5 9 1 6-2 7-5 3l-1-1H8l-1 1c-3 4-6 3-5-3C3 8 4 5 7 5Z" stroke="currentColor" stroke-width="2.2"/><path d="M5 10.7h4.4M7.2 8.5v4.4" stroke="currentColor" stroke-width="2"/><circle cx="15" cy="11.6" r="1.25" fill="currentColor"/><circle cx="18" cy="9.4" r="1.25" fill="currentColor"/>',
  keyboard:'<rect x="1" y="4" width="22" height="16" rx="3" stroke="currentColor" stroke-width="2.3"/><path d="M5 9h.2M10 9h.2M15 9h.2M19 9h.2M5 12h.2M10 12h.2M15 12h.2M19 12h.2M8 16h8" stroke="currentColor" stroke-width="2.3"/>',
  star:'<path d="M12 1 15.6 8 23 9.3 17.6 14.8 18.8 22.5 12 18.9 5.2 22.5 6.4 14.8 1 9.3 8.4 8Z" fill="#ffcf11" stroke="#111d45" stroke-width="1.8"/><path d="M12 4 10 9.8 5 10.7 11.4 11Z" fill="#fff"/>',
  sound:'<path d="M2 9H6L12 4V20L6 15H2Z" stroke="currentColor" stroke-width="2.4" fill="currentColor"/><path d="M16 8Q20 12 16 16M19 4Q26 12 19 20" stroke="currentColor" stroke-width="2.5"/>',
  mute:'<path d="M2 9H6L12 4V20L6 15H2Z" stroke="currentColor" stroke-width="2.4" fill="currentColor"/><path d="M16 9L22 15M16 15L22 9" stroke="currentColor" stroke-width="2.7"/>',
  help:'<path d="M6 7C6 0 19 0 18 7C17.4 11.5 12 10 12 15" stroke="currentColor" stroke-width="4"/><circle cx="12" cy="21" r="2.2" fill="currentColor"/>',
  fast:'<path d="M0 3H6L14 12 6 21H0L8 12ZM10 3H16L24 12 16 21H10L18 12Z" fill="currentColor"/>',
  arrow:'<path d="M4 12H20M13 5L20 12 13 19" stroke="currentColor" stroke-width="4"/>',
  back:'<path d="M21 12H3M11 4L3 12 11 20" stroke="currentColor" stroke-width="4"/>',
  pause:'<path d="M7 4V20M17 4V20" stroke="currentColor" stroke-width="5.5"/>'
};
function icon(name){return '<svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" fill="none">'+icons[name]+'</svg>'}
function load(key,init){try{return JSON.parse(localStorage.getItem('court.'+key))??init}catch{return init}}
function save(key,value){try{localStorage.setItem('court.'+key,JSON.stringify(value));return true}catch{return false}}
const theme=(s,i)=>'--base:'+s.palette[0]+';--deep:'+s.palette[1]+';--pale:'+s.palette[2]+';--pos:'+i*50+'%';
let enabled=load('sound',true),audioContext;
function unlock(){
  if(!enabled||!window.AudioContext)return;
  if(!audioContext)audioContext=new AudioContext();
  if(audioContext.state==='suspended')audioContext.resume();
}
function note(f,to,len,vol=0.06,type='sine',delay=0){
  if(!enabled||!audioContext)return;
  const ac=audioContext,t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+len);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+len+.02);
}
function sound(type){
  if(type==='goal'||type==='win'){
    (type==='win'?[523,659,784,1046,1318]:[659,987,1318]).forEach((n,i)=>note(n,n,.26,.076,'triangle',i*.075));
  }else if(type==='miss'){note(260,106,.34,.085,'triangle')}
  else if(type==='kick'){note(185,43,.22,.32);note(820,135,.09,.09,'triangle')}
  else if(type==='hit'){note(1100,150,.115,.155,'triangle');note(350,115,.08,.1)}
  else if(type==='swish'){note(440,130,.19,.09,'triangle')}
  else{note(620,990,.11,.065)}
}
function soundIcons(){
  document.querySelectorAll('.sound').forEach(b=>{
    b.innerHTML='<i>'+icon(enabled?'sound':'mute')+'</i>';
    b.setAttribute('aria-label',enabled?'关闭声音':'开启声音');
    b.onclick=()=>{enabled=!enabled;save('sound',enabled);unlock();sound('tick');soundIcons()}
  })
}
let screen='lobby',mode=0,session=null;
const sheet=$('#sheet');
function banner(text,miss=false){
  const el=$('#feedback');el.textContent=text;el.classList.toggle('miss',miss);
  el.getAnimations().forEach(a=>a.cancel());
  if(text)el.animate([{opacity:0,scale:.82},{opacity:1,scale:1.03,offset:.16},{opacity:1,scale:1,offset:.74},{opacity:0,translate:'0 -32px'}],{duration:880,fill:'forwards'})
}
function showSheet(title,body,actions){
  sheet.innerHTML='<h2 id="sheet-title">'+title+'</h2>'+body+'<div class="actions"></div>';
  for(const [label,fn,minor] of actions){
    const btn=document.createElement('button');btn.textContent=label;btn.className='action'+(minor?' minor':'');
    btn.onclick=()=>{sound('tick');sheet.close();fn?.()};sheet.querySelector('.actions').append(btn);
  }
  const opener=sheet.querySelector('.keyOpener');
  if(opener)opener.onclick=keyboard.open;
  const controller=sheet.querySelector('.padOpener');
  if(controller)controller.onclick=openPads;
  soundIcons();sheet.showModal();sheet.scrollTop=0
}

const wins=load('wins3d',[[0,0,0],[0,0,0],[0,0,0]]);
const localWins=load('localTeamWins',[[0,0,0],[0,0,0],[0,0,0]]);
let teamSport=0,teamDuo=false;
let duo=false,arena=null,panes=[],last=0,carry=0;
const held=[new Set(),new Set()],hitSource=[null,null],touch=[null,null];
const matchEl=$('#match');
const keyDialog=$('#keySetup');
const padDialog=$('#padSetup'),pads=new Gamepads();
const padHints=[false,false],padInputs=[null,null];
const keyboard=setupKeyboard(keyDialog,load('keysV1',null),codes=>{
 if(session)padHints.fill(false);
 const summary=$('#keySummary');
 if(summary)summary.innerHTML=instructions();
 if(session)drawHUD();
 return save('keysV1',codes)
},()=>sound('tick'));
function setMode(value){
 duo=value;$('#solo').setAttribute('aria-pressed',String(!duo));$('#duo').setAttribute('aria-pressed',String(duo));
 total()
}
function total(){$('#collected').textContent=wins.reduce((n,row,i)=>n+row[duo?1:0]+localWins[i][duo?1:0],0)}
function records(){
 const rows=table=>sports.map((s,i)=>
 '<div class="result-line" style="'+theme(s,i)+'"><b>'+s.name+'</b><span>'+table[i][0]+' 胜</span><strong>'+table[i][1]+' · '+table[i][2]+'</strong></div>').join('');
 showSheet('对战记录','<p>单人胜场　 /　 双人胜场（红队 · 蓝队）</p><h3>本地 1v1</h3>'+rows(wins)+'<h3>本地 2v2</h3>'+rows(localWins)+'<p>战绩保存在当前设备上。</p>',[['返回']])
}
function keyLines(sport,teams=false,soloTeam=false){
 const hit=['投篮','射门','挥拍'][sport]||'击球';
 const special=['冲刺','冲刺 / 扑救','跳杀'][sport]||'特殊动作';
 const layout=soloTeam?'team':session?.seats.length===1?'solo':'pair';
 return keyboard.labels.slice(0,layout==='solo'&&padHints[0]?1:2).map((keys,i)=>{
  const controller=(session?padHints[i]:document.body.classList.contains('padNav'))&&pads.control(i,layout);
  const {move,hit:main,special:skill,pass}=controller?.labels||keys;
  const player=soloTeam?jerseys[i*2]+' 号':(i+1)+'P';
  return player+'　'+move+' · '+main+' '+hit+' · '+skill+' '+special+
   (teams&&sport!==2?' · '+pass+' 传球':'')
 }).join('<br>')
}
function teamHelp(isDuo,sport){
 const note=!isDuo?'你同时控制红队两名球员。':sport===2?'各带一名电脑队友，分守左右两侧。':'队友控球时，按传球键要球。';
 return note+'<br>'+keyLines(sport,true,!isDuo)
}
function instructions(){
 const guide=session?.local2v2?teamHelp(session.duo,mode):keyLines(session?.m,session?.online??true);
 return guide+'<br>按 '+(pads.active?'Start、':'')+keyboard.pauseLabel+' 或 Esc 暂停'
}
function controlsPanel(){
 return '<p class="lineup" id="keySummary">'+instructions()+'</p>'+
  '<div class="controlTools"><button class="circle keyOpener" aria-haspopup="dialog"><i>'+icon('keyboard')+'</i>键盘设置</button>'+
  '<button class="circle padOpener" aria-haspopup="dialog"><i>'+icon('controller')+'</i>手柄</button>'+
  (session?'<button class="circle sound"></button>':'')+'</div>'
}
function localMenu(){
 sound('tick');
 const option=(id,title,lineup)=>'<button id="'+id+'" aria-pressed="false"><strong>'+title+'</strong>'+lineup+'</button>';
 const lineup=(red,blue)=>'<span class="sides"><b>'+red+'</b><i>VS</i><b>'+blue+'</b></span>';
 showSheet('本地 2v2',
  '<div id="lineupChoice">'+
  option('teamSolo','单人双控',lineup('你控两人','两名电脑'))+
  option('teamDuo','双人对战',lineup('1P + 电脑','2P + 电脑'))+'</div>'+
  '<div id="sportsChoice" class="localSports">'+sports.map((s,i)=>'<button id="teamSport'+i+'" aria-pressed="false">'+s.name+'</button>').join('')+'</div>'+
  '<div class="lineup" id="teamHint"></div>',[['返回主页',null,true],['开始比赛',()=>start(teamSport,null,true)]]);
 const choices=[...sheet.querySelectorAll('#sportsChoice button')];
 function update(){
  $('#teamSolo').setAttribute('aria-pressed',String(!teamDuo));
  $('#teamDuo').setAttribute('aria-pressed',String(teamDuo));
  choices.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===teamSport)));
  $('#teamHint').innerHTML=teamHelp(teamDuo,teamSport)
 }
 $('#teamSolo').onclick=()=>{sound('tick');teamDuo=false;update()};
 $('#teamDuo').onclick=()=>{sound('tick');teamDuo=true;update()};
 choices.forEach((el,i)=>el.onclick=()=>{sound('tick');teamSport=i;update()});
 update()
}
const roomWins=load('teamWins',[0,0,0]);
function roomMenu(){
 sound('tick');screen='rooms';
 showSheet('联机 2v2','<p>每台电脑两人，支持键盘和手柄混用</p>'+
 (room.local?'<p class="previewNote">当前为本机预览。跨电脑对战请打开同一个已发布链接。</p>':'')+
 '<div class="roomForm"><b class="redLabel">红队 · 创建房间</b><div id="sportsChoice">'+sports.map((s,i)=>'<button aria-pressed="'+(room.sport===i)+'" id="sport'+i+'">'+s.name+'</button>').join('')+'</div>'+
 '<button class="action" id="create">创建房间</button></div>'+
 '<div class="roomForm"><b class="blueLabel">蓝队 · 加入房间</b><form id="enterRoom">'+
 '<input id="invite" autocomplete="off" aria-label="房间码" placeholder="输入房间码" maxlength="32" required><button class="action" id="join">加入房间</button></form></div>'+
 '<p id="notice" role="status"></p>',[['返回主页',home,true]]);
 const choices=[...sheet.querySelectorAll('#sportsChoice button')];
 choices.forEach((b,i)=>b.onclick=()=>{
  room.sport=i;sound('tick');choices.forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)))
 });
 const enter=async code=>{
  sheet.querySelectorAll('.roomForm button').forEach(b=>b.disabled=true);
  $('#notice').textContent='正在连接…';
  await room.enter(room.sport,code)
 };
 $('#create').onclick=()=>enter('');
 $('#enterRoom').onsubmit=e=>{e.preventDefault();const code=$('#invite').value.trim().toUpperCase();if(code)enter(code)}
}
function waiting(team,sport,code,both){
 screen='rooms';
 const actions=[['退出房间',home,true]];
 if(!team&&both)actions.push(['开始比赛',()=>room.command('start')]);
 showSheet(sports[sport].name+' · 联机 2v2',
  (code?'<div class="roomCode"><p>房间码</p><strong id="code"></strong><button id="copyCode" aria-live="polite">复制</button></div>':'')+
  '<div class="teams"><b class="redLabel">红队'+(!team?' · 本机':'')+'</b><span>VS</span><b class="blueLabel">蓝队'+(team?' · 本机':'')+'</b></div>'+
  '<p>'+(both?(team?'两队已到齐，等待红队开赛':'两队已到齐，可以开赛'):'在另一台电脑上点「联机 2v2」，输入上面的房间码。')+'</p>'+
  '<div class="lineup"><span id="roomControls">'+keyLines(sport,true)+'</span>'+(sport===2?'<br>两人都能接球，注意补位':'')+'</div>',actions);
 if(code){
  const output=$('#code'),copy=$('#copyCode');
  output.textContent=code;
  copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(code);copy.textContent='已复制'}
   catch{
    if(!output.isConnected)return;
    window.getSelection().selectAllChildren(output);
    copy.textContent='请手动复制'
   }
  }
 }
 if(!team&&both)sheet.querySelector('.actions button:last-child').id='startRoom'
}
function roomError(msg){
 if(sheet.open)sheet.close();
 home();
 showSheet('联机提示','<p id="problem"></p>',[['返回主页',home,true],['重新连接',roomMenu]]);
 $('#problem').textContent=msg||'连接失败，请重试。'
}
function help(){
 showSheet('第三人称对战',sports.map((s,i)=>'<div class="help-line" style="'+theme(s,i)+'"><b>'+s.name+' · 先得 '+s.win+' 分获胜</b><p>'+s.help+'</p></div>').join('')+controlsPanel(),[['知道了']])
}
function home(){
 if(padDialog.open)padDialog.close();
 if(keyDialog.open)keyDialog.close();
 if(room.active)room.leave();
 matchEl.classList.remove('online','teamBlue','localTeams','soloTeam');
 screen='lobby';session=null;arena?.dispose();$('#panes').replaceChildren();panes=[];
 $('#lobby').hidden=false;matchEl.hidden=true;total();banner('');clearInputs()
}
function pause(exit=false,disconnected=false){
 if(screen!=='playing')return;
 screen='paused';clearInputs();
 const title=disconnected?'手柄已断开':session.online?'联机暂停':'比赛暂停';
 if(session.online){
  room.paused=true;room.publish();
  showSheet(exit?'退出联机？':title,exit?'<p>退出会结束两台电脑的本局比赛。</p>':
   '<div class="help-line"><p>'+sports[mode].help+'</p></div>'+controlsPanel(),
   [['退出房间',home,true],['继续比赛',resume]]);
  return
 }
 showSheet(exit?'退出本局？':title,exit?'<p>退出后，本局成绩不会保留。</p>':
 '<div class="help-line"><p>'+sports[mode].help+'</p></div>'+controlsPanel(),
 exit?[['返回主页',home,true],['继续比赛',resume]]:[['返回主页',home,true],['重新开始',restart,true],['继续比赛',resume]])
}
function resume(){
 if(session?.online){room.paused=false;room.publish()}
 screen='playing';last=performance.now();document.activeElement?.blur()
}
sheet.oncancel=e=>{
 if(screen==='result'){e.preventDefault();return}
 if(screen==='rooms'){home();return}
 if(screen==='paused')resume()
};
function event(type,p){
 if(session?.online&&room.team===0)room.record(type,p);
 switch(type){
  case 'pass':case 'throw':case 'dash':case 'dive':sound('swish');break;
  case 'save':sound('hit');banner((p.i%2?'蓝队':'红队')+' · 扑救成功！',p.i%2===1);break;
  case 'bounce':note(138,48,.13,.08);break;
  case 'steal':case 'block':sound('hit');banner(type==='steal'?'抢断！':'封盖！',p.i%2===1);break;
  case 'point':sound(p.i&&!session.duo?'miss':'goal');banner((p.i?(session.duo?'蓝队':'电脑'):'红队')+' · '+p.label,p.i===1);break;
  case 'end':if(!session.online)finish(p);break;
  default:sound(type)
 }
}
function finish(winner){
 if(padDialog.open)padDialog.close();
 if(keyDialog.open)keyDialog.close();
 screen='result';clearInputs();
 if(session.online){
  if(sheet.open)sheet.close();
  const won=room.team===winner;
  if(won){roomWins[mode]++;save('teamWins',roomWins)}
  sound(won?'win':'miss');
  const actions=[['退出房间',home,true]];
  if(room.team===0)actions.push(['再来一局',()=>room.command('restart')]);
  showSheet(winner?'蓝队获胜！':'红队获胜！','<p>联机 2v2 · '+sports[mode].name+'</p><div class="result-score">'+
    session.score.join(' ： ')+'</div><p>本机本项目联机胜场 '+roomWins[mode]+'</p>'+(room.team?'<p>等待红队再开一局</p>':''),actions);
  return
 }
 const {duo,local2v2}=session,table=local2v2?localWins:wins;
 if(duo||winner===0)table[mode][duo?winner+1:0]++;
 save(local2v2?'localTeamWins':'wins3d',table);sound(!duo&&winner?'miss':'win');
 const title=duo?(winner?'蓝队获胜！':'红队获胜！'):winner?'惜败，再来！':'你赢了！';
 const kind=local2v2?'本地 2v2 · '+(duo?'双人对战':'单人双控'):duo?'双人分屏':'单人对电脑';
 showSheet(title,'<p>'+sports[mode].name+' · '+kind+'</p><div class="result-score"><span style="color:#ef3434">'+session.score[0]+'</span> ： <span style="color:#1767ee">'+session.score[1]+'</span></div>',
 [['选择项目',()=>{home();if(local2v2)localMenu()},true],['再来一局',restart]])
}
function restart(){start(mode,null,session.local2v2)}
function start(i,team=null,local2v2=false){
 if(padDialog.open)padDialog.close();
 if(keyDialog.open)keyDialog.close();
 if(sheet.open)sheet.close();
 mode=i;clearInputs();screen='playing';banner('');
 $('#lobby').hidden=true;matchEl.hidden=false;matchEl.dataset.mode=mode;
 const s=sports[i];
 session=new Match(mode,local2v2?teamDuo:duo,event,team,local2v2);
 matchEl.classList.toggle('localTeams',local2v2);
 matchEl.classList.toggle('soloTeam',session.soloTeam);
 matchEl.classList.toggle('online',session.online);matchEl.classList.toggle('teamBlue',team===1);
 $('#scoreboard').innerHTML='<div class="red">'+(session.teams?'红队':'1P')+' <b>0</b></div><small>'+s.name+' · 抢 <strong>'+s.win+'</strong></small><div class="blue"><b>0</b> '+(session.teams?'蓝队':duo?'2P':'电脑')+'</div>';
 matchEl.classList.toggle('touch',navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches||innerWidth<640);
 $('#panes').replaceChildren();panes=session.seats.map((_,j)=>makePane(j));
 padHints.fill(document.body.classList.contains('padNav'));
 refreshPads();
 if(!arena){
   try{arena=new Arena($('#arena'))}
   catch(e){console.error(e);home();showSheet('3D 画面未能启动','<p>请在支持 WebGL 的浏览器中打开，并启用硬件加速。</p>',[['返回']]);return}
 }
 arena.build(session);last=performance.now();carry=0;
 document.activeElement?.blur();drawHUD();arena.render(session,0)
 return session
}
function dispatch(seat,key,down){
 const index=session.seats[seat];
 if(session.local2v2&&key===2){if(down)session.teamAction(index);return}
 if(session.online)room.button(index,key,down);
 else perform(session,index,key,down)
}
// Only the key, trigger or finger that began a shot may release it.
function hit(i,source,down,cancel=false){
 if(down?hitSource[i]!==null:hitSource[i]!==source)return;
 hitSource[i]=down?source:null;
 dispatch(i,cancel?3:0,down||cancel)
}
function releasePad(i){
 padInputs[i]=null;
 if(hitSource[i]==='pad')hit(i,'pad',false,true)
}
function makePane(i){
 const pane=document.createElement('div');pane.className='pane';
 const label=session.soloTeam?jerseys[session.seats[i]]+'号':(i+1)+'P';
 pane.innerHTML='<canvas class="radar" width="160" height="224"></canvas><div class="info"></div><div class="meter" hidden><span></span><b></b></div>'+
 '<div class="pilot"><b>'+label+'</b><span></span></div><div class="pad"><span></span></div><div class="keys"><button></button><button></button></div>';
 $('#panes').append(pane);
 if(session.teams){
  const tag=document.createElement('div');tag.className='seatTag';
  pane.append(tag);
  if(mode!==2)pane.querySelector('.keys').insertAdjacentHTML('beforeend','<button class="pass">传球</button>')
 }
 const pad=pane.querySelector('.pad'),stick=pad.firstElementChild;
 function slide(e){
  if(touch[i]?.id!==e.pointerId||screen!=='playing')return;
  const r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width*.5,dz=e.clientY-r.top-r.height*.5;
  const k=Math.max(.32*r.width,Math.hypot(dx,dz));
  touch[i].x=dx/k;touch[i].z=dz/k;
  stick.style.transform='translate('+dx/k*r.width*.31+'px,'+dz/k*r.width*.31+'px)';
 }
 pad.onpointerdown=e=>{
  if(screen!=='playing')return;
  pad.setPointerCapture(e.pointerId);touch[i]={id:e.pointerId,x:0,z:0};slide(e)
 };
 pad.onpointermove=slide;
 pad.onlostpointercapture=e=>{if(touch[i]?.id===e.pointerId){touch[i]=null;stick.style.transform=''}};
 const btns=pane.querySelectorAll('.keys button');
 btns.forEach((btn,k)=>{
  btn.onpointerdown=e=>{
   if(screen!=='playing')return;
   e.preventDefault();btn.setPointerCapture(e.pointerId);readMovement();
   if(k===1)hit(i,e.pointerId,true);
   else dispatch(i,k===0?1:2,true)
  };
  btn.onpointerup=e=>{if(screen==='playing'&&k===1){readMovement();hit(i,e.pointerId,false)}};
  btn.onpointercancel=e=>{if(session&&k===1)hit(i,e.pointerId,false,true)}
 });
 return {pane,btns,pad,tag:pane.querySelector('.seatTag'),info:pane.querySelector('.info'),pilot:pane.querySelector('.pilot span'),meter:pane.querySelector('.meter'),ctx:pane.querySelector('canvas').getContext('2d')}
}
function clearInputs(localOnly=false){
 for(const keys of held)keys.clear();
 hitSource.fill(null);touch.fill(null);
 padInputs.fill(null);
 for(const pane of panes)pane.pad.firstElementChild.style.transform='';
 if(session)for(const p of session.p){
  if(localOnly&&!session.seats.includes(p.i))continue;
  p.hold=false;p.wind=0;session.inputs[p.i].x=session.inputs[p.i].z=0
 }
}
function readMovement(){
 for(let i=0;i<session.seats.length;i++){
  const slot=session.seats[i],a=session.inputs[slot],s=session.p[slot].s;
  const pressed=k=>held[i].has(keyboard.players[i][k])||
   (session.seats.length===1&&held[i].has(keyboard.players[1][k]));
  const up=pressed(0),down=pressed(1),left=pressed(2),right=pressed(3);
  // A connected (or drifting) controller must not mask either player's keys.
  const analog=touch[i]||((up||down||left||right)?null:padInputs[i]?.stick);
  a.x=s*(analog?.x??(right-left));
  a.z=s*(analog?.z??(down-up));
  if((a.x||a.z)&&(!session.online||(!room.team&&!room.stopped)))session.start()
 }
}
function key(e,down){
 if(sheet.open||keyDialog.open||padDialog.open)return;
 if(screen==='lobby'){
  if(down&&['1','2','3'].includes(e.key))start(+e.key-1);
  return
 }
 if(screen!=='playing')return;
 if(down&&(e.metaKey||e.ctrlKey||e.altKey))return;
 const physical=physicalKey(e);
 let code=physical;
 if(code==='Escape'||code===keyboard.pause){e.preventDefault();if(down&&!e.repeat)pause();return}
 const controls=keyboard.players;
 // Keep the original alternate keys unless they were explicitly bound.
 if(!controls.some(row=>row.includes(code))){
  if(code==='NumpadEnter'&&controls[1][4]==='Enter')code='Enter';
  if(code==='Slash'&&controls[1][5]==='ShiftRight')code='ShiftRight'
 }
 const source=controls[1].includes(code)?1:0,k=controls[source].indexOf(code);
 const i=session.seats.length===1?0:source;
 if(k<0||i>=session.seats.length||(k===6&&!panes[i].btns[2]))return;
 e.preventDefault();if(e.repeat)return;
 if(down){
  if(held[i].has(physical))return;
  held[i].add(physical);padHints[i]=false
 }else if(!held[i].delete(physical))return;
 readMovement();
 if(k===4)hit(i,physical,down);
 else if(k>4&&down)dispatch(i,k-4,true)
}
function padLayout(){
 return session?.soloTeam?'team':session?.seats.length===1?'solo':'pair'
}
function openPads(){
 sound('tick');refreshPads(false);padDialog.showModal();padDialog.scrollTop=0
}
function refreshPads(updateHints=true){
 const n=pads.count,layout=padLayout(),seat=pads.slots[0]?'1P':'2P';
 const label=!pads.active?'手柄':n===2?'双手柄':seat+' 手柄';
 $('#gamepad').classList.toggle('connected',pads.active);
 $('#gamepad span').textContent=label;
 $('#gamepad').title=pads.active?label+'已连接':'手柄操作';
 const status=$('#padStatus');
 status.classList.toggle('ready',pads.active);
 status.textContent=!pads.available?'当前浏览器未开放手柄输入，请使用键盘或触屏。':
  !n?'连接手柄后，在游戏页面按一下手柄上的任意键。':
  pads.keyboardOnly?'手柄输入已关闭，两名玩家都可以使用键盘。':
  layout==='solo'?'手柄已连接 · 当前控制 1P':
  layout==='team'?(n===1?'一只手柄 · 同时控制 7 号和 11 号':'两只手柄 · 分别控制 7 号和 11 号'):
  n===2?'双人模式 · 每人一只手柄，双方键盘仍可用':
  '双人模式 · 手柄控制 '+seat+'，双方键盘仍可用';
 $('#togglePads').hidden=!n;
 $('#togglePads').textContent=pads.keyboardOnly?'启用手柄':'只用键盘';
 $('#switchPad').hidden=!pads.active||n!==1||layout!=='pair';
 $('#switchPad').textContent='切换到 '+(seat==='1P'?'2P':'1P');
 if(updateHints)for(let i=0;i<2;i++){
  if(!pads.control(i,layout)||held[i].size||touch[i])padHints[i]=false
 }
 if($('#keySummary'))$('#keySummary').innerHTML=instructions();
 if($('#teamHint'))$('#teamHint').innerHTML=teamHelp(teamDuo,teamSport);
 if($('#roomControls'))$('#roomControls').innerHTML=keyLines(room.sport,true)
}
function switchPad(){
 if(!pads.active||pads.count!==1||padLayout()!=='pair')return;
 if(screen==='playing'){
  releasePad(0);releasePad(1);
  banner(pads.owns(1)?'手柄控制 1P':'手柄控制 2P')
 }
 pads.swap();
 padHints[pads.owns(1)?1:0]=true;
 refreshPads();sound('tick')
}
let navRoot,navStart,padBlur=false;
function padMenu(now){
 const root=padDialog.open?padDialog:keyDialog.open?keyDialog:sheet.open?sheet:$('#lobby');
 const first=root===sheet?sheet.querySelector('#lineupChoice [aria-pressed=true],#sportsChoice [aria-pressed=true],#startRoom,.actions button:not(.minor)')||sheet.querySelector('button'):
  root===keyDialog?$('#cancelKeys'):root===padDialog?$('#closePad'):$('.poster');
 const dir=pads.menuDirection(now);
 const accept=pads.pressed(0),back=pads.pressed(1),startKey=pads.pressed(9);
 if(dir||accept||back||startKey||pads.changed)document.body.classList.add('padNav');
 if(!document.body.classList.contains('padNav'))return;
 if(!first)return;
 if(root!==navRoot||!navStart?.isConnected||!root.contains(document.activeElement)||document.activeElement.hidden){
  navRoot=root;navStart=first;
  first.focus()
 }
 if(back||startKey&&screen==='paused'&&root===sheet){
  if(root!==$('#lobby')&&root.dispatchEvent(new Event('cancel',{cancelable:true})))root.close();
 }else if(dir)moveFocus(root,dir);
 else if(accept||startKey&&root===$('#lobby'))document.activeElement?.click()
}
function pollPads(now){
 if(padBlur||document.hidden)return;
 pads.poll();
 if(pads.changed){
  padInputs.fill(null);
  if(!pads.keyboardOnly&&pads.lost&&screen==='playing')pause(false,true);
  if(screen==='playing'&&session.soloTeam&&pads.count===2)releasePad(1);
  refreshPads();
  if(!pads.active)document.body.classList.remove('padNav')
 }
 if(!pads.active&&!padDialog.open)return;
 if(!pads.count)return;
 if(pads.pressed(3)&&!keyDialog.open)switchPad();
 if(screen!=='playing'){padMenu(now);return}
 navRoot=null;
 if(pads.pressed(9)){document.body.classList.add('padNav');pause();return}
 for(let i=0;i<session.seats.length;i++){
  const pad=padInputs[i]=pads.control(i,padLayout());
  if(pad&&!held[i].size&&!touch[i]&&(pad.stick.x||pad.stick.z||pad.hit||pad.pass||pad.special))padHints[i]=true
 }
}
function padActions(){
 for(let i=0;i<session.seats.length;i++){
  const pad=padInputs[i];
  if(!pad)continue;
  if(pad.hit)hit(i,'pad',true);
  if(pad.release)hit(i,'pad',false);
  if(pad.special)dispatch(i,1,true);
  if(pad.pass&&panes[i].btns[2])dispatch(i,2,true)
 }
}
function radar(c,m,i){
 c.clearRect(0,0,160,224);
 c.lineWidth=3;c.strokeStyle='#ffffffae';c.strokeRect(17,17,126,190);
 c.beginPath();c.moveTo(17,112);c.lineTo(143,112);c.stroke();
 if(m.m!==2){c.beginPath();c.arc(80,112,20,0,Math.PI*2);c.stroke()}
 if(m.m===1){
  const w=m.cfg.boxHalfWidth/m.w*63,h=m.cfg.boxDepth/m.l*95;
  if(m.inOwnBox(m.p[i])){c.fillStyle='#ffda234d';c.fillRect(80-w,207-h,2*w,h)}
  c.strokeRect(80-w,207-h,2*w,h);c.strokeRect(80-w,17,2*w,h)
 }
 const dot=(o,r,color)=>{
  const s=m.p[i].s;
  c.fillStyle=color;c.beginPath();c.arc(80+o.x/m.w*63*s,112+o.z/m.l*95*s,r,0,Math.PI*2);c.fill();c.stroke()
 };
 for(const p of m.p)dot(p,p.i===i?12:9,p.team?'#219dff':'#ff4342');
 if(m.m===2&&m.flight)dot(m.flight.end,8,'#ffed0960');
 dot(m.ball,6,'#ffcf0b')
}
function drawHUD(){
 const m=session;
 const set=(e,value)=>{if(e.textContent!==String(value))e.textContent=value};
 set($('#scoreboard .red b'),m.score[0]);set($('#scoreboard .blue b'),m.score[1]);
 panes.forEach(({ctx,info,pilot,btns,meter,tag},i)=>{
  const slot=m.seats[i],p=m.p[slot],has=m.owner===slot,serve=mode===2,partner=m.teams&&m.owner===(slot^2);
  if(tag)set(tag,m.soloTeam?'红队 · '+jerseys[slot]+'号':(p.team?'蓝队':'红队')+' '+(i+1)+'P · '+jerseys[slot]+'号');
  const action=serve?(has?'发球':'挥拍'):has?(mode===0?'投篮':'射门'):mode===0&&m.flight&&!m.flight.pass?'封盖':'抢断';
  const assist=m.local2v2&&partner&&!serve;
  const saving=m.inOwnBox(p)||!!p.dive;
  const special=serve?'跳杀':saving?'扑救':'冲刺';
  set(btns[0],special);set(btns[1],action);
  btns[0].classList.toggle('waiting',(saving?p.saveCD:p.cd)>0);
  btns[1].classList.toggle('waiting',assist);
  const canCall=assist&&m.computer(slot^2);
  const support=canCall?'要球':'传球';
  const keys=(padHints[i]&&padInputs[i]?.labels)||keyboard.labels[i];
  panes[i].pane.classList.toggle('withPad',!!(padHints[i]&&padInputs[i]));
  const hint=(key,label)=>'<span><i>'+key+'</i> '+label+'</span>';
  const text=hint(keys.move,'移动')+(assist?'':hint(keys.hit,action))+hint(keys.special,special)+
   (btns[2]&&(m.online||canCall||has)?hint(keys.pass,support):'');
  if(btns[2]){set(btns[2],support);btns[2].classList.toggle('waiting',support==='传球'&&!has)}
  if(pilot.dataset.hint!==text){pilot.dataset.hint=text;pilot.innerHTML=text}
  meter.hidden=!p.hold;
  if(p.hold){
   const zone=mode===0?m.zone(p):.17;
   meter.children[0].style.left=(mode===0?.7-zone:.66)*100+'%';
   meter.children[0].style.width=2*zone*100+'%';meter.children[1].style.left=m.power(p)*100+'%'
  }
  let tip='';
  if(serve){
   if(has)tip='发球 · 左右选方向';
   else if(m.flight?.target===p.team)tip='跑向黄圈，挥拍回击';
   else if(partner)tip='队友发球 · 准备接应';
   else if(m.rally)tip='回合 '+m.rally;
   else tip='等待发球'
  }else if(p.dive)tip=p.dive.caught?'扑救成功':'扑救中';
  else if(has){
   tip=mode===0?(m.range(p)<4.6?'近距离 · 轻按投篮':'按住投篮，黄区松手'):'按住射门 · 左右瞄准';
  }else if(partner)tip=canCall?'队友控球 · 可要球':'队友控球 · 跑位接应';
  else if(saving)tip=p.saveCD>0?'扑救冷却中':'左右选方向 · 扑救';
  else if(m.owner!==-1)tip='靠近对方抢断';
  else if(m.flight)tip='';
  else tip='跑向球，重新控球';
  if(m.phase==='point'||m.phase==='end'||(serve&&m.ball.y>2.45))tip='';
  set(info,tip);radar(ctx,m,slot);
 })
}
function frame(now){
 requestAnimationFrame(frame);
 pollPads(now);
 if(!session||screen!=='playing')return;
 const dt=clamp((now-last)/1000,0,.1);last=now;
 readMovement();
 padActions();
 if(session.online)room.frame(now);
 if(!session)return;
 if(!session.online||(!room.stopped&&room.team===0)){
  carry+=dt;
  while(carry>=1/90){session.tick(1/90);carry-=1/90}
 }
 drawHUD();arena.render(session,dt)
}
document.addEventListener('keydown',e=>{document.body.classList.remove('padNav');unlock();key(e,true)});
document.addEventListener('keyup',e=>key(e,false));
document.addEventListener('pointerdown',e=>{
 document.body.classList.remove('padNav');
 unlock();if(e.pointerType==='touch'){
  matchEl.classList.add('touch');
  for(let i=0;i<panes.length;i++)if(panes[i].pane.contains(e.target))padHints[i]=false
 }
},true);
window.addEventListener('resize',()=>{arena?.size();if(session&&arena)arena.render(session,0)});
function unfocus(){
 padBlur=true;
 if(!session?.online){pause();return}
 for(let i=0;i<2;i++)dispatch(i,3,true);
 clearInputs(true);room.publish()
}
window.addEventListener('blur',unfocus);
window.addEventListener('focus',()=>{padBlur=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden)unfocus();else padBlur=false});
$('#online').onclick=roomMenu;
$('#keyboard').onclick=keyboard.open;
$('#gamepad').onclick=openPads;
$('#closePad').onclick=()=>{sound('tick');padDialog.close()};
$('#switchPad').onclick=switchPad;
$('#togglePads').onclick=()=>{
 pads.keyboardOnly=!pads.keyboardOnly;
 sound('tick');refreshPads()
};
$('#local2v2').onclick=localMenu;
$('#solo').onclick=()=>{setMode(false);sound('tick')};
$('#duo').onclick=()=>{setMode(true);sound('tick')};
for(const [id,count] of [['solo',1],['duo',2]]){
 let icon='<svg aria-hidden="true" viewBox="0 0 32 24">';
 for(let i=0;i<count;i++){
  const x=count===1?16:9+i*14;
  icon+='<circle cx="'+x+'" cy="6" r="5"/><path d="M'+(x-8)+' 22q0-10 8-10t8 10Z"/>'
 }
 $('#'+id).insertAdjacentHTML('afterbegin',icon+'</svg>')
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
$('#posters').innerHTML=sports.map((s,i)=>'<button class="poster" style="'+theme(s,i)+'" aria-label="'+s.name+'"><span class="poster-inner"><span class="art"></span><span class="caption"><b>'+s.name+'</b><small>'+s.english+'</small></span><i class="go">'+icon('arrow')+'</i></span></button>').join('');
document.querySelectorAll('.poster').forEach((el,i)=>el.onclick=()=>{sound('tick');start(i)});
$('#exit').onclick=()=>pause(true);$('#pause').onclick=()=>pause();
$('#help').onclick=()=>{sound('tick');help()};$('#records').onclick=()=>{sound('tick');records()};
for(let i=0;i<30;i++){
  const bit=document.createElement('span');
  bit.style.cssText='top:'+((i*73)%94+2)+'%;left:'+((i*37)%99)+'%;--rot:'+i*19+'deg;animation-delay:-'+(i*.29)+'s;background:'+['#ffd700','#fff','#f16aff','#00f3ff','#ff5c3e'][i%5];
  $('#sprinkles').append(bit);
}

soundIcons();total();requestAnimationFrame(frame);
window.__OHMYGAME_PLAYTEST__=()=>{
 const m=session,round=x=>Math.round(x*100)/100;
 return {screen,dialog:padDialog.open?$('#padTitle').textContent:keyDialog.open?$('#keyTitle').textContent:sheet.open?$('#sheet-title').textContent:null,duo:m?.duo??duo,online:!!m?.online,wins,
  controllers:pads.slots.map(p=>p?.index??null),
  connectionError:room.lastError,detail:room.lastDetail,
  room:room.active?{roomId:room.client.snapshot?.roomId,code:room.code,team:room.team,status:room.status,synced:room.synced,paused:room.paused,away:room.away,ack:room.ack}:null,...(m&&{
  seats:m.seats,local2v2:m.local2v2,soloTeam:m.soloTeam,bots:m.p.filter(p=>m.computer(p.i)).map(p=>p.i),
  sport:m.cfg.name,stage:m.phase,score:m.score,owner:m.owner,elapsed:round(m.elapsed),rally:m.rally,
  players:m.p.map(p=>({x:round(p.x),z:round(p.z),y:round(p.y),hold:p.hold,charge:round(m.power(p)),
   inOwnBox:m.inOwnBox(p),dive:p.dive?.dir??null,burst:p.burst>0})),
  ball:[m.ball.x,m.ball.y,m.ball.z].map(round),target:m.flight?.end,cameras:panes.length
 })}
};
const room=new TeamRoom({
 begin:start,wait:waiting,effect:event,finish,error:roomError,
 departed(){
  if(screen!=='result')return;
  sheet.querySelector('.actions button:nth-child(2)')?.remove();
  const line=room.team?sheet.querySelector('p:last-of-type'):document.createElement('p');
  line.textContent='对方已退出房间';
  if(!line.isConnected)sheet.querySelector('.actions').before(line)
 },
 status(msg){
  const sync=$('#sync');sync.hidden=!msg;
  if(sync.textContent!==msg)sync.textContent=msg
 }
});
