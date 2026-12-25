import {profilePoints,TAU,num} from './model.js'
const circle=(x,y,r)=>({x,y,r})
function extents(g){
 let ps=profilePoints(g.p)
 return [Math.min(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[0]))]
}
export function shapes(m,v,mode,filter='all'){
 const front=mode==='front',out=[]
 for(const g of m.parts){
  if(filter!=='all'&&filter!==g.id)continue
  const [a,b]=extents(g)
  const add=(id,outer,holes=[])=>out.push({id,outer,holes,x:0,y:0,r:v.D,group:g.group})
  if(front){
   if(filter==='all'&&(v.type===1||v.type===6)&&(g.id==='cage-2'||g.group==='element'&&g.z>0))continue
   if(filter==='all'&&v.type===4&&g.id==='outer')continue
   if(g.split){
    const arc=r=>Array.from({length:129},(_,i)=>{const t=g.split+(TAU-2*g.split)*i/128;return [r*Math.cos(t),r*Math.sin(t)]})
    add(g.id,arc(b).concat(arc(a).reverse()))
   }else if(g.group==='element')add(g.id,circle(filter==='all'?g.x:0,filter==='all'?-g.y:0,b))
   else add(g.id,circle(0,0,b),[circle(0,0,a),...(g.plate?.holes||[])])
  }else{
   if(filter==='all'&&g.group==='element'&&Math.abs(g.y)>.00001)continue
   if(g.group==='element'){
    const y=filter==='all'?-g.x:0
    if(!m.roller)add(g.id,circle(filter==='all'?g.z:0,y,v.ball/2))
    else{
     let side=profilePoints(g.p).filter(([r])=>r>0)
     add(g.id,[...side.map(([r,z])=>[z+(filter==='all'?g.z:0),y-r]),...side.reverse().map(([r,z])=>[z+(filter==='all'?g.z:0),y+r])])
    }
   }else{
    for(let k of g.split?[-1]:[1,-1]){
     let pts=profilePoints(g.p)
     if(g.crown){
      const c=g.crown,high=k<0&&c.n%2&&!c.clip?c.reach:c.base
      pts=[[a,c.low],[b,c.low],[b,high],[a,high]]
     }
     if(g.plate&&(k>0||v.n%2===0)){
      const l=m.R-v.ball/2-v.pocket,u=m.R+v.ball/2+v.pocket
      add(g.id+'-edge'+k,pts.map(([r,z])=>[z+g.z,-k*(r===a?a:l)]))
      pts=pts.map(([r,z])=>[r===a?u:b,z])
     }
     add(g.id+'-half'+k,pts.map(([r,z])=>[(g.flip?-z:z)+g.z,-k*r]))
    }
   }
  }
 }
 return out.sort((a,b)=>+(a.group==='element')- +(b.group==='element'))
}
export function toSvg(items,v,mode,labels=false){
 const F=v.D/2+(v.type===5&&v.snap?2:0),H=v.B/2,f=F/23,front=mode==='front',a=front?F:H
 const width=2*a+(labels?f*19:2),height=v.D+(labels?f*12:2)
 let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'mm" height="'+height+'mm" viewBox="'+[-width/2,-height/2,width,height].join(' ')+'" stroke="'+(labels?'currentColor':'#142431')+'" fill="none" stroke-width="'+(labels?f*.105:.06)+'">'
 const path=sh=>sh.r?'M'+[sh.x-sh.r,sh.y]+'a'+[sh.r,sh.r,0,1,1,2*sh.r,0]+'a'+[sh.r,sh.r,0,1,1,-2*sh.r,0]+'Z':'M'+sh.map(q=>q.map(x=>+x.toFixed(6)).join(',')).join('L')+'Z'
 if(labels){
  s+='<defs><pattern id="hatch" width="'+f+'" height="'+f+'" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V'+f+'" opacity=".5"/></pattern></defs>'
 }
 for(const g of items){
  const gold=g.group==='cage'||g.group==='lock',elem=g.group==='element'
  const fill=!labels?'none':gold?'var(--accent)':elem?'var(--ball)':front?'var(--ring)':'url(#hatch)'
  s+='<path id="'+g.id+'" fill-rule="evenodd" d="'+[g.outer,...g.holes].map(path).join(' ')+'" fill="'+fill+'" fill-opacity="'+(gold?.55:1)+'" />'
 }
 if(labels){
  let l=(x,y,a,b)=>'<path d="M'+x+' '+y+'L'+a+' '+b+'"/>'
  s+='<g opacity=".55" stroke-dasharray="'+[f, .38*f]+'" stroke-width="'+f*.07+'">'+l(-a-2*f,0,a+2*f,0)+l(0,-F-2*f,0,F+2*f)+'</g><g stroke="var(--accent)" stroke-width="'+f*.07+'">'
  if(!front&&v.type===6&&items.length>4){
   const k=Math.tan(v.angle*Math.PI/180),L=v.ball*.65,R=v.P?v.P/2:(v.d+v.D)/4
   s+='<g stroke="var(--accent)" stroke-width="'+f*.14+'" stroke-dasharray="'+f*.6+' '+f*.22+'">'
   for(const i of [-1,1])for(const j of [-1,1]){
    const x=i*v.rows/2,y=j*R
    s+=l(x-i*k*L,y+j*L,x+i*k*L,y-j*L)
   }
   s+='</g><text x="0" y="0" text-anchor="middle" stroke="none" fill="var(--accent)" font-size="'+f*1.55+'">α = '+num(v.angle)+'°</text>'
  }
  function dim(x,y1,y2,end,text){
   let d=y2-y1
   s+=l(end,y1,x+f,y1)+l(end,y2,x+f,y2)+l(x,y1,x,y2)
   for(let y of [y1,y2])s+=l(x-f*.34,y+f*.44,x+f*.34,y-f*.44)
   s+='<text transform="translate('+(x+(text.includes('Ø')?-.63:1.72)*f)+' '+(y1+d/2)+') rotate('+(text.includes('Ø')?-90:90)+')" stroke="none" fill="var(--accent)" font-family="Inter,sans-serif" font-size="'+1.35*f+'" text-anchor="middle">'+text+'</text>'
  }
  dim(a+4.8*f,-F,F,front?0:a,'Ø '+num(2*F))
  dim(-a-4.4*f,-v.d/2,v.d/2,front?0:-a,'Ø '+num(v.d))
  if(!front){s+='<g transform="rotate(-90)">' ;dim(F+3*f,-H,H,F,num(v.B));s+='</g>'}
  s+='</g>'
 }
 return s+'</svg>'
}
