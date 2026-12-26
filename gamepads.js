// Standard browser button positions: south, east, west, north and Start.
const primary={move:'左摇杆',hit:'A',special:'B',pass:'X'};
const secondary={move:'右摇杆',hit:'LT',special:'RT',pass:'RB'};
const button=(mask,i)=>!!(mask&(1<<i));

function stick(pad,offset){
 if(!offset){
  const x=+button(pad.held,15)-button(pad.held,14),z=+button(pad.held,13)-button(pad.held,12);
  if(x||z)return {x,z}
 }
 const x=pad.axes[offset]||0,z=pad.axes[offset+1]||0;
 const length=Math.hypot(x,z);
 if(length<=.2)return {x:0,z:0};
 const scale=Math.min(1,(length-.2)/.8)/length;
 return {x:x*scale,z:z*scale}
}
function sample(device,prev){
 let held=0;
 for(let i=0;i<16;i++){
  const b=device.buttons[i];
  if(b?.pressed||b?.value>.5)held|=1<<i
 }
 // A button may still be held when the browser first exposes a controller.
 const pad={index:device.index,axes:device.axes,held,down:prev?held&~prev.held:0,up:prev?prev.held&~held:0};
 pad.left=stick(pad,0);
 pad.right=stick(pad,2);
 return pad
}

export class Gamepads{
 constructor(){
  this.slots=[null,null];
  this.available=typeof navigator.getGamepads==='function';
  this.count=0;
  this.keyboardOnly=false;
  this.repeatAt=0
 }
 get active(){return !this.keyboardOnly&&this.count>0}
 owns(seat){return this.active&&!!this.slots[seat]}
 poll(){
  this.changed=this.lost=false;
  if(!this.available)return;
  let devices;
  try{devices=Array.from(navigator.getGamepads()||[]).filter(d=>d&&d.connected!==false)}
  catch{this.available=false;devices=[]}
  // Keep the survivor in its seat even when the lower browser index disappears.
  this.slots=this.slots.map(old=>{
   if(!old)return null;
   const device=devices.find(d=>d.index===old.index);
   if(device)return sample(device,old);
   this.lost=this.changed=true;
   return null
  });
  for(const device of devices){
   // A lone controller leaves the WASD player on the keyboard.
   const free=!this.count&&devices.length===1?1:this.slots.indexOf(null);
   if(free===-1)break;
   if(this.slots.some(p=>p?.index===device.index))continue;
   this.slots[free]=sample(device);
   this.changed=true
  }
  this.count=this.slots.filter(Boolean).length
 }
 swap(){
  if(this.count===1)this.slots.reverse()
 }
 pressed(index){return this.slots.some(p=>p&&button(p.down,index))}
 // "pair" covers opposing players as well as two local seats in a network room.
 control(seat,layout){
  if(!this.active||layout==='solo'&&seat)return null;
  const one=this.slots[0]||this.slots[1];
  const split=layout==='team'&&this.count===1;
  const p=split||layout==='solo'?one:this.slots[seat];
  if(!p)return null;
  const right=split&&seat===1;
  const hit=right?6:0;
  return {stick:right?p.right:p.left,labels:right?secondary:primary,
   hit:button(p.down,hit),release:button(p.up,hit),special:button(p.down,right?7:1),pass:button(p.down,right?5:2)}
 }
 menuDirection(now){
  const pad=this.slots.find(p=>p&&Math.max(Math.abs(p.left.x),Math.abs(p.left.z))>.5);
  if(!pad){this.direction='';return}
  const {x,z}=pad.left;
  const dir=Math.abs(x)>Math.abs(z)?(x>0?'right':'left'):(z>0?'down':'up');
  const again=this.direction===dir;
  if(again&&now<this.repeatAt)return;
  this.direction=dir;
  this.repeatAt=now+(again?155:375);
  return dir
 }
}

// Move between visible controls by position so portrait and split layouts work too.
export function moveFocus(root,dir){
 const start=document.activeElement.getBoundingClientRect();
 const horizontal=dir==='left'||dir==='right';
 const sign=dir==='left'||dir==='up'?-1:1;
 let best=Infinity,target;
 for(const el of root.querySelectorAll('button:enabled,input:enabled')){
  const box=el.getBoundingClientRect();
  if(!box.width||!box.height)continue;
  const x=box.left+box.width/2-start.left-start.width/2;
  const y=box.top+box.height/2-start.top-start.height/2;
  const along=(horizontal?x:y)*sign,across=Math.abs(horizontal?y:x);
  if(along<8||across>along*2.6)continue;
  const cost=along+across*2.1;
  if(cost<best){target=el;best=cost}
 }
 target?.focus()
}
