// Printer preferences are independent of the active .bl document.
// Keys are stored in millimetres, including in imperial display mode.
export const profileKey='BearingLab.printer.v1'
export const groups=[
 ['Друковані кульки',[
  ['ball','До доріжки',.26,.08,.65],
  ['ballPocket','У кишені',.35,.12,.75],
  ['air','До знімної опори',.32,.12,.6]
 ]],
 ['Готові кульки',[
  ['ready','До доріжки',.18,.08,.65],
  ['readyPocket','У кишені',.25,.12,.75]
 ]],
 ['Ролики й голки',[
  ['roller','До доріжки',.26,.08,.65],
  ['rollerPocket','У кишені',.32,.12,.75],
  ['endPlay','До торця кільця',.32,.15,.6]
 ]],
 ['Стопор і кришка',[
  ['slack','Канавка по осі · сумарно',.32,.2,.7],
  ['seatFit','Канавка по радіусу',.25,.12,.45],
  ['lidFit','Кришка по радіусу',.3,.15,.55]
 ]],
 ['Втулка',[
  ['shaftFit','На валу · за діаметром',.45,.05,1.5]
 ]]
]
export const specs=groups.flatMap(([,rows])=>rows)
export const factory=Object.fromEntries(specs.map(([k,,d])=>[k,d]))
export const round=x=>+x.toFixed(6)
export function parseProfile(data){
 if(data?.BearingLabPrinter!==1)throw Error('Невідомий формат профілю.')
 const out={}
 for(const [k,label,,min,max] of specs){
  const x=data.values?.[k]
  if(!Number.isFinite(x)||x<min||x>max)throw Error(label+' — від '+min+' до '+max+' мм.')
  out[k]=round(x)
 }
 return out
}
export function encoded(p){return JSON.stringify({BearingLabPrinter:1,values:p},null,2)}
export function preferences(){
 try{
  const raw=localStorage.getItem(profileKey)
  return {profile:raw?parseProfile(JSON.parse(raw)):{...factory},message:''}
 }catch{return {profile:{...factory},message:'Профіль не вдалося прочитати. Використано початкові значення.'}}
}
// Updating one preference must not discard a project's other manual overrides.
export function applyProfile(v,p,keys){
 const q={...v},roller=v.type===2||v.type===3
 function use(from,to=from,fn=x=>x){
  if(!keys||keys.includes(from))q[to]=round(fn(p[from]))
 }
 if(v.type===5)use('shaftFit','shaft',x=>v.d-x)
 else{
  const system=roller?'roller':v.source?'ready':'ball'
  use(system,'gap',x=>4*x)
  use(system+'Pocket','pocket')
  if(roller)use('endPlay')
  else if(!v.source)use('air')
 }
 if(roller||v.type===4||v.type===5){
  use('slack');use('seatFit')
  if(v.type!==5)use('lidFit')
 }
 return q
}
export function normalizeFlags(params){
 const p={...params}
 // In 1.2 and earlier the numeric lower bound changed unchecked flags to .001.
 for(const k of ['cage','snap'])if(p[k]===.001)p[k]=0
 return p
}
