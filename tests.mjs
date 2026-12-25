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
for(const type of [0,1,4])for(const source of [0,1]){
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
