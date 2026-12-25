import {mesh} from './mesh.js'
const val=x=>{let n=+x.toFixed(9);return Number.isInteger(n)?n+'.':String(n).replace('e','E')};
const list=a=>'('+a.join(',')+')';
const vec=p=>list(p.map(val));
export function stepFile(gs){
 let data=[];
 const add=s=>{data.push('#'+(data.length+1)+'='+s+';');return '#'+data.length};
 const point=p=>add("CARTESIAN_POINT('',"+vec(p)+")");
 const dir=p=>add("DIRECTION('',"+vec(p)+")");
 const axis=(o,z,x)=>add("AXIS2_PLACEMENT_3D('',"+point(o)+','+dir(z)+','+dir(x)+')');
 const ref=axis([0,0,0],[0,0,1],[1,0,0]);
 const ctx=add("APPLICATION_CONTEXT('automotive design')");
 add("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,"+ctx+")");
 const pc=add("PRODUCT_CONTEXT('',"+ctx+",'mechanical')");
 const product=add("PRODUCT('BearingLab','BearingLab','',("+pc+"))");
 const formation=add("PRODUCT_DEFINITION_FORMATION('','',"+product+")");
 const pdc=add("PRODUCT_DEFINITION_CONTEXT('part definition',"+ctx+",'design')");
 const def=add("PRODUCT_DEFINITION('design','',"+formation+","+pdc+")");
 const shape=add("PRODUCT_DEFINITION_SHAPE('','',"+def+")");
 const mm=add('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))');
 const rad=add('(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))');
 const sr=add('(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())');
 const tol=add("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-6),"+mm+",'distance_accuracy_value','')");
 const units=add("(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT(("+tol+")) GLOBAL_UNIT_ASSIGNED_CONTEXT(("+[mm,rad,sr].join(',')+")) REPRESENTATION_CONTEXT('','3D'))");
 function face(bounds,surface,forward=true){
  const ids=bounds.map((es,i)=>{
   const loop=es.map(([e,fwd])=>add("ORIENTED_EDGE('',*,*,"+e+","+(fwd?".T.":".F.")+")"));
   const lid=add("EDGE_LOOP('',"+list(loop)+")");
   return add((i?'FACE_BOUND':'FACE_OUTER_BOUND')+"('',"+lid+",.T.)")
  });
  return add("ADVANCED_FACE('',"+list(ids)+","+surface+","+(forward?".T.":".F.")+")")
 }
 const bodies=[];
 for(const g of gs){
  const faces=[],ids=new Map(),verts=new Map()
  const Z=[0,0,1],X=[1,0,0],nz=[0,0,-1]
  const diff=(a,b)=>a.map((x,i)=>x-b[i]),unit=v=>v.map(x=>x/Math.hypot(...v))
  const cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3])
  const at=([r,z],i)=>[g.x+(i?-r:r),g.y,z+g.z]
  const center=z=>[g.x,g.y,g.z+z]
  function vertex(p){
   const k=vec(p)
   if(!verts.has(k))verts.set(k,add("VERTEX_POINT('',"+point(p)+")"))
   return verts.get(k)
  }
  function line(a,b){
   let d=diff(b,a)
   return add("LINE('',"+point(a)+","+add("VECTOR('',"+dir(unit(d))+",1.)")+")")
  }
  function edge(a,b,crv){
   return add("EDGE_CURVE('',"+vertex(a)+","+vertex(b)+","+(crv||line(a,b))+",.T.)")
  }
  function arc(a,b,c,n){
   const x=diff(a,c)
   return edge(a,b,add("CIRCLE('',"+axis(c,n,unit(x))+","+val(Math.hypot(...x))+")"))
  }
  const plane=(p,z,x)=>add("PLANE('',"+axis(p,z,x)+")")
  const cylinder=(p,r)=>add("CYLINDRICAL_SURFACE('',"+axis(p,Z,X)+","+val(r)+")")
  const sides=(p,q)=>[0,1].map(k=>{
   const a=at(p,k),b=at(q,k)
   if(p[2]){
    const c=at(p[2],k)
    return arc(a,b,c,unit(cross(diff(a,c),diff(b,c))))
   }
   return edge(a,b)
  })
  if(g.crown||g.split){
   const {pos,quads}=mesh(g,1)
   const xyz=i=>[pos[i*3]+g.x,pos[i*3+1]+g.y,pos[i*3+2]+g.z]
   for(const q of quads){
    const edges=q.map((j,i)=>{
     const k=q[(i+1)%4],s=Math.min(j,k),t=Math.max(j,k),key=s+'/'+t
     if(!ids.has(key))ids.set(key,edge(xyz(s),xyz(t)))
     return [ids.get(key),j<k]
    })
    const [p,a,b]=q.map(xyz),x=unit(diff(a,p)),n=unit(cross(x,diff(b,p)))
    faces.push(face([edges],plane(p,n,x)))
   }
  }else if(g.plate){
   const {a,b,wall,holes}=g.plate
   const caps=[[],[]]
   for(const [index,h] of [{x:0,y:0,r:b},{x:0,y:0,r:a},...holes].entries()){
    const t=[-wall/2,wall/2].map(z=>[h.x+g.x,h.y+g.y,g.z+z])
    const ps=t.map(c=>[1,-1].map(sign=>[c[0]+sign*h.r,c[1],c[2]]))
    const loops=ps.map((points,i)=>points.map((p,k)=>arc(p,points[1-k],t[i],Z)))
    const seams=[0,1].map(k=>edge(ps[0][k],ps[1][k]))
    for(let k=0;k<2;k++){
     caps[k].push(loops[k].map(e=>[e,Boolean(k)!==Boolean(index)]))
     let wire=[[loops[0][k],true],[seams[1-k],true],[loops[1][k],false],[seams[k],false]]
     if(index)wire=wire.reverse().map(([e,dir])=>[e,!dir])
     faces.push(face([wire],cylinder(t[0],h.r),!index))
    }
   }
   for(let i=0;i<2;i++)faces.push(face(caps[i],plane(center(i?wall/2:-wall/2),Z,X),!!i))
  }else{
   const p=g.p,hoop=p.map(([r,z])=>r?[0,1].map(k=>arc(at([r,z],k),at([r,z],1-k),center(z),Z)):null)
   for(let j=0;j<p.length;j++){
    const l=(j+1)%p.length,u=p[j],v=p[l],dr=v[0]-u[0],dz=v[1]-u[1]
    if(!u[0]&&!v[0])continue
    if(!dz&&!u[2]){
     const wires=[hoop[j],hoop[l]].filter(Boolean).map(h=>h.map(e=>[e,h===hoop[j]]))
     faces.push(face(dr>0?wires.reverse():wires,plane(center(u[1]),Z,X),dr<0))
     continue
    }
    let surface,fwd=dz>0
    if(u[2]){
     const [r,z]=u[2],radius=val(Math.hypot(r-u[0],z-u[1]))
     surface=r?add("TOROIDAL_SURFACE('',"+axis(center(z),Z,X)+","+val(r)+","+radius+")"):add("SPHERICAL_SURFACE('',"+axis(center(z),Z,X)+","+radius+")")
     fwd=!r
    }else if(!dr)surface=cylinder(center(u[1]),u[0])
    else surface=add("CONICAL_SURFACE('',"+axis(center(u[1]),dz*dr>0?Z:nz,X)+","+val(u[0])+","+val(Math.atan(Math.abs(dr/dz)))+")")
    const seams=sides(u,v)
    for(let k=0;k<2;k++){
     const wire=[]
     if(hoop[j])wire.push([hoop[j][k],true])
     wire.push([seams[1-k],true])
     if(hoop[l])wire.push([hoop[l][k],false])
     wire.push([seams[k],false])
     faces.push(face([wire],surface,fwd))
    }
   }
  }
  const shell=add("CLOSED_SHELL('',"+list(faces)+")")
  bodies.push(add("MANIFOLD_SOLID_BREP('"+g.id+"',"+shell+")"))
 }
 const rep=add("ADVANCED_BREP_SHAPE_REPRESENTATION('BearingLab',"+list([ref,...bodies])+","+units+")");
 add("SHAPE_DEFINITION_REPRESENTATION("+shape+","+rep+")");
 const description='BearingLab solids in mm';
 return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('"+description+"'),'2;1');\nFILE_NAME('BearingLab.step','"+new Date().toISOString().slice(0,19)+"',('BearingLab'),('BearingLab'),'BearingLab 1','BearingLab','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN'));\nENDSEC;\nDATA;\n"+data.join('\n')+"\nENDSEC;\nEND-ISO-10303-21;\n"
}
