import {splitMesh} from './lock.js'
import {clipMesh} from './print.js'
import earcut from 'earcut'
import {profilePoints,TAU} from './model.js'
const {cos,sin,PI,ceil,max,min}=Math
export function mesh(g,q=1,cut=false){
 const pos=[],idx=[],quads=[],cache=new Map()
 function point(x,y,z){
  const key=[x,y,z].map(v=>Math.round(v*1e8)).join('/')
  if(cache.has(key))return cache.get(key)
  let id=pos.length/3;cache.set(key,id);pos.push(x,y,z);return id
 }
 const polar=(r,t,z)=>point(r*cos(t),r*sin(t),z)
 function quad(...ids){
  const a=[...new Set(ids)]
  if(a.length===4)quads.push(a)
  for(let j=1;j<a.length-1;j++)idx.push(a[0],a[j],a[j+1])
 }
 if(g.split)splitMesh(g,point,quad,q)
 else if(g.crown?.clip){
  clipMesh(g.crown,point,quad,q)
  if(g.flip)for(let i=0;i<pos.length;i+=3){pos[i+1]*=-1;pos[i+2]*=-1}
 }else if(g.crown){
  const {n,angle,a,b,base,low,reach}=g.crown
  for(let i=0;i<n;i++)for(let high of [false,true]){
   const left=i*TAU/n+(high?angle:-angle),right=high?(i+1)*TAU/n-angle:i*TAU/n+angle
   const steps=max(2,ceil((right-left)*max(100*q,80)/TAU))
   const panel=(t,u,z,Z)=>{
    quad(polar(b,t,z),polar(b,u,z),polar(b,u,Z),polar(b,t,Z))
    quad(polar(a,u,z),polar(a,t,z),polar(a,t,Z),polar(a,u,Z))
   }
   for(let k=0;k<steps;k++){
    const t=left+(right-left)*k/steps,u=left+(right-left)*(k+1)/steps
    panel(t,u,low,base)
    if(high)panel(t,u,base,reach)
    const top=high?reach:base
    quad(polar(a,t,low),polar(a,u,low),polar(b,u,low),polar(b,t,low))
    quad(polar(b,t,top),polar(b,u,top),polar(a,u,top),polar(a,t,top))
   }
   if(high){
    quad(polar(a,left,base),polar(b,left,base),polar(b,left,reach),polar(a,left,reach))
    quad(polar(b,right,base),polar(a,right,base),polar(a,right,reach),polar(b,right,reach))
   }
  }
 }else if(g.plate){
  const {a,b,wall,holes}=g.plate,xy=[],starts=[],lo=[],hi=[]
  for(let [i,h] of [{x:0,y:0,r:b},{x:0,y:0,r:a},...holes].entries()){
   const n=i<2?128*q:48*q
   const offset=lo.length
   if(i)starts.push(offset)
   for(let j=0;j<n;j++){
    const t=TAU*j/n*(i?-1:1),x=h.x+h.r*cos(t),y=h.y+h.r*sin(t)
    xy.push(x,y);lo.push(point(x,y,-wall/2));hi.push(point(x,y,wall/2))
   }
   for(let j=0;j<n;j++){
    const l=offset+j,k=offset+(j+1)%n
    quad(lo[l],lo[k],hi[k],hi[l])
   }
  }
  const tris=earcut(xy,starts)
  for(let j=0;j<tris.length;j+=3){
   const [a,b,c]=tris.slice(j,j+3)
   idx.push(hi[a],hi[b],hi[c],lo[a],lo[c],lo[b])
  }
 }else{
  const ps=profilePoints(g.p,g.stand?32*q:g.group==='element'?20*q:28*q)
  const steps=(g.stand?64:g.group==='element'?40:144)*q, start=cut?-.08:0,end=cut?TAU*.745:TAU
  const ring=t=>ps.map(([r,z])=>polar(r,t,z))
  const first=ring(start)
  let last=first
  for(let j=1;j<=steps;j++){
   let next=ring(start+(end-start)*j/steps)
   for(let k=0;k<ps.length;k++){const l=(k+1)%ps.length;quad(last[k],next[k],next[l],last[l])}
   last=next
  }
  if(cut){
   const tris=earcut(ps.flat())
   for(let j=0;j<tris.length;j+=3){
    const [a,b,c]=tris.slice(j,j+3)
    idx.push(first[a],first[b],first[c],last[a],last[c],last[b])
   }
  }
 }
 return {pos,idx,quads,g}
}
export function solids(parts,q=1){
 const items=parts.map(g=>mesh(g,q))
 let floor=Infinity
 for(const {pos,g} of items)for(let i=2;i<pos.length;i+=3)floor=min(floor,pos[i]+g.z)
 for(const {pos,g} of items)for(let i=0;i<pos.length;i+=3){
  pos[i]+=g.x;pos[i+1]+=g.y;pos[i+2]+=g.z-floor
 }
 return items
}
export function select(m,target){
 if(target==='all')return m.parts
 if(target==='flat'){
  let left=0,top=0,h=0
  const width=max(...m.parts.map(g=>max(...g.p.map(p=>p[0]))))*4+10
  return m.parts.map(g=>{
   const r=max(...g.p.map(p=>p[0]))
   if(left+2*r>width){top+=h+4;left=h=0}
   const entry={...g,flip:false,x:left+r,y:top+r,z:-min(...g.p.map(p=>p[1]))}
   left+=2*r+4;h=max(h,2*r);return entry
  })
 }
 const g=m.parts.find(p=>p.id===target)
 return [{...g,x:0,y:0,z:0}]
}
