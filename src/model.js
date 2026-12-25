import {cartridge} from './lock.js'
import {extra,assembly,fitPreset,radial,catches} from './print.js'
export const TAU=2*Math.PI
const {cos,sin,asin,acos,sqrt,abs,max,min,PI}=Math
export const names=['Кульковий','Дворядний кульковий','Циліндричний','Голчастий','Упорний кульковий','Втулка ковзання','Радіально-упорний']
export const sub=['Радіальний · один ряд','Радіальний · два ряди','Циліндричні ролики','Довгі тонкі ролики','Осьове навантаження','Для монтажу в панелі','Два ряди · схема O']
export const slugs=['ball','double','roller','needle','thrust','sleeve','angular']
export function preset(type=0){
 const p=Object.assign({...extra,type,d:25,D:52,B:15,ball:8,n:10,P:0,gap:.12,depth:1.3,groove:4.24,len:9,rows:10,edge:.4,cage:1,pocket:.2,wall:1.1,web:2.3,reach:1.6,shaft:24.9},
 [{},{B:24,ball:7,n:12,groove:3.74,depth:1.1,rows:11,wall:.95,web:2},{ball:7,len:10,n:13,web:3.5,reach:3},{d:24,D:42,B:26,ball:3,len:16,n:20,web:1.55,reach:6,wall:.8,pocket:.15},{B:17,D:64,ball:7,n:12,depth:1.2,groove:3.75,web:9.3,wall:1.6},{D:32,B:30,cage:0},{B:26,ball:8,n:8,groove:4.7,depth:1.4,rows:12}][type])
 return fitPreset(p)
}
const fail=(v,t)=>{if(v)throw Error(t)}
export const num=n=>Number(n.toFixed(4)).toLocaleString('uk-UA',{maximumFractionDigits:4,useGrouping:false})
export function profilePoints(p,res=36){
 const out=[]
 for(let i=0;i<p.length;i++){
  let [x,y,c]=p[i];out.push([x,y])
  if(!c)continue
  let [a,b]=p[(i+1)%p.length],u=Math.atan2(y-c[1],x-c[0]),v=Math.atan2(b-c[1],a-c[0]),r=Math.hypot(x-c[0],y-c[1])
  let d=Math.atan2(sin(v-u),cos(v-u)),n=max(4,Math.ceil(abs(d)*res/PI))
  if(n%2)n++
  for(let k=1;k<n;k++)out.push([c[0]+r*cos(u+d*k/n),c[1]+r*sin(u+d*k/n)])
 }
 return out
}
export function build(v){
 let {type:t,d,D,B,ball,n,P,gap,depth:h,groove:g,len,rows,edge:e,cage,pocket,web,wall,reach,shaft}=v
 const thrust=t===4,plain=t===5,roller=t===2||t===3,angular=t===6,dbl=t===1||angular,r=ball/2,A=d/2,F=D/2,H=B/2,R=P?P/2:(F+A)/2
 fail(v.seatFit<.12||v.seatFit>.45||v.lidFit<.15||v.lidFit>.55||v.endPlay<.15||v.endPlay>.6||v.air<.12||v.air>.6,'Перевірте зазори у профілі принтера.')
 const locked=!!v.snap&&!radial(t)
 const alpha=angular?v.angle*PI/180:0
 const shift=(g-r)*sin(alpha),bias=(g-r)*(1-cos(alpha))
 let lock
 const parts=[],notes=[],zs=dbl?[-rows/2,rows/2]:[0],off=gap/4,L=roller?len/2:r
 fail(!Number.isInteger(t)||!names[t]||!(d>0&&D>d&&B>0),'Зовнішній діаметр має бути більшим за отвір.')
 fail(e<0||e>=H||2*e>=F-A,'Зменште фаску.')
 const body=(id,name,p,x=0,y=0,z=0,group=id)=>{
  p=p.filter(([x,y],i)=>{const q=p[(i+p.length-1)%p.length];return x!==q[0]||y!==q[1]})
  const o={id,name,p,x,y,z,group}
  parts.push(o);return o
 }
 // Create a chamfered rectangular section, with optional raceways.
 function ring(id,name,a,b,l,u,side=''){
  const f=e
  fail(min(b-a,u-l)<=2*f+.001,'Для такої товщини кільця потрібна менша фаска.')
  const p=[]
  function line(x,y,c){
   const last=p.at(-1)
   if(last&&abs(last[0]-x)+abs(last[1]-y)<1e-8){if(c)last[2]=c;return}
   p.push(c?[x,y,c]:[x,y])
  }
  const w=side?sqrt(h*(2*g-h)):0
  line(a+f,l)
  if(side==='bottom'){line(R-w,l,[R,l+h-g]);line(R+w,l)}
  line(b-f,l);line(b,l+f)
  if(side==='right')for(const center of zs){const z=center-Math.sign(center)*shift;line(b,z-w,[b-h+g,z]);line(b,z+w)}
  line(b,u-f);line(b-f,u)
  if(side==='top'){line(R+w,u,[R,u-h+g]);line(R-w,u)}
  line(a+f,u);line(a,u-f)
  if(side==='left')for(const center of [...zs].reverse()){const z=center+Math.sign(center)*shift;line(a,z+w,[a+h-g,z]);line(a,z-w)}
  if(f)line(a,l+f)
  body(id,name,p)
 }
 if(plain){
  fail(shaft<=0||shaft>d,'Діаметр вала не може перевищувати отвір втулки.')
  if(locked)return {parts,R,gap:d-shaft,notes,zs,plain,thrust,roller,...cartridge(v,R,body)}
  ring('sleeve','Втулка',A,F,-H,H)
  return {parts,R,gap:d-shaft,thick:[F-A],notes,zs,plain,thrust,roller}
 }
 fail(!Number.isInteger(n)||n<3||n>100||r<=0||gap<0||R<=A||R>=F,'Перевірте кількість тіл кочення, їхній діаметр та діаметр розташування.')
 const space=2*R*sin(PI/n)-ball
 fail(space<=.001,'Тіла кочення перетинаються. Зменште їх кількість або діаметр.')
 if(gap===0)notes.push('Нульовий зазор. Перед друком перевірте посадки.')
 if(roller){h=0;fail(len<=0,'Перевірте довжину ролика.')}
 else fail(g<=r||h<=0||h>=r*.95,'Радіус жолоба має перевищувати радіус кульки. Глибина має бути меншою за 95% радіуса кульки.')
 const w=roller?0:sqrt(h*(2*g-h)),s=r+off+bias-h
 let thick
 if(angular)fail(v.angle<10||v.angle>40||g*(1-cos(alpha))+.15>=h||g-r<=off,'Кут має бути 10–40°. Збільште глибину жолоба або його радіус для цього кута й зазору.')
 if(locked){
  const config=cartridge(v,R,body)
  lock=config.lock;zs[0]=config.mid;thick=config.thick
 }else if(thrust){
  fail(min(F-R,R-A)<=max(w+e,r)+.001||H<=r+off+.001,'Недостатньо місця для доріжок. Збільште товщину або ширину шайб.')
  thick=[H-r-off,H-r-off]
  ring('inner','Нижня шайба',A,F,-H,-s,'top')
  ring('outer','Верхня шайба',A,F,s,H,'bottom')
 }else{
  const half=dbl?rows/2:0
  fail(half+max(w+e+shift,L)>=H-.001,'Збільште ширину підшипника або зменште елементи кочення.')
  fail(dbl&&rows<=2*max(w+shift,L)+.001,'Ряди перекриваються. Збільште відстань між рядами.')
  thick=[R-r-off-A-bias,F-R-r-off-bias]
  fail(min(...thick)<.05,'Надто тонка стінка під доріжкою. Змініть діаметри або коло центрів.')
  ring('inner','Внутрішнє кільце',A,R-s,-H,H,roller?'':'right')
  ring('outer','Зовнішнє кільце',R+s,F,-H,H,roller?'':'left')
 }
 if(min(...thick)<.6)notes.push('Стінка під доріжкою тонша за 0,6 мм.')
 if(roller&&!locked)notes.push('Гладкі доріжки без бортів. Осьову фіксацію забезпечує корпус.')
 if(t===3&&len<3*ball)notes.push('Довжина голки менша за три діаметри.')
 const install=radial(t)?assembly(v,R):null
 if(install&&!install.ok)notes.push('Складання зі зміщенням не підтверджено. Перевірте вкладку «Збірка».')
 if(install&&cage&&!v.snap)notes.push('Відкрита коронка без фіксації. Увімкніть защіпки на вкладці «Сепаратор».')
 const holes=[]
 for(const [j,z] of zs.entries()){
  for(let k=0;k<n;k++){
   const theta=TAU*k/n,x=R*cos(theta),y=R*sin(theta),no=j*n+k+1
   const c=min(e*.55,r*.16,L*.2)
   const p=roller?(c?[[0,-L],[r-c,-L],[r,-L+c],[r,L-c],[r-c,L],[0,L]]:[[0,-L],[r,-L],[r,L],[0,L]]):[[0,-r,[0,0]],[r,0,[0,0]],[0,r]]
   body('element-'+no,(roller?'Ролик ':'Кулька ')+no,p,x,y,z,'element')
   holes.push({x,y,r:r+pocket})
  }
  if(!cage)continue
  fail(pocket<=0||web<=0||wall<=0||space<=2*pocket+.02,'Кишені сепаратора перекриваються. Зменште зазор кишені або кількість елементів.')
  const a=R-web/2,b=R+web/2
  if(thrust){
   fail(a<=A||b>=F||web<=ball+2*pocket+.02||wall>=2*s,'Перевірте ширину сепаратора та його товщину між шайбами.')
   const part=body('cage','Сепаратор',[[a,-wall/2],[b,-wall/2],[b,wall/2],[a,wall/2]],0,0,z,'cage')
   part.plate={a,b,holes,wall}
  }else{
   fail(web>=2*s-.04,'Сепаратор торкається кілець. Зменште радіальну ширину.')
   const low=-L-pocket-wall,base=-L-pocket
   const snap=radial(t)&&v.snap
   if(roller&&locked)reach=L
   fail(!locked&&(-abs(z)+low<=-H||!snap&&(z+reach>=H||reach<=0||dbl&&rows+low<=L+pocket)),'Мало місця для сепаратора. Змініть ширину підшипника, крок рядів або розміри сепаратора.')
   fail(roller&&locked&&(web>2*s-.5||wall<.9||2*a*sin(PI/n-asin((r+pocket)/R))<.9),'Для друку потрібні проміжки біля сепаратора і пальці від 0,9 мм. Зменште ширину або кількість роликів.')
   const p=body('cage-'+(j+1),'Сепаратор '+(j+1),[[a,low],[b,low],[b,reach],[a,reach]],0,0,z,'cage')
   p.crown={a,b,low,base,reach,n,angle:asin((r+pocket)/R)}
   if(snap){
    const clip=catches(v,R,p.crown)
    fail(clip.tip>=(dbl?rows/2-.15:H-.15),'Защіпки виходять за габарити. Збільште ширину або крок рядів.')
    p.crown.clip=clip;p.crown.reach=clip.tip
    p.flip=dbl&&j===1
    p.p[2][1]=p.p[3][1]=clip.tip
    p.name='Сепаратор із защіпками '+(j+1)
   }
  }
 }
 return {parts,R,gap,space,thick,notes,zs,plain,thrust,roller,install,lock,angular,shift,clip:parts.find(g=>g.crown?.clip)?.crown.clip}
}
