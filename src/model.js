import {extra,assembly,fitPreset,radial,catches} from './print.js'
export const TAU=2*Math.PI
const {cos,sin,asin,acos,sqrt,abs,max,min,PI}=Math
export const names=['Кульковий','Дворядний кульковий','Циліндричний','Голчастий','Упорний кульковий','Втулка ковзання']
export const sub=['Радіальний · один ряд','Радіальний · два ряди','Ролики без бортів','Довгі тонкі ролики','Осьове навантаження','Суцільна втулка']
export const slugs=['ball','double','roller','needle','thrust','sleeve']
export function preset(type=0){
 const p=Object.assign({...extra,type,d:25,D:52,B:15,ball:8,n:10,P:0,gap:.12,depth:1.3,groove:4.24,len:9,rows:10,edge:.4,cage:1,pocket:.2,wall:1.1,web:2.3,reach:1.6,shaft:24.9},
 [{},{B:24,ball:7,n:12,groove:3.74,depth:1.1,rows:11,wall:.95,web:2},{ball:7,len:10,n:13,web:3.5,reach:3},{d:24,D:38,B:21,ball:3,len:16,n:24,web:1.55,reach:6,wall:.8,pocket:.15},{B:16,ball:7,n:12,depth:1.2,groove:3.75,web:9.3,wall:1.6},{D:32,B:30,cage:0}][type])
 return radial(type)||type===4?fitPreset(p):p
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
 const thrust=t===4,plain=t===5,roller=t===2||t===3,dbl=t===1,r=ball/2,A=d/2,F=D/2,H=B/2,R=P?P/2:(F+A)/2
 const parts=[],notes=[],zs=dbl?[-rows/2,rows/2]:[0],off=gap/4,L=roller?len/2:r
 fail(!Number.isInteger(t)||!names[t]||!(d>0&&D>d&&B>0),'Зовнішній діаметр має бути більшим за отвір.')
 fail(e<0||e>=H||2*e>=F-A,'Зменште фаску.')
 const body=(id,name,p,x=0,y=0,z=0,group=id)=>{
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
  if(side==='right')for(const z of zs){line(b,z-w,[b-h+g,z]);line(b,z+w)}
  line(b,u-f);line(b-f,u)
  if(side==='top'){line(R+w,u,[R,u-h+g]);line(R-w,u)}
  line(a+f,u);line(a,u-f)
  if(side==='left')for(const z of [...zs].reverse()){line(a,z+w,[a+h-g,z]);line(a,z-w)}
  if(f)line(a,l+f)
  body(id,name,p)
 }
 if(plain){
  fail(shaft<=0||shaft>d,'Діаметр вала не може перевищувати отвір втулки.')
  ring('sleeve','Втулка',A,F,-H,H)
  return {parts,R,gap:d-shaft,thick:[F-A],notes,zs,plain,thrust,roller}
 }
 fail(!Number.isInteger(n)||n<3||n>100||r<=0||gap<0||R<=A||R>=F,'Перевірте кількість тіл кочення, їхній діаметр та діаметр розташування.')
 const space=2*R*sin(PI/n)-ball
 fail(space<=.001,'Тіла кочення перетинаються. Зменште їх кількість або діаметр.')
 if(gap===0)notes.push('Нульовий зазор. Перед друком перевірте посадки.')
 if(roller){h=0;fail(len<=0,'Перевірте довжину ролика.')}
 else fail(g<=r||h<=0||h>=r*.95,'Радіус жолоба має перевищувати радіус кульки. Глибина має бути меншою за 95% радіуса кульки.')
 const w=roller?0:sqrt(h*(2*g-h)),s=r+off-h
 let thick
 if(thrust){
  fail(min(F-R,R-A)<=max(w+e,r)+.001||H<=r+off+.001,'Недостатньо місця для доріжок. Збільште товщину або ширину шайб.')
  thick=[H-r-off,H-r-off]
  ring('inner','Нижня шайба',A,F,-H,-s,'top')
  ring('outer','Верхня шайба',A,F,s,H,'bottom')
 }else{
  const half=dbl?rows/2:0
  fail(half+max(w+e,L)>=H-.001,'Збільште ширину підшипника або зменште елементи кочення.')
  fail(dbl&&rows<=2*max(w,L)+.001,'Ряди перекриваються. Збільште відстань між рядами.')
  thick=[R-r-off-A,F-R-r-off]
  fail(min(...thick)<.05,'Надто тонка стінка під доріжкою. Змініть діаметри або коло центрів.')
  ring('inner','Внутрішнє кільце',A,R-s,-H,H,roller?'':'right')
  ring('outer','Зовнішнє кільце',R+s,F,-H,H,roller?'':'left')
 }
 if(min(...thick)<.6)notes.push('Стінка під доріжкою тонша за 0,6 мм.')
 if(roller)notes.push('Гладкі доріжки без бортів. Осьову фіксацію забезпечує корпус.')
 if(t===3&&len<3*ball)notes.push('Довжина голки менша за три діаметри.')
 const install=radial(t)?assembly(v,R):null
 if(install&&!install.ok)notes.push('Складання зі зміщенням не підтверджено. Перевірте вкладку «Друк».')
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
   const part=body('cage','Сепаратор',[[a,-wall/2],[b,-wall/2],[b,wall/2],[a,wall/2]],0,0,0,'cage')
   part.plate={a,b,holes,wall}
  }else{
   fail(web>=2*s-.04,'Сепаратор торкається кілець. Зменште радіальну ширину.')
   const low=-L-pocket-wall,base=-L-pocket
   const snap=radial(t)&&v.snap
   fail(-abs(z)+low<=-H||!snap&&(z+reach>=H||reach<=0||dbl&&rows+low<=L+pocket),'Мало місця для сепаратора. Змініть ширину підшипника, крок рядів або розміри сепаратора.')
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
 return {parts,R,gap,space,thick,notes,zs,plain,thrust,roller,install,clip:parts.find(g=>g.crown?.clip)?.crown.clip}
}
