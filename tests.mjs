import {preset,build,names} from './src/model.js'
import {mesh,solids,select} from './src/mesh.js'
import {stepFile} from './src/step.js'
import {mf,stl} from './src/meshfiles.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
export function validate({g,pos,idx}){
 const edge=new Set();let volume=0
 for(let j=0;j<idx.length;j+=3){
  const tri=idx.slice(j,j+3)
  for(let k=0;k<3;k++){
   const a=tri[k],b=tri[(k+1)%3]
   assert(a!==b&&!edge.has(a+':'+b),g.id)
   edge.add(a+':'+b)
  }
  const [a,b,c]=tri.map(i=>pos.slice(i*3,i*3+3))
  for(let k=0;k<3;k++)volume+=a[k]*(b[(k+1)%3]*c[(k+2)%3]-b[(k+2)%3]*c[(k+1)%3])/6
 }
 for(const id of edge)assert(edge.has(id.split(':').reverse().join(':')),g.id+' open '+id)
 assert(volume>0,g.id+' negative')
}
for(let i=0;i<names.length;i++){
 const m=build(preset(i)),list=solids(m.parts),step=stepFile(m.parts)
 list.forEach(validate)
 assert.equal(step.match(/MANIFOLD_SOLID_BREP/g).length,list.length)
 assert.equal(m.parts.length,select(m,'flat').length)
 const size=list.reduce((a,x)=>a+x.idx.length/3,0)
 assert.equal(stl(list).byteLength,84+size*50)
 console.log(i,m.parts.length,size,step.length)
 if(process.argv.includes('--samples')){
  fs.writeFileSync('../bearing'+i+'.step',step)
  fs.writeFileSync('../bearing'+i+'.3mf',mf(list,true))
 }
 for(const g of build({...preset(i),edge:0,cage:0}).parts)validate(mesh(g))
}
for(const change of [{n:50},{d:51},{groove:3},{wall:6},{web:12},{B:5},{P:27}]){
 assert.throws(()=>build({...preset(),...change}))
}
import {printBed,fitPreset} from './src/print.js'
for(const type of [0,1,4,6])for(const source of [0,1]){
 const v=fitPreset(preset(type),source),m=build(v)
 if(type!==4){
  assert(m.install.ok)
  assert(m.clip.clearance>=v.pocket-.02)
  assert.equal(m.clip.opening,v.ball-2*v.hook)
  assert(m.clip.slot>2*v.hook)
  assert(!build({...v,n:v.n+1,cage:0}).install.ok)
 }
 for(const target of ['print','hardware',...(!source?['balls']:[]),...(m.clip?['trial']:[])]){
  const bed=printBed(m,v,target),list=solids(bed.parts)
  assert(bed.fits)
  assert.equal(list.filter(p=>p.g.stand).length,source||target==='hardware'?0:target==='trial'?1:v.n*m.zs.length)
  for(const g of list){
   validate(g)
   assert(Math.abs(Math.min(...g.pos.filter((_,i)=>i%3===2)))<1e-6)
   assert(g.pos.every(x=>x>=-1e-6&&x<=180))
  }
  if(type===0&&['print','trial'].includes(target)&&process.argv.includes('--samples')){
   const base='../BL-'+(source?'ready':'printed')
   fs.writeFileSync(base+'-'+target+'.3mf',mf(list,false))
   fs.writeFileSync(base+'.bl',JSON.stringify({BearingLab:1,name:source?'Готові кульки':'Друковані кульки',params:v},null,2))
   console.log(base,target,list.length,list.reduce((a,g)=>a+g.idx.length/3,0))
  }
 }
}

// Every print profile must be printable as individual solids on the same bed.
for(let t=0;t<names.length;t++){
 const v=preset(t),m=build(v),bed=printBed(m,v)
 assert.ok(m.clip||m.lock)
 assert(bed.fits)
 const boxes=solids(bed.parts).map(item=>{
  validate(item)
  const ends=[0,1,2].map(i=>{
   const a=item.pos.filter((_,j)=>j%3===i)
   return [Math.min(...a),Math.max(...a)]
  })
  assert(Math.abs(ends[2][0])<1e-6)
  assert(ends.every(([a,b])=>a>=-1e-6&&b<=180))
  return ends
 })
 for(let i=0;i<boxes.length;i++)for(const b of boxes.slice(i+1))
  assert(boxes[i].some(([lo,hi],j)=>hi+3.9<b[j][0]||lo>b[j][1]+3.9))
 if(m.lock){
  const {a,b,U,split,sleeve,overlap}=m.lock
  assert(Math.abs((sleeve?U-a:b-U)-v.seat)<1e-6)
  assert(overlap>.8&&2*a*Math.sin(split)>2*Math.PI*v.seat)
  assert.equal(printBed(m,v,'stops').parts.length,1)
  assert.throws(()=>build({...v,seat:1.8}))
  assert.throws(()=>build({...v,slack:.1}))
  assert(!build({...v,snap:0}).lock)
 }
}
for(const angle of [15,25,30,35]){
 const v={...preset(6),angle},m=build(v)
 for(const ring of m.parts.slice(0,2)){
  const centers=ring.p.map(p=>p[2]).filter(Boolean)
  assert.equal(centers.length,2)
  for(const [x,z] of centers){
   const sign=ring.id==='inner'?1:-1
   const dz=(v.rows/2-Math.abs(z))*sign
   const dr=(x-m.R)*sign+v.gap/4
   assert(Math.abs(Math.atan2(dz,dr)*180/Math.PI-angle)<1e-6)
   assert(Math.abs(Math.hypot(dz,dr)-(v.groove-v.ball/2))<1e-6)
  }
 }
}
assert.throws(()=>build({...preset(6),angle:60}))

import {factory,parseProfile,encoded,normalizeFlags,applyProfile} from './src/profile.js'
const custom={...factory,ball:.29,ready:.21,ballPocket:.37,roller:.25,rollerPocket:.33,air:.35,slack:.36,seatFit:.28,lidFit:.33,endPlay:.36,shaftFit:.55}
assert.deepEqual(parseProfile(JSON.parse(encoded(custom))),custom)
assert.throws(()=>parseProfile(JSON.parse(encoded({...factory,ball:-.1}))))
assert.deepEqual(normalizeFlags({cage:.001,snap:.001}),{cage:0,snap:0})
for(let i=0;i<names.length;i++){
 const original=preset(i),v=applyProfile(original,custom),m=build(v)
 assert.deepEqual(applyProfile(original,factory),original)
 assert.deepEqual(applyProfile({...original,cage:0,snap:0},custom).cage,0)
 const bed=printBed(m,v)
 solids(bed.parts).forEach(validate)
 if(m.roller){
  assert.equal(v.gap,1)
  assert.equal(v.pocket,.33)
  assert.equal(v.endPlay,.36)
 }else if(m.plain)assert.equal(v.shaft,v.d-.55)
 else{
  assert.equal(v.gap,1.16)
  assert.equal(v.pocket,.37)
  const ready=fitPreset(original,1,custom)
  assert.equal(ready.gap,.84)
  assert.equal(applyProfile(ready,custom,['ball']).gap,.84)
  assert.notDeepEqual(bed.parts.find(x=>x.stand).p,printBed(build(original),original).parts.find(x=>x.stand).p)
 }
 if(m.lock){
  assert.equal(v.slack,.36)
  assert.equal(v.seatFit,.28)
  if(!m.plain)assert(Math.abs(m.lock.overlap-(v.band-v.seat-custom.lidFit))<1e-6)
 }
}
