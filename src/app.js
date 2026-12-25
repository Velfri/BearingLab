import {applyProfile,preferences,normalizeFlags} from './profile.js'
import {printerPanel} from './printer-ui.js'
import {hasBalls,radial,fitPreset,extra,printBed} from './print.js'
import {sourceControl,guide} from './guide.js'
import {build,preset,slugs,names,sub,TAU,num} from './model.js'
import {viewer} from './view.js'
import {shapes,toSvg} from './drawing.js'
import {stepFile} from './step.js'
import {cad} from './cad.js'
import {solids,select} from './mesh.js'
import {mf,stl} from './meshfiles.js'
import {icon} from './icons.js'
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)],on=(id,fn)=>$(id).onclick=fn
const dlg=document.querySelector('dialog'),body=$('content')
const prefs=preferences()
const initial=t=>applyProfile(preset(t),prefs.profile)
let v=initial(0),m,view,tab=0,mode='3d',inch=false,theme='blueprint',undo=[],redo=[],run=false,direction=1,time=0,fileName='Підшипник 01'
let flags={filter:'all',cut:false,explode:false},timer,scale=1,pan=[0,0],format='3mf'
const cache={}
const units=()=>inch?'in':'мм',value=x=>num(inch?x/25.4:x),mm=x=>value(x)+' '+units()
function toast(t){clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3500)}
function pict(t,brand=false){
 const n=t===3?18:t===1?12:t===0?9:8
 let svg='<svg viewBox="-26 -26 52 52" stroke="currentColor" stroke-width="'+(brand?2.8:1.8)+'" fill="none">'
 const c=(r,x=0,y=0,fill='none')=>'<circle r="'+r+'" cx="'+x+'" cy="'+y+'" fill="'+fill+'"/>'
 if(t===6)return svg+'<path d="M-22 -17h44v6l-13 6H-9l-13-6ZM-22 17h44v-6l-13-6H-9l-13 6Z"/>'+c(5,-14,0)+c(5,14,0)+'<path stroke-dasharray="2 2" d="M-23 6l18-12m10 0L23 6"/></svg>'
 if(t===4)return svg+'<path d="M-22 -14h44v5h-44zM-22 9h44v5h-44z"/>'+[-15,0,15].map(x=>c(5,x)).join('')+'</svg>'
 if(t===5)return svg+'<ellipse cy="-10" rx="19" ry="9"/><ellipse cy="-10" rx="11" ry="4"/><path d="M-19 -10v21a19 9 0 0 0 38 0v-21"/></svg>'
 svg+=c(23)+c(9)
 if(!brand)svg+=c(20.5)+c(11.5)
 for(let j=0;j<n;j++){
  const a=j*TAU/n
  svg+=t===2||t===3?'<rect transform="rotate('+j*360/n+')" x="'+(t===2?-3:-1.55)+'" y="13" width="'+(t===2?6:3.1)+'" height="6" rx=".8"/>':t===1?c(1.7,14*Math.cos(a),14*Math.sin(a))+c(1.7,18*Math.cos(a),18*Math.sin(a)):c(brand?3.2:3.6,16*Math.cos(a),16*Math.sin(a),brand?'var(--accent)':'none')
 }
 return svg+'</svg>'
}
$('brand').innerHTML=pict(0,true)+'BearingLab'
for(const b of all('[data-i]')){b.insertAdjacentHTML('afterbegin',icon(b.dataset.i));if(b.title)b.setAttribute('aria-label',b.title)}
function dialog(title,html){
 document.querySelector('dialog h2').textContent=title;body.innerHTML=html;dlg.showModal()
}
on('close',()=>dlg.close())
dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)dlg.close()}}
const defs={angle:['Кут контакту','α',1],seat:['Зачеплення','',.05],stop:['Товщина стопора','',.1],band:['Ширина стопора','',.1],slack:['Зазор канавки','',.02],hook:['Виступ зачепа','',.01],arm:['Товщина лапки','',.05],d:['Отвір','d',.5],D:['Зовнішній Ø','D',1],B:['Ширина','B',.5],P:['Коло центрів','Dₘ',.5],ball:['Діаметр кульки','Dᵥ',.1],n:['Кількість у ряду','Z',1],gap:['Радіальний зазор','G',.01],depth:['Глибина жолоба','h',.05],groove:['Радіус жолоба','R',.01],edge:['Фаска 45°','C',.05],rows:['Крок рядів','A',.5],len:['Довжина','L',.5],shaft:['Вал','Ø',.01],wall:['Товщина основи','',.1],reach:['Виступ від центра','',.1],web:['Ширина по радіусу','',.1],pocket:['Зазор кишені','',.01]}
const head=s=>'<h3>'+s+'</h3>',note=s=>'<p class="helper">'+s+'</p>',read=(s,x)=>'<div class="read">'+s+'<b>'+x+'</b></div>'
const toggle=(label,id,state)=>'<label class="field">'+label+'<input type="checkbox" class="switch" id="'+id+'" '+(state?'checked':'')+'></label>'
function field(k){
 const [title,sym,delta]=defs[k],label=k==='ball'&&[2,3].includes(v.type)?'Діаметр ролика':k==='gap'&&v.type===4?'Осьовий зазор':k==='B'&&v.type===4?'Висота':k==='wall'&&v.type===4?'Товщина':title
 const unit=k==='angle'?'°':k==='n'?'':units(),mult=unit==='in'?25.4:1
 return '<div class="field"><label for="v_'+k+'">'+label+' <b>'+sym+'</b></label><div class="control"><button data-k="'+k+'" data-d="-1" aria-label="Зменшити '+label+'">'+icon('minus')+'</button><input type="number" inputmode="decimal" id="v_'+k+'" data-key="'+k+'" step="any" value="'+ +(v[k]/mult).toFixed(6)+'">'+(unit?'<small>'+unit+'</small>':'')+'<button data-k="'+k+'" data-d="1" aria-label="Збільшити '+label+'">'+icon('plus')+'</button></div></div>'
}
const fields=(...keys)=>keys.map(field).join('')
function record(){undo.push({...v});if(undo.length>80)undo.shift();redo=[]}
function history(a,b){if(!a.length)return;const type=v.type;b.push(v);v=a.pop();if(type!==v.type)tab=0;flags.filter='all';refresh()}
on('undo',()=>history(undo,redo));on('redo',()=>history(redo,undo))
function set(k,x){
 const lo=k==='n'?3:['edge','gap','P','depth'].includes(k)?0:.001
 x=['snap','cage'].includes(k)?Number(Boolean(x)):Math.max(lo,Math.min(k==='n'?100:2000,k==='n'?Math.round(x):+x.toFixed(6)))
 if(!Number.isFinite(x)||x===v[k])return
 record()
 if(k==='d'&&v.type===5)v.shaft=Math.max(.001,+(v.shaft+x-v.d).toFixed(6))
 if(k==='ball'&&![2,3].includes(v.type)){
  v.groove=+(v.groove*x/v.ball).toFixed(6);v.depth=+(v.depth*x/v.ball).toFixed(6)
 }
 v[k]=x;flags.filter='all'
}
function workspace(printer){
 $('design').hidden=printer;$('printer').hidden=!printer
 $('printerTab').setAttribute('aria-pressed',String(printer))
 $('modelTab').setAttribute('aria-pressed',String(!printer))
}
on('modelTab',()=>workspace(false))
on('printerTab',()=>workspace(true))
function updateProject(profile,keys){
 const next=applyProfile(v,profile,keys)
 if(!Object.keys(next).some(k=>v[k]!==next[k]))return
 record();v=next;refresh()
}
printerPanel({prefs,download,notice:toast,update(profile,keys){
 for(const k of Object.keys(cache))cache[k]=applyProfile(cache[k],profile,keys)
 updateProject(profile,keys)
},apply(){
 updateProject(prefs.profile)
 toast(m?'Зазори профілю застосовано. Розміри й фіксацію збережено.':'Перевірте розміри для цих зазорів.')
}})
// Keep an adjacent button or checkbox mounted while an input loses focus.
// Replacing it on change can swallow the click between pointerdown and click.
function fieldsHTML(html,keepControls){
 const box=$('fields')
 if(!keepControls){box.innerHTML=html;return}
 const tpl=document.createElement('template');tpl.innerHTML=html
 const elems=[...box.children],count=tpl.content.childElementCount
 for(const [i,el] of [...tpl.content.children].entries()){
  const prev=elems[i],input=el.querySelector('input')
  if(input&&prev?.querySelector('input')?.id===input.id){
   const old=prev.querySelector('input')
   if(old.type==='checkbox')old.checked=input.checked
   else old.value=input.value
  }else if(prev)prev.replaceWith(el)
  else box.append(el)
 }
 for(const el of elems.slice(count))el.remove()
}
function panel(keepControls=false){
 const t=v.type,roller=[2,3].includes(t)
 $('kind').innerHTML=pict(t)+'<div>'+names[t]+'<small>'+sub[t]+'</small></div>'+icon('chev')
 $('unit').textContent=units()
 const tabs=t===5?['Розміри','Посадка','Стопор']:['Розміри','Зазори','Сепаратор']
 tabs.push('Збірка')
 if(!keepControls)$('tabs').innerHTML=tabs.map((s,i)=>'<button data-tab="'+i+'" class="'+(i===tab?'active':'')+'">'+s+'</button>').join('')
 all('[data-tab]').forEach(b=>b.onclick=()=>{const sc=$('design'),pin=sc.scrollTop>0;tab=+b.dataset.tab;panel();sc.scrollTop=pin?document.querySelector('.pick').offsetHeight:0})
 let html=''
 if(!tab){
  html=head('Габарити')+fields('d','D','B')
  if(t===5)html+=fields('edge','shaft')+(m?.lock?read('Діаметр фланця',mm(v.D+4)):'')
  else html+=head(roller?t===3?'Голки':'Ролики':'Кульки')+(roller?'':sourceControl(v))+field('ball')+(roller?field('len'):'')+field('n')+(t===1||t===6?field('rows'):'')+(t===6?field('angle')+note('Схема O · радіальне навантаження і осьове в обидва боки. Міцність друкованих деталей не розрахована.'):'')
  if(t!==5)html+=toggle('Автоматичне коло центрів','auto',!v.P)+(v.P?field('P'):read('Діаметр кола',mm((v.d+v.D)/2)))
 }else if(tab===1){
  if(t===5)html=head('Вал і втулка')+fields('d','shaft')+note('Вал враховано лише для обчислення зазору. Розміри монтажної панелі вказані на вкладці «Збірка».')
  else html=head('Зазор цієї моделі')+field('gap')+note(t===4?'Осьовий проміжок на кожній шайбі становить G / 4. Вільний хід залежить також від посадки стопора.':'Номінальний радіальний хід кільця. Радіальний запас на доріжку становить G / 4.')+head('Кромки та доріжки')+field('edge')+(roller?'':fields('depth','groove')+note('При зміні діаметра кульки глибина й радіус жолоба змінюються пропорційно.'))
  html+=note('Тут змінюється тільки цей підшипник. Спільні зазори задайте на вкладці «Принтер».')
 }else if(tab===3){html=guide(v,m,{mm,head,note,read},prefs.profile)}else{
  html=t===5?'':head(t===4?'Плоский сепаратор':'Корончастий сепаратор')+toggle('Додати до збірки','cage',v.cage)
  if(v.cage&&t!==5){
   if(radial(t))html+=toggle('Защіпки на кульках','snap',v.snap)
   html+=fields('pocket','web','wall')
   if(radial(t)&&v.snap){
    html+=fields('arm','hook')+note('Дві пружні лапки на кожну кульку. Виступ звужує вхід кишені з обох боків.')
    if(m?.clip)html+=read('Вхід між зачепами',mm(m.clip.opening))
   }else html+=t===4?note('Кишені — наскрізні отвори в кільцевій пластині.'):roller&&v.snap?note('Висоту пальців визначає довжина роликів. Кришка утримує сепаратор.'):field('reach')+note('Відкриті пальці розділяють тіла кочення без осьової фіксації.')
  }
  if(!radial(t)){
   html+=head(t===5?'Фланець і стопор':'Осьова фіксація')+toggle(t===5?'Зовнішній стопор':'Стопор у канавці','snap',v.snap)
   if(v.snap)html+=fields('seat','stop','band','slack')+note('Розрізне С-кільце друкується окремо. Зачеплення задає глибину входу в канавку. Зазор канавки вказано сумарно вздовж осі.')
  }
 }
 if(m&&tab!==3){
  html+='<div id="ok"><header>'+icon('check')+'Геометрію побудовано</header>'
  if(t===5)html+=read('Мін. стінка',mm(m.thick[0]))+read('Діаметральний зазор',mm(m.gap))
  else if(tab===1)html+=read(t===4?'Стінка шайби':'Стінка зсередини',mm(m.thick[0]))+(t===4?'':read('Стінка зовні',mm(m.thick[1])))+read(t===6?'Радіальний запас G/4':'Проміжок на контакт',mm(v.gap/4))
  else html+=read('Між сусідніми тілами',mm(m.space))+read('Мін. стінка кільця',mm(Math.min(...m.thick)))
  html+='</div>'
 }
 fieldsHTML(html,keepControls)
 function tune(i){
  const old=v
  record();v=fitPreset(v,i,prefs.profile);flags.filter='all';refresh()
  toast('Параметри друку застосовано.'+(v.D!==old.D||v.B!==old.B?' Нові габарити Ø'+mm(v.D)+' × '+mm(v.B):v.n!==old.n?' У ряду '+old.n+' → '+v.n+'.':''))
 }
 for(const b of all('[data-source]'))b.onclick=()=>{const source=+b.dataset.source
  if(source===v.source)return
  record()
  const hook=v.hook===(v.source?.26:.3)?(source?.26:.3):v.hook
  v=applyProfile({...v,source,hook},prefs.profile,['ball','ready','ballPocket','readyPocket','air'])
  flags.filter='all';refresh()}
 if($('openPrinter'))on('openPrinter',()=>workspace(true))
 if($('tunePrint'))on('tunePrint',()=>tune(v.source))
 if($('snap'))$('snap').onchange=e=>{set('snap',+e.target.checked);refresh()}
 if($('auto'))$('auto').onchange=e=>{set('P',e.target.checked?0:(v.d+v.D)/2);refresh()}
 if($('cage'))$('cage').onchange=e=>{set('cage',+e.target.checked);refresh()}
 for(const el of all('input[data-key]')){
  const k=el.dataset.key
  el.onchange=()=>{if(el.value!=='')set(k,el.valueAsNumber*(inch&&!['n','angle'].includes(k)?25.4:1));refresh(true)}
  el.onkeydown=e=>{if(e.key==='Enter')el.blur();if(e.key==='Escape'){el.value=v[k]/(inch&&!['n','angle'].includes(k)?25.4:1);el.blur()}}
 }
 for(const b of all('[data-k]'))b.onclick=()=>{let k=b.dataset.k;set(k,v[k]+defs[k][2]*Number(b.dataset.d));refresh(true)}
}
function metrics(){
 let info=[['dia','Отвір',mm(v.d)],['ruler',v.type===5&&m?.lock?'Корпус без фланця':'Габарити',value(v.D)+' × '+mm(v.B)],['orbit',v.type===5?'Стінка':'Тіла кочення',v.type===5?mm((v.D-v.d)/2):v.n*(v.type===1||v.type===6?2:1)+' шт.'],['tune',v.type===4?'Осьовий зазор':v.type===5?'Зазор на валу':'Радіальний зазор',mm(m?.gap||0)]]
 $('stats').innerHTML=info.map(([i,l,t])=>'<div class="metric"><small>'+icon(i)+l+'</small><b>'+(m?t.slice(0,t.lastIndexOf(' ')):'—')+'</b> <span>'+(m?t.split(' ').at(-1):'')+'</span></div>').join('')
}
function play(on){
 run=!!(on&&mode==='3d'&&m)
 $('play').innerHTML=icon(run?'pause':'play')
 if(run){time=performance.now();requestAnimationFrame(tick)}
}
function tick(now){if(run){view.rotate(TAU*direction*Number($('rpm').value)*Math.min(120,now-time)/60000);time=now;requestAnimationFrame(tick)}}
function show(rebuilt=false){
 const solid=mode==='3d'
 $('model').hidden=!solid;$('sheet').hidden=solid;$('shadow').hidden=!solid||flags.explode||!m
 $('views').hidden=!solid;$('transport').hidden=!solid||!m;$('ax').hidden=!solid
 $('cut').disabled=flags.filter!=='all';$('explode').disabled=flags.filter!=='all'||v.type===5&&!m?.lock
 for(let b of all('[data-mode]'))b.classList.toggle('active',b.dataset.mode===mode)
 for(let k of ['cut','explode'])$(k).classList.toggle('active',flags[k])
 if(!solid){
  play(false);$('sheet').innerHTML=m?toSvg(shapes(m,v,mode,flags.filter),v,mode,flags.filter==='all'):''
  transform()
 }else if(m&&!rebuilt)view.configure(flags)
}
function refresh(keepControls=false){
 let error=''
 try{m=build(v)}catch(e){m=null;error=e.message;play(false)}
 $('errors').textContent=error||m.notes.join(' ')
 $('status').hidden=!!m;$('status').textContent=error
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
 $('export').disabled=!m;$('part').disabled=!m
 if(!m||!m.parts.some(g=>g.id===flags.filter))flags.filter='all'
 $('part').innerHTML='<option value="all">Уся збірка</option>'+(m?m.parts.map(g=>'<option value="'+g.id+'">'+g.name+'</option>').join(''):'')
 $('part').value=flags.filter
 $('title').textContent=fileName
 panel(keepControls);metrics()
 if(view)view.rebuild(m,v,flags)
 $('model').style.opacity=m?1:0
 show(true)
 try{if(m)localStorage.setItem('BearingLab1',JSON.stringify(doc()))}catch{}
}
function doc(){return {BearingLab:1,name:fileName,params:v}}
function choose(p){
 cache[v.type]=v;record();v={...p};tab=0;flags={filter:'all',cut:false,explode:false};play(false);fit();refresh()
 workspace(false);$('design').scrollTop=0
}
on('kind',()=>{
 dialog('Тип підшипника','<div class="catalog">'+names.map((s,i)=>'<button class="sample '+(v.type===i?'active':'')+'" data-type="'+i+'">'+pict(i)+s+'<small>'+sub[i]+'</small></button>').join('')+'</div>')
 all('[data-type]').forEach(b=>b.onclick=()=>{dlg.close();const t=+b.dataset.type;if(t!==v.type)choose(cache[t]||initial(t))})
})
on('examples',()=>{
 let list=[fitPreset({...preset(),d:12,D:28,B:10,ball:5.5,n:6,depth:.9,groove:2.95,edge:.3},1,prefs.profile),...names.map((_,i)=>initial(i))]
 dialog('Приклади розмірів',note('Параметричні приклади. Внутрішні розміри не прив’язані до каталогу виробника.')+list.map((p,i)=>'<button class="choose" data-example="'+i+'">'+names[p.type]+' · '+[p.d,p.D,p.B].join(' × ')+' мм</button>').join(''))
 all('[data-example]').forEach(b=>b.onclick=()=>{dlg.close();choose(list[+b.dataset.example])})
})
on('reset',()=>choose(initial(v.type)))
on('unit',()=>{inch=!inch;panel();metrics();toast(inch?'Введення в дюймах. Креслення та експорт — у мм.':'Міліметри')})
on('theme',()=>{
 dialog('Тема оформлення',['Креслярська','Світла','Темна'].map((s,i)=>'<button class="choose" data-theme-id="'+i+'">'+s+'</button>').join(''))
 all('[data-theme-id]').forEach(b=>b.onclick=()=>{theme=['blueprint','light','dark'][b.dataset.themeId];document.documentElement.dataset.theme=theme;dlg.close();try{localStorage.setItem('BLtheme',theme)}catch{}})
})
on('help',()=>dialog('BearingLab · Довідка',note('Обертайте модель мишею. Колесо змінює масштаб, Shift із перетягуванням зсуває модель. Подвійний клік відновлює вигляд. Виберіть окрему деталь унизу праворуч.')+note('Переріз проходить через вісь і центр першого тіла кочення. На вигляді 2D деталі показано умовно. Виріз, рознесення й анімація змінюють тільки перегляд. Рух ілюструє роботу сепаратора, без моделювання навантажень.')+note('Вкладка «Принтер» зберігає спільні зазори в браузері. Зміна одного зазору оновлює тільки його. У файлі .bl лишаються розміри конкретної моделі. Кнопка «Застосувати всі до моделі» переносить зазори профілю у відкритий проєкт. На вкладці «Збірка» є порядок складання для кожного типу. Друкуйте окремі деталі й перевіряйте посадку на зразках. Для С-кільця на вкладці «Сепаратор» або «Стопор» задайте зачеплення та зазори. Розрахунки міцності й ресурсу не виконуються.')+note('Ctrl+S зберігає проєкт .bl, Ctrl+O відкриває файл. Чернетка зберігається локально.')))
function fit(){view?.reset();scale=1;pan=[0,0];transform()}
function transform(){const svg=$('sheet').firstElementChild;if(svg)svg.style.transform='translate('+pan[0]+'px,'+pan[1]+'px) scale('+scale+')'}
function zoom(k){if(mode==='3d')view.zoom(k);else{scale=Math.min(8,Math.max(.4,scale*k));transform()}}
on('fit',fit);on('plus',()=>zoom(1.2));on('minus',()=>zoom(1/1.2))
on('toggle',()=>{$('grid').hidden=!$('grid').hidden;$('toggle').classList.toggle('active',!$('grid').hidden)})
on('play',()=>play(!run));on('rev',()=>{direction*=-1;$('rev').classList.toggle('active',direction<0)})
for(const k of ['cut','explode'])on(k,()=>{flags[k]=!flags[k];show()})
for(const b of all('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;fit();show()}
$('part').onchange=()=>{flags.filter=$('part').value;fit();show()}
const sh=$('sheet')
sh.onwheel=e=>{e.preventDefault();zoom(Math.exp(-.0013*e.deltaY))}
sh.onpointerdown=e=>sh.setPointerCapture(e.pointerId)
sh.onpointermove=e=>{if(sh.hasPointerCapture(e.pointerId)){pan[0]+=e.movementX;pan[1]+=e.movementY;transform()}}
sh.ondblclick=fit
function download(name,data){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));a.download=name
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
const safe=()=>fileName.replace(/[\\/:*?"<>|]/g,'-')
on('rename',()=>{
 dialog('Назва проєкту','<input id="newName" maxlength="46"><button id="accept" class="primary">Готово</button>')
 $('newName').value=fileName;$('newName').select()
 on('accept',()=>{fileName=$('newName').value.trim()||'BearingLab';dlg.close();refresh()})
 $('newName').onkeydown=e=>{if(e.key==='Enter')$('accept').click()}
})
on('save',()=>download(safe()+'.bl',JSON.stringify(doc(),null,2)))
on('open',()=>{$('file').value='';$('file').click()})
function load(data){
 const p=normalizeFlags({...extra,...data.params})
 if(data.BearingLab!==1||!p||!Number.isInteger(p.type)||!names[p.type])throw Error()
 const params=preset(p.type)
 for(let k of Object.keys(params)){
  const x=p[k];if(!Number.isFinite(x)||x<0||x>2000||['cage','source','snap'].includes(k)&&![0,1].includes(x))throw Error()
  params[k]=x
 }
 build(params)
 fileName=typeof data.name==='string'?data.name.slice(0,46):'BearingLab'
 choose(params)
}
async function openFile(f){if(!f)return;try{if(f.size>30000)throw Error();load(JSON.parse(await f.text()))}catch{toast('Не вдалося відкрити проєкт BearingLab.')}}
$('file').onchange=e=>openFile(e.target.files[0])
window.ondragover=e=>e.preventDefault()
window.ondrop=e=>{e.preventDefault();if(!dlg.open)openFile(e.dataTransfer.files[0])}
window.onkeydown=e=>{
 if(dlg.open||['SELECT','INPUT'].includes(e.target.tagName))return
 const action=(e.ctrlKey||e.metaKey)?({s:'save',o:'open',z:e.shiftKey?'redo':'undo',y:'redo'})[e.key.toLowerCase()]:e.code==='Space'?'play':null
 if(action){e.preventDefault();$(action).click()}
}
on('export',()=>{
 play(false)
 const fmts=['3mf','stl','step','svg','dxf','dwg']
 dialog('Експорт підшипника','<div id="formats">'+fmts.map(f=>'<button data-f="'+f+'">'+f.toUpperCase()+'</button>').join('')+'</div><label for="target">Склад моделі</label><select id="target">'+$('part').innerHTML+'<option value="flat">Розкладка деталей</option></select><div id="quality"><label for="qualitySel">Сітка для друку</label><select id="qualitySel"><option value="1">Стандартна</option><option value="2">Висока деталізація</option></select></div><div id="projection"><label for="drawing">Проєкція</label><select id="drawing"><option value="front">Вигляд спереду</option><option value="section">Осьовий переріз</option></select></div><p id="desc"></p><button class="primary" id="go"></button>')
 const target=$('target')
 const printing=()=>['3mf','stl'].includes(format)
 const opt=(k,title)=>target.add(new Option(title,k),0)
 {
  target.querySelector('[value=flat]').textContent='Усі деталі без опор'
  if(hasBalls(v.type)&&!v.source){opt('balls','Тільки кульки на опорах');opt('hardware',v.cage?'Кільця й сепаратор':'Кільця')}
  if(m.clip)opt('trial','Пробна защіпка'+(v.source?'':' + одна кулька'))
  if(m.lock)opt('stops','Тільки стопорне кільце')
  opt('print','Для друку · '+(!hasBalls(v.type)?m.lock?'зі стопором':'окремі деталі':v.source?'без кульок':'з кульками на опорах'))
 }
 target.value=printing()&&flags.filter==='all'?'print':flags.filter
 $('drawing').value=mode==='section'?'section':'front'
 const drawing=()=>['svg','dxf','dwg'].includes(format)
 const special=k=>['print','trial','balls','hardware','stops'].includes(k)
 function bed(){
  if(['print','hardware'].includes(target.value)&&m.install){
   if(!m.install.ok)throw Error('Складання зі зміщенням не підтверджено. Перевірте вкладку «Збірка».')
  }
  return printBed(m,v,target.value)
 }
 const get=()=>special(target.value)?bed().parts:select(m,target.value)
 function sync(){
  const flat=drawing()
  if(!printing()&&special(target.value)||flat&&target.value==='flat')target.value='all'
  for(const o of target.options)o.hidden=special(o.value)?!printing():o.value==='flat'&&flat
  $('go').disabled=false
  $('quality').hidden=flat||format==='step';$('projection').hidden=!flat
  for(let b of all('[data-f]'))b.classList.toggle('active',b.dataset.f===format)
  let desc=''
  if(flat)desc='Контури в міліметрах без розмірних ліній. На вигляді спереду сепаратор показано умовно. Для профілю доріжок оберіть переріз.'
  else if(format==='step')desc='STEP AP214 · окремі тверді тіла у мм. Кільця, жолоби й кульки мають аналітичні поверхні. Корончастий сепаратор має плоскі грані.'
  else{
   try{
   const pack=special(target.value)?bed():null
   const count=solids(pack?.parts||get(),+$('qualitySel').value).reduce((a,g)=>a+g.idx.length/3,0)
   desc=count.toLocaleString('uk-UA')+' трикутників · мм. '+($('target').value==='all'&&!m.plain?'Для друку деталей окремо оберіть розкладку. ':$('target').value==='flat'?'Перевірте положення на столі та підтримки. ':'')+(format==='3mf'?'Файл містить геометрію без профілю принтера.':'STL не зберігає одиниць виміру.')
   if(pack)desc=pack.parts.length+' дет. · '+(pack.fits?'стіл 180 × 180 мм. ':'Потрібен більший стіл або кілька пластин. ')+(pack.parts.some(g=>g.stand)?'Після друку зріжте опори під кульками. ':'')+desc
   if(['print','hardware'].includes(target.value)){
    if(!v.snap&&(!m.install||v.cage))desc='Увага, осьову фіксацію вимкнено. '+desc
    if(!v.cage&&!m.plain)desc='Комплект без сепаратора. '+desc
   }
   if(target.value==='all')desc='Збірка для перегляду. Для друку виберіть комплект. '+desc
   }catch(e){desc=e.message;$('go').disabled=true}
  }
  $('desc').textContent=desc;$('go').innerHTML=icon('down')+'Завантажити '+format.toUpperCase()
 }
 for(let b of all('[data-f]'))b.onclick=()=>{const back=!printing();format=b.dataset.f;if(back&&printing()&&target.value==='all')target.value='print';sync()}
 $('target').onchange=$('qualitySel').onchange=sync;sync()
 on('go',async()=>{
  const f=format,k=$('target').value,projection=$('drawing').value,quality=+$('qualitySel').value,btn=$('go')
  btn.disabled=true;btn.textContent='Готую файл…'
  try{
   await new Promise(r=>setTimeout(r,30))
   if(!dlg.open||btn!==$('go')||format!==f||k!==$('target').value)return
   let output
   if(drawing()){
    const paths=shapes(m,v,projection,k)
    output=f==='svg'?toSvg(paths,v,projection):cad(paths,f==='dwg')
   }else{
    const items=get()
    if(f==='step')output=stepFile(items)
    else{
     const list=solids(items,quality)
     output=f==='3mf'?mf(list,k==='all'):stl(list)
    }
   }
   download(safe()+'-'+slugs[v.type]+'-'+k+(drawing()?'-'+projection:'')+'.'+f,output)
   dlg.close()
  }catch(e){$('desc').textContent='Помилка експорту. '+e.message;console.error(e)}
  finally{btn.disabled=false;btn.textContent='Завантажити '+format.toUpperCase()}
 })
})
try{view=viewer($('model'))}catch{mode='front';document.querySelector('[data-mode="3d"]').disabled=true;toast('Для 3D потрібен WebGL 2. Експорт доступний.')}
try{
 const last=localStorage.getItem('BearingLab1')
 theme=localStorage.getItem('BLtheme')||theme;document.documentElement.dataset.theme=theme
 if(last){
  const saved=JSON.parse(last)
  load(saved);undo=[]
  if(radial(v.type)?saved.params.snap===undefined:!v.snap){
   tab=3;toast('Відкрито попередній проєкт. Застосуйте параметри друку для защіпок.')
  }
 }
}catch{}
refresh()
