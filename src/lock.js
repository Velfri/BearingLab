// A removable C-ring sits in a groove, outside the working tracks.
// Profiles are traversed counter-clockwise in (radius, z).
const {PI,sin,cos,min,max}=Math
const check=(ok,message)=>{if(!ok)throw Error(message)}
export function cartridge(v,R,body){
 const {type,d,D,B,edge:e,stop,band,seat,slack}=v,H=B/2,F=D/2,A=d/2,r=v.ball/2
 const sleeve=type===5,thrust=type===4
 const lip=1.5,flange=1.6,fit=v.seatFit,groove=seat+fit
 const top=H-lip,low=top-stop-slack,cap=low-.3
 const U=sleeve?F:thrust?F-groove-1.8:R+r+v.gap/4
 const a=sleeve?F-seat:U+seat-band,b=a+band
 const split=(2*PI*(seat+.35)+2.6)/(a+b)
 const lock={a,b,split,low,top,U,cap,sleeve,overlap:band-seat-(sleeve?.3:v.lidFit)}
 check(lock.overlap>fit+.14,'Замале перекриття стопора. Зменште зазор або збільште ширину стопора.')
 check(e<=.65,'Для фіксатора зменште фаску до 0,65 мм або менше.')
 check(seat>=.55&&seat<=1.25&&band>=seat+1.1&&band<=3.6&&stop>=1.2&&stop<=3&&slack>=.2&&slack<=.7,'Перевірте стопор. Зачеплення 0,55–1,25 мм, товщина 1,2–3 мм, осьовий зазор 0,2–0,7 мм. Ширина має перевищувати зачеплення мінімум на 1,1 мм і не перевищувати 3,6 мм.')
 check(a>0&&split<.67&&a*sin(split)*2>2*PI*(seat+.12),'Замалий радіус для стискання стопора. Зменште зачеплення чи збільште діаметр.')
 check(cap>-H+flange+1,'Збільште ширину для стопора.')
 const latch=()=>{
  const L=low+slack/2
  const g=body('lock','Стопорне С-кільце',[[a,L],[b,L],[b,L+stop],[a,L+stop]])
  g.split=split
 }
 if(sleeve){
  check(F-groove-A>=1.2,'Під канавкою втулки потрібно залишити від 1,2 мм стінки.')
  const rim=F+2
  body('sleeve','Втулка з фланцем',[[A+e,-H],[rim-e,-H],[rim,-H+e],[rim,-H+flange],[F,-H+flange],[F,low],[F-groove,low],[F-groove,top],[F,top],[F,H-e],[F-e,H],[A+e,H],[A,H-e],[A,-H+e]])
  lock.panel=cap+H-flange;lock.hole=D+.6
  latch()
  return {lock,thick:[F-A-groove]}
 }
 check(F-U-groove>=1.15,'Замало місця під стопор. Збільште зовнішній діаметр або зменште діаметр тіл кочення.')
 const shell=[[F-e,-H],[F,-H+e],[F,H-e],[F-e,H],[U+e,H],[U,H-e],[U,top],[U+groove,top],[U+groove,low],[U,low]]
 if(thrust){
  const mid=(cap-H)/2,h=v.depth,g=v.groove,w=Math.sqrt(h*(2*g-h)),s=r+v.gap/4-h
  const T=mid-s,Q=mid+s,V=U-v.lidFit
  check(min(R-A,V-R)>max(w+e,r+.3,v.cage?v.web/2+.2:0),'Замало місця в обоймі. Збільште зовнішній діаметр або зменште ширину сепаратора.')
  check(T-h+H>=1.2&&T+H>2*e,'Збільште висоту для шайб і стопора.')
  body('inner','Нижня шайба з обоймою',[[A+e,-H],...shell,[U,T],[R+w,T,[R,T-h+g]],[R-w,T],[A+e,T],[A,T-e],[A,-H+e]])
  body('outer','Верхня шайба',[[A+e,Q],[R-w,Q,[R,Q+h-g]],[R+w,Q],[V-e,Q],[V,Q+e],[V,cap-e],[V-e,cap],[A+e,cap],[A,cap-e],[A,Q+e]])
  latch()
  return {lock,mid,thick:[T-h+H,cap-Q-h,F-U-groove]}
 }
 const floor=-H+flange,roof=cap-1.6,V=R-r-v.gap/4,X=A+.8,Y=U-v.lidFit
 const bottom=floor+v.endPlay,upper=roof-v.endPlay
 check(V-X>=1.2&&v.len>=1,'Потрібно більше місця для внутрішньої обойми або довший ролик.')
 const margin=(roof-floor-v.len-(v.cage?v.wall+v.pocket:0))/2
 check(margin>=.24,'Ролики з сепаратором не поміщаються між кришками. Збільште ширину або зменште довжину ролика.')
 check(margin<min(2.1,v.len/4),'Завеликий осьовий хід роликів. Зменште ширину або подовжте ролик.')
 const mid=roof-margin-v.len/2
 body('outer','Зовнішня обойма з дном',[[X+e,-H],...shell,[U,floor],[X,floor],[X,-H+e]])
 body('inner','Внутрішнє кільце',[[A+e,bottom],[V-e,bottom],[V,bottom+e],[V,upper-e],[V-e,upper],[A+e,upper],[A,upper-e],[A,bottom+e]])
 body('lid','Кришка під стопор',[[X,roof],[Y,roof],[Y,cap],[X,cap]])
 latch()
 return {lock,mid,thick:[V-A,F-U-groove]}
}
export function splitMesh(g,point,quad,q){
 const [[a,z],[b],[,h]]=g.p,N=128*q
 const section=t=>[[a,z],[b,z],[b,h],[a,h]].map(([r,y])=>point(r*cos(t),r*sin(t),y))
 let prev=section(g.split)
 quad(...prev)
 for(let j=1;j<=N;j++){
  const next=section(g.split+(2*PI-2*g.split)*j/N)
  for(let i=0;i<4;i++){const k=(i+1)%4;quad(prev[i],next[i],next[k],prev[k])}
  prev=next
 }
 quad(...prev.reverse())
}
