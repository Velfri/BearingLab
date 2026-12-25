import {zipSync,strToU8} from 'fflate';
export function stl(gs){
 let list=gs,num=list.reduce((a,f)=>a+f.idx.length/3,0);
 const bin=new ArrayBuffer(84+50*num),dv=new DataView(bin);dv.setUint32(80,num,true);
 let off=84;
 const push=x=>{dv.setFloat32(off,x,true);off+=4};
 for(let {pos:p,idx} of list)for(let k=0;k<idx.length;k+=3){
   let s=idx[k]*3,t=idx[k+1]*3,r=idx[k+2]*3;
   let u=p[t]-p[s],v=p[t+1]-p[s+1],w=p[t+2]-p[s+2],a=p[r]-p[s],b=p[r+1]-p[s+1],d=p[r+2]-p[s+2];
   let nx=v*d-w*b,ny=w*a-u*d,nz=u*b-v*a,l=Math.hypot(nx,ny,nz)||1;
   push(nx/l);push(ny/l);push(nz/l);
   for(let j of [s,t,r]){push(p[j]);push(p[j+1]);push(p[j+2])}off+=2
 }
 return bin
}
export function mf(gs,grouped=true){
 let xml='<?xml version="1.0" encoding="UTF-8"?>';
 let rel=xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rel0" Target="/3D/3dmodel.model" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
 let types=xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
 let out=[xml,'<model unit="millimeter" xml:lang="uk-UA" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>'],build=[];
 const f=x=>+x.toFixed(7);
 gs.forEach(({pos:p,idx,g},n)=>{
  let id=n+1;out.push('<object id="'+id+'" type="model" name="'+g.name+'"><mesh><vertices>');
  for(let i=0;i<p.length;i+=3)out.push('<vertex x="'+f(p[i])+'" y="'+f(p[i+1])+'" z="'+f(p[i+2])+'"/>');
  out.push('</vertices><triangles>');
  for(let i=0;i<idx.length;i+=3)out.push('<triangle v1="'+idx[i]+'" v2="'+idx[i+1]+'" v3="'+idx[i+2]+'"/>');
  out.push('</triangles></mesh></object>');build.push('<item objectid="'+id+'"/>')
 });
 if(grouped&&gs.length>1){
  const id=gs.length+1;
  out.push('<object id="'+id+'" type="model" name="BearingLab"><components>');
  gs.forEach((g,i)=>out.push('<component objectid="'+(i+1)+'"/>'));
  out.push('</components></object>');
  build=['<item objectid="'+id+'"/>']
 }
 out.push('</resources><build>',...build,'</build></model>');
 return zipSync({'[Content_Types].xml':strToU8(types),'_rels/.rels':strToU8(rel),'3D/3dmodel.model':strToU8(out.join(''))},{level:5})
}
