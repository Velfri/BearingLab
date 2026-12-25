import * as T from 'three'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {mesh} from './mesh.js'
import {profilePoints,num,TAU} from './model.js'
const vertexShader=`
varying vec3 N;varying vec3 P;
void main(){N=normalize(normalMatrix*normal);P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`
const fragmentShader=`
varying vec3 N; varying vec3 P;
uniform vec3 tint;uniform float ball;uniform float golden;uniform float dim;
float strip(vec3 r,vec3 l,float w){
 float d=dot(r,normalize(l));
 return smoothstep(w-.055,w+.03,d);
}
void main(){
 vec3 n=normalize(N);vec3 r=reflect(vec3(0.,0.,-1.),n);
 float edge=pow(1.-abs(n.z),3.);
 float th=atan(P.y,P.x); float brush=sin(th*2.+.8)*.15+sin(th*6.-.32)*.065+sin(th*12.+2.)*.045;
 float mat=.43+.23*n.y+.22*n.z-.095*n.x;
 mat+=.22*smoothstep(-.05,.1,r.y)-.26*smoothstep(.4,.65,r.y);
 mat+=.26*strip(r,vec3(-.85,.5,.4),.68)+.28*strip(r,vec3(.84,.07,.52),.83);
 mat+=.16*strip(r,vec3(0.,-.6,.2),.74)+.24*edge;
 mat+=.32*strip(r,vec3(-.35,.65,.65),.88)+.34*strip(r,vec3(.57,.7,.4),.94);
 float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
 mat+=brush*(1.-ball)*(.22+.86*abs(n.z))+.018*grain;
 if(ball>.5){
  mat=.17+.32*(1.+n.y)+.17*n.z+.2*edge;
  mat+=.29*strip(r,vec3(.9,.18,-.1),.9)+.37*strip(r,vec3(-.95,.22,.25),.79);
  mat+=.6*strip(r,vec3(-.68,.7,.4),.92);
  mat-=.17*smoothstep(-.55,-.45,r.y)*(1.-smoothstep(-.28,.05,r.y));
  mat+=.17*strip(r,vec3(.42,-.7,.27),.82);
 }
 vec3 color=mat*tint+vec3(.035,.054,.078)*(1.-golden);
 color+=vec3(.3,.32,.34)*max(mat-.84,0.);
 gl_FragColor=vec4(color*dim,1.);
}
`
export function viewer(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,10000),root=new T.Group()
 scene.add(root)
 let model,v,space=1,turn=-.68,tilt=.73,zoom=1,angle=0,cut=false,explode=false,filter='all',offX=0,offY=0
 function rebuild(m=model,p=v,flags=null){
  if(flags){cut=flags.cut;explode=flags.explode;filter=flags.filter}
  model=m;v=p
  for(const child of root.children){child.geometry.dispose();child.material.dispose()}
  root.clear()
  if(!model)return
  const cache=new Map()
  for(const g of model.parts){
   const elt=g.group==='element',cage=g.group==='cage',ring=!elt&&!cage
   let key=elt?'element':g.id
   let geo=cache.get(key)
   if(!geo){
    const {pos,idx}=mesh(g,1,cut&&ring&&filter==='all')
    const base=new T.BufferGeometry()
    base.setAttribute('position',new T.Float32BufferAttribute(pos,3));base.setIndex(idx)
    geo=toCreasedNormals(base,.48);base.dispose();cache.set(key,geo)
   }
   const tint=cage?[1.36,.84,.32]:elt?[.91,1.,1.13]:[.88,.98,1.09]
   const material=new T.ShaderMaterial({uniforms:{tint:{value:new T.Vector3(...tint)},ball:{value:elt&&!model.roller?1:0},golden:{value:cage?1:0},dim:{value:1}},vertexShader,fragmentShader})
   const part=new T.Mesh(geo,material)
   part.userData.g=g
   root.add(part)
  }
  draw()
 }
 function draw(){
  if(!model)return
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(width<2||height<2)return
  if(renderer.getPixelRatio()!==Math.min(2,devicePixelRatio)||width!==+canvas.dataset.w||height!==+canvas.dataset.h){
   renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(width,height,false);canvas.dataset.w=width;canvas.dataset.h=height
  }
  const chosen=model.parts.find(g=>g.id===filter)
  const D=chosen?Math.max(...chosen.p.map(p=>p[0]))*2:v.D
  const B=chosen?Math.max(...chosen.p.map(p=>p[1]))-Math.min(...chosen.p.map(p=>p[1])):v.B
  const exp=explode&&!chosen&&!model.plain
  space=Math.max((D+1)*height/width/.85,(Math.cos(tilt)*D+Math.sin(tilt)*(B+(exp?1.9*v.B:0)))/.76,D/.93)/zoom
  const W=space*width/height
  Object.assign(cam,{left:-W/2-offX*W,right:W/2-offX*W,top:space/2+offY*space,bottom:-space/2+offY*space})
  cam.position.set(0,-Math.sin(tilt)*2000,Math.cos(tilt)*2000)
  cam.up.set(0,Math.cos(tilt),Math.sin(tilt));cam.lookAt(0,0,0);cam.updateProjectionMatrix()
  root.rotation.z=turn
  const orbit=angle*(model.thrust?.5:.5*(1-v.ball/(2*model.R)))
  for(const part of root.children){
   const g=part.userData.g
   part.visible=!chosen||g===chosen
   if(!part.visible)continue
   const a=chosen?angle:g.group==='element'||g.group==='cage'?orbit:g.group==='inner'?angle:0
   const delta=exp?v.B*(g.group==='outer'?.95:g.group==='inner'?-.95:g.group==='cage'?(g.flip?.55:-.55):.17):0
   const z=chosen?(g.flip?1:-1)*(Math.max(...g.p.map(p=>p[1]))+Math.min(...g.p.map(p=>p[1])))/2:g.z+delta
   part.position.set(chosen?0:g.x*Math.cos(a)-g.y*Math.sin(a),chosen?0:g.x*Math.sin(a)+g.y*Math.cos(a),z)
   part.rotation.z=g.group==='element'&&!chosen?-angle*model.R/v.ball:a
  }
  renderer.render(scene,cam)
 }
 function reset(){tilt=.73;turn=-.68;zoom=1;offX=offY=0;draw()}
 const pointers=new Map()
 let pan=false
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pan=e.shiftKey||e.button!==0;pointers.set(e.pointerId,[e.clientX,e.clientY])}
 canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p)return
  let dx=e.clientX-p[0],dy=e.clientY-p[1]
  if(pointers.size===2){
   const q=[...pointers.values()].find(t=>t!==p)
   zoom=clamp(zoom*Math.hypot(q[0]-e.clientX,q[1]-e.clientY)/Math.max(1,Math.hypot(q[0]-p[0],q[1]-p[1])))
  }else if(pan){offX+=dx/canvas.clientWidth;offY+=dy/canvas.clientHeight}
  else{turn+=dx*.009;tilt=Math.max(0,Math.min(Math.PI,tilt+dy*.009))}
  pointers.set(e.pointerId,[e.clientX,e.clientY]);draw()
 }
 function clamp(x){return Math.min(7,Math.max(.35,x))}
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-.0012*e.deltaY));draw()}
 canvas.ondblclick=reset
 new ResizeObserver(draw).observe(canvas)
 return {rebuild,draw,reset,zoom(f){zoom=clamp(zoom*f);draw()},rotate(d){angle+=d;draw()},configure(flags){cut=flags.cut;explode=flags.explode;filter=flags.filter;rebuild()}}
}
