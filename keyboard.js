// The two rows of bindings follow the input order used by Match. Pause is shared.
const defaults=[
 'KeyW','KeyS','KeyA','KeyD','Space','ShiftLeft','KeyF',
 'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','ShiftRight','Backslash',
 'KeyP'
];
const actionIds=['up','down','left','right','hit','special','pass'];
const actionNames=['前进','后退','向左','向右','投篮 / 射门 / 挥拍','冲刺 / 扑救 / 跳杀','传球 / 要球'];
const names={
 ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
 Enter:'回车',Space:'空格',ShiftLeft:'左 Shift',ShiftRight:'右 Shift',
 Backslash:'「、」',Slash:'/',Period:'.',Comma:',',Semicolon:';',Quote:"'",
 BracketLeft:'[',BracketRight:']',Backquote:'‵',Minus:'-',Equal:'=',
 Backspace:'退格',Delete:'Del',Insert:'Ins',Home:'Home',End:'End',PageUp:'PgUp',PageDown:'PgDn',
 NumpadEnter:'小键盘回车',NumpadDecimal:'数字 .',NumpadDivide:'数字 /',
 NumpadMultiply:'数字 *',NumpadAdd:'数字 +',NumpadSubtract:'数字 -'
};
for(const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')names['Key'+c]=c;
for(const n of '0123456789'){names['Digit'+n]=n;names['Numpad'+n]='数字 '+n}

export function physicalKey(e){
 // The same physical key types a backslash or an ideographic comma.
 return e.key==='、'||e.key==='\\'||e.code==='IntlBackslash'?'Backslash':e.code
}
function valid(codes){
 return Array.isArray(codes)&&codes.length===defaults.length&&new Set(codes).size===codes.length&&
  codes.every(code=>typeof code==='string'&&Object.hasOwn(names,code))
}
function describe(codes){
 const players=[codes.slice(0,7),codes.slice(7,14)];
 const labels=players.map(row=>{
  const [up,down,left,right,hit,special,pass]=row.map(code=>names[code]);
  const group=[up,left,down,right];
  const move=group.join('')==='↑←↓→'?'方向键':group.join(group.every(s=>s.length===1)?'':' ');
  return {move,hit,special,pass}
 });
 return {players,labels,pause:codes[14],pauseLabel:names[codes[14]]}
}

export function setupKeyboard(dialog,saved,onSave,click){
 let current=valid(saved)?saved:defaults,draft,active=-1,conflict=-1;
 const config=describe(current);
 const list=dialog.querySelector('#keyList'),status=dialog.querySelector('#keyStatus');
 const buttons=[],titles=[],swap=dialog.querySelector('#swapKey');
 const hint='点击要修改的按键，再按下新键。';
 function render(message=hint){
  buttons.forEach((b,i)=>{
   b.textContent=active===i?'按新键':names[draft[i]];
   b.setAttribute('aria-label',titles[i]+' '+b.textContent);
   b.setAttribute('aria-pressed',active===i);
   b.classList.toggle('occupied',conflict===i);
   b.classList.toggle('changed',draft[i]!==current[i])
  });
  swap.hidden=conflict<0;
  status.textContent=message
 }
 function stop(message){
  active=conflict=-1;render(message)
 }
 function addKey(parent,i,id,title){
  const b=document.createElement('button');
  b.type='button';b.id='bind-'+id;b.className='binding';
  titles[i]=title;buttons[i]=b;
  b.onclick=()=>{
   click();
   if(active===i){stop();return}
   active=i;conflict=-1;
   render(title+'，按新键或 Esc 取消。')
  };
  parent.append(b)
 }
 for(const [k,id] of actionIds.entries()){
  const title=document.createElement('span');
  title.textContent=actionNames[k];list.append(title);
  for(let i=0;i<2;i++)addKey(list,i*7+k,(i+1)+'-'+id,(i+1)+'P '+actionNames[k])
 }
 addKey(dialog.querySelector('#pauseKeys'),14,'pause','暂停');
 swap.onclick=()=>{
  if(conflict<0)return;
  click();
  const target=buttons[active];
  [draft[active],draft[conflict]]=[draft[conflict],draft[active]];
  stop('已交换两个按键，保存后生效。');target.focus()
 };
 dialog.addEventListener('keydown',e=>{
  if(e.repeat&&(e.code==='Space'||e.code==='Enter')){e.preventDefault();return}
  if(active<0)return;
  if(e.key==='Tab'){
   if(conflict>=0&&!e.shiftKey&&e.target!==swap){e.preventDefault();swap.focus()}
   else stop();
   return
  }
  if(e.target===swap&&(e.code==='Space'||e.code==='Enter'))return;
  e.preventDefault();
  if(e.repeat)return;
  if(e.code==='Escape'){stop();return}
  const code=physicalKey(e);
  conflict=-1;
  if(e.altKey||e.ctrlKey||e.metaKey||!Object.hasOwn(names,code)){
   render('这个键无法使用，请换一个键。');return
  }
  const used=draft.indexOf(code);
  if(used!==-1&&used!==active){
   conflict=used;
   render(names[code]+' 已用于 '+titles[used]);return
  }
  draft[active]=code;
  click();stop()
 });
 dialog.oncancel=e=>{
  if(active>=0){e.preventDefault();stop()}
 };
 dialog.querySelector('#resetKeys').onclick=()=>{
  click();draft=defaults.slice();stop('已恢复默认按键，保存后生效。')
 };
 dialog.querySelector('#cancelKeys').onclick=()=>{click();dialog.close()};
 dialog.querySelector('#saveKeys').onclick=()=>{
  click();
  if(conflict>=0){render('请先交换按键，或按 Esc 取消本次改键。');swap.focus();return}
  current=draft.slice();
  Object.assign(config,describe(current));
  const stored=onSave(current);
  if(!stored){stop('浏览器无法保存，按键仅在本次游戏中生效。');return}
  dialog.close()
 };
 config.open=()=>{
  click();draft=current.slice();stop();dialog.showModal();dialog.scrollTop=0
 };
 return config
}
