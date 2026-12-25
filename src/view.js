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
uniform vec3 tint;
void main(){
 vec3 n=normalize(N);
 float key=max(dot(n,normalize(vec3(-.45,.62,.72))),0.);
 float fill=max(dot(n,normalize(vec3(.7,-.26,.45))),0.);
 float rim=pow(1.-abs(n.z),3.);
 float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
 float layers=sin(P.z*31.416)*.012*(1.-smoothstep(.09,.22,fwidth(P.z)));
 float light=.54+.36*key+.14*fill+.08*n.y+.022*grain+layers;
 vec3 color=tint*light+vec3(.05,.065,.08)*rim+vec3(.044)*pow(key,6.);
 gl_FragColor=vec4(color,1.);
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
    const {pos,idx}=mesh(g,1,cut&&ring&&!g.split&&filter==='all')
    const base=new T.BufferGeometry()
    base.setAttribute('position',new T.Float32BufferAttribute(pos,3));base.setIndex(idx)
    geo=toCreasedNormals(base,.48);base.dispose();cache.set(key,geo)
   }
   const tint=g.split?[1,.52,.17]:cage?[1.09,.75,.21]:elt?[1.02,1.01,.95]:g.group==='inner'?[.34,.85,.82]:g.id==='lid'?[.24,.63,.69]:[.21,.76,.78]
   const material=new T.ShaderMaterial({uniforms:{tint:{value:new T.Vector3(...tint)}},vertexShader,fragmentShader})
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
  const D=chosen?Math.max(...chosen.p.map(p=>p[0]))*2:v.D+(model.lock?.sleeve?4:0)
  const B=chosen?Math.max(...chosen.p.map(p=>p[1]))-Math.min(...chosen.p.map(p=>p[1])):v.B
  const exp=explode&&!chosen&&(!model.plain||model.lock)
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
   const a=chosen?angle:g.group==='element'||g.group==='cage'?orbit:g.group==='inner'&&!model.thrust||model.thrust&&g.id==='outer'?angle:0
   const stage=g.split?1.24:g.id==='lid'?.72:g.id==='sleeve'?-.5:model.roller&&model.lock?({outer:-1,inner:-.36,cage:0,element:.32}[g.group]):null
   const delta=exp?v.B*(stage??(g.group==='outer'?.95:g.group==='inner'?-.95:g.group==='cage'?(g.flip?.55:-.55):.17)):0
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
