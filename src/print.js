// The cage is built in its local frame with the continuous band at the bottom.
// Each ball has two independent cantilevers with lead-ins and inward stops.
const {sin,cos,sqrt,asin,PI,min,max,hypot,ceil}=Math
const tau=2*PI
export const hasBalls=t=>[0,1,4].includes(t)
export const radial=t=>t===0||t===1
export const extra={source:0,snap:0,hook:.26,arm:1.04}
export function fitPreset(p,source=p.source){
 const ready=source===1
 const q={...p,source,gap:ready?.72:1.04,pocket:ready?.25:.35}
 if(radial(p.type)){
  Object.assign(q,{snap:1,cage:1,arm:1.04,hook:ready?.26:.3,web:min(2.8,p.ball*.4),wall:1.4})
  q.n=min(q.n,capacity(q))
 }
 return q
}
export function capacity(v){
 const R=v.P?v.P/2:(v.d+v.D)/4,r=v.ball/2
 const t=2*asin(min(1,(v.ball+.45)/(2*R)))
 const near=R-v.web/2
 const fingers=asin(min(1,(r+v.pocket)/R))+v.arm/R+asin(min(1,(v.hook+.45)/max(.01,near)))
 return min(100,Math.floor(PI/t)+1,Math.floor(PI/fingers))
}
export function assembly(v,R){
 const r=v.ball/2,h=v.depth,off=v.gap/4,s=r+off-h
 const pitch=2*asin(min(1,(v.ball+.45)/(2*R)))
 const entry=R-h+off-.25,entryAngle=v.n%2?0:pitch/2
 const eccentric=2*s-.45
 const opening=hypot(entry*cos(entryAngle)+eccentric,entry*sin(entryAngle))-(R-s)-r
 const span=pitch*(v.n-1),capture=h-off
 const nearest=max(entry,R*cos(pitch))
 const neighbor=hypot(nearest-R*cos(pitch),R*sin(pitch))-v.ball
 const ok=span<=PI&&neighbor>=.12&&opening>=.2&&capture>.25&&entry>r&&eccentric>0&&off>=.08
 return {pitch,entry,neighbor,entryAngle,eccentric,opening,span,capture,ok,limit:capacity(v)}
}
export function catches(v,R,c){
 const r=v.ball/2,clear=r+v.pocket,lock=r-v.hook
 const theta=asin(clear/R),end=theta+v.arm/R,move=v.pocket+v.hook
 const slot=2*c.a*sin(PI/v.n-end)
 const lipZ=sqrt(clear*clear-lock*lock)+.38
 const ramp=move/.68,flat=.4,tip=lipZ+flat+ramp
 const start=lipZ-ramp
 // Minimum distance from ball centre to the straight inner ramp, in
 // the plane perpendicular to the radial edge of the finger.
 const t=max(0,min(1,(clear*move-start*ramp)/(move*move+ramp*ramp)))
 const clearance=hypot(clear-t*move,start+t*ramp)-r
 if(v.ball<4||v.arm<.8||v.hook<.1||v.hook>r*.16||v.pocket<.12||v.wall<.8||v.web<1.2)
  throw Error('Для защіпок потрібні кульки від 4 мм, лапка та основа від 0,8 мм, ширина від 1,2 мм. Перевірте зазор і виступ.')
 if(slot<2*v.hook+.65)throw Error('Лапкам бракує місця для згинання. Зменште кількість кульок або товщину лапок.')
 if(start<0||clearance<v.pocket-.02)throw Error('Зменште виступ зачепа або зазор кишені. Защіпка надто висока для цієї кульки.')
 if(c.b+move*move/(2*c.a)+.22>R+r+v.gap/4-v.depth||c.a*cos(theta-end)<R-r-v.gap/4+v.depth+.22)
  throw Error('Для лапок замало радіального зазору. Зменште ширину сепаратора або глибину жолоба.')
 return {theta,end,slot,move,tip,lipZ,opening:2*lock,clearance,levels:[[c.base,0],[start,0],[lipZ,move],[lipZ+flat,move],[tip,0]]}
}
export function clipMesh(c,point,quad,q){
 const {a,b,n,low,base,clip}=c,{theta,end,levels}=clip,step=tau/n
 const vertex=(r,t,z,shift=0)=>point(r*cos(t)-shift*sin(t),r*sin(t)+shift*cos(t),z)

 const edge=(t,z,d=0)=>[vertex(a,t,z,d),vertex(b,t,z,d)]
 for(let k=0;k<(c.sample?1:n);k++){
  const at=k*step,spans=[[at-theta,at+theta,0],[at+theta,at+end,-1],[at+end,at+step-end,0],[at+step-end,at+step-theta,1]]
  if(c.sample){
   spans.splice(0,spans.length,[-step/2,-end,0],[-end,-theta,1],[-theta,theta,0],[theta,end,-1],[end,step/2,0])
   const lo=edge(-step/2,low),hi=edge(-step/2,base),endLo=edge(step/2,low),endHi=edge(step/2,base)
   quad(lo[0],lo[1],hi[1],hi[0])
   quad(endLo[1],endLo[0],endHi[0],endHi[1])
  }
  for(const [l,r,dir] of spans){
   const N=dir?1:max(1,ceil((r-l)*max(112*q,72)/tau))
   for(let j=0;j<N;j++){
    const u=l+(r-l)*j/N,v=l+(r-l)*(j+1)/N
    const A=edge(u,low),B=edge(v,low),C=edge(u,base),D=edge(v,base)
    quad(A[0],B[0],B[1],A[1]);quad(A[1],B[1],D[1],C[1]);quad(B[0],A[0],C[0],D[0])
    if(!dir)quad(C[1],D[1],D[0],C[0])
   }
   if(!dir)continue
   // Translate the whole flat-sided finger, never scale or twist its walls.
   const normal=dir<0?l:r
   const loop=([z,d])=>[[a,l],[b,l],[b,r],[a,r]].map(([rad,t])=>point(rad*cos(t)-dir*d*sin(normal),rad*sin(t)+dir*d*cos(normal),z))
   let before=loop(levels[0])
   for(let i=1;i<levels.length;i++){
    const after=loop(levels[i])
    for(let j=0;j<4;j++)quad(before[j],before[(j+1)%4],after[(j+1)%4],after[j])
    before=after
   }
   quad(...before)
  }
 }
}
// A single connected, breakaway cup. Only the small pole is attached.
// The rest of the ball remains nominal and has an air gap above the cup.
export function supported(g){
 const r=g.p[1][0],neck=min(.84,r*.24),lip=r*.78,air=.32
 const cut=-sqrt(r*r-neck*neck),low=-r-1.6
 const cup=x=>-sqrt((r+air)**2-x*x)
 const profile=[[0,low],[lip+.38,low],[lip+.38,cup(lip)-.38],[lip,cup(lip)]]
 for(let i=1;i<=16;i++){
  const x=lip-(lip-neck)*i/16
  profile.push([x,cup(x)])
 }
 profile.push([neck,cut,[0,0]],[r,0,[0,0]],[0,r])
 return {...g,name:g.name+' · опора',p:profile,stand:true}
}
export function printBed(m,v,target='print'){
 if(target==='balls'&&(v.source||v.ball<5))throw Error('Для друкованих кульок з опорою виберіть діаметр від 5 мм.')
 if(['print','trial'].includes(target)&&hasBalls(v.type)&&!v.source&&v.ball<5)throw Error('Для кульок менше 5 мм виберіть готові або експортуйте окремі деталі.')
 if(target==='trial'){
  const c=m.parts.find(g=>g.crown?.clip)
  if(!c)throw Error('Увімкніть защіпки.')
  const entry={...c,flip:false,crown:{...c.crown,sample:true},name:'Пробна защіпка',x:90-m.R,y:90,z:-c.crown.low}
  const parts=[entry]
  if(!v.source)parts.push({...supported(m.parts.find(g=>g.group==='element')),x:90+v.ball+5,y:90,z:v.ball/2+1.6})
  return {parts,w:v.ball*2+12,height:2*c.crown.b*sin(PI/v.n),fits:v.ball*2+12<170&&2*c.crown.b*sin(PI/v.n)<170}
 }
 const list=m.parts.filter(g=>target==='balls'?g.group==='element':g.group!=='element'||!hasBalls(v.type)||(!v.source&&target!=='hardware'))
 const parts=list.map(g=>{
  if(g.group==='element'&&hasBalls(v.type))return supported(g)
  // Turn the upper thrust washer and the second crown onto their flat bases.
  if(g.flip)return {...g,flip:false}
  if(m.thrust&&g.id==='outer')return {...g,p:m.parts[0].p}
  return g
 }).sort((a,b)=>radius(b)-radius(a))
 const pad=4
 let x=pad,y=pad,h=0,w=0
 function radius(g){return max(...g.p.map(p=>p[0]))}
 const pack=parts.map(g=>{
  const r=radius(g)
  if(x>pad&&x+2*r+pad>180){y+=h+pad;x=pad;h=0}
  const item={...g,x:x+r,y:y+r,z:-min(...g.p.map(p=>p[1]))}
  x+=2*r+pad;h=max(h,2*r);w=max(w,x);return item
 })
 const height=y+h+pad
 for(const g of pack){g.x+=(180-w)/2;g.y+=(180-height)/2}
 return {parts:pack,w,height,fits:w<=180&&height<=180&&v.B<=180}
}
