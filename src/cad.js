import {CadDocument,ACadVersion,Circle,XYZ,XY,LwPolyline,LwPolylineVertex,Layer,DwgWriter,DxfWriter} from '@node-projects/acad-ts';

const transform=(g,x,y)=>[x,y],section=(g,base)=>base;
const f=x=>+x.toFixed(6);
// In an end view the shaft and journals are solid, concentric or
// offset lands. None of the inner outlines represents a through hole.
const contoursOf=g=>g.journals?[...g.journals,g.outer]:[g.outer,...g.holes];
function bounds(gs){
 let x=Math.min(...gs.map(g=>g.x-g.r)),y=Math.min(...gs.map(g=>g.y-g.r));
 return [x,y,Math.max(...gs.map(g=>g.x+g.r))-x,Math.max(...gs.map(g=>g.y+g.r))-y];
}
export function cad(gs,dwg){
 let doc=new CadDocument();
 doc.header.version=ACadVersion.AC1015;
 doc.header.insUnits=4;doc.header.measurementUnits=1;
 let [x,y,w,h]=bounds(gs);
 doc.header.modelSpaceExtMin=new XYZ(x,-y-h,0);
 doc.header.modelSpaceExtMax=new XYZ(x+w,-y,0);
 let vp=doc.vPorts?.get?.('*Active')||doc.vPorts?.get?.('*ACTIVE');
 if(vp){vp.center=new XY(x+w/2,-y-h/2);vp.viewHeight=Math.max(w,h)*1.1}
 for(let g of gs){
  let layer=new Layer(g.id.toUpperCase());
  doc.layers.add(layer);
  for(let base of contoursOf(g)){let sh=section(g,base);
   let ent;
   if(sh.r){
     let [cx,cy]=transform(g,sh.x,sh.y);
     ent=new Circle(new XYZ(cx,-cy,0),sh.r);
   }else{
     ent=new LwPolyline(sh.map(([u,v])=>{let [cx,cy]=transform(g,u,v);return new LwPolylineVertex(new XY(cx,-cy))}));
     ent.isClosed=true;
   }
   ent.layer=layer;
   doc.modelSpace.entities.add(ent);
  }
 }
 if(dwg)return DwgWriter.writeToBuffer(doc);
 let chunks=[];DxfWriter.writeToStream({write:c=>chunks.push(c)},doc);
 return chunks.join('');
}
