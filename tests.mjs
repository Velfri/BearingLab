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