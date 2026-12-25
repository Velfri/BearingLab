import {groups,encoded,factory,round,parseProfile,profileKey} from './profile.js'
import {icon} from './icons.js'

export function printerPanel({prefs,update,apply,download,notice}){
 const $=id=>document.getElementById(id)
 const line=([k,label,d,min,max])=>`<div class="field"><label for="pr-${k}">${label}</label><div class="control">
 <button data-step="-1" aria-label="Зменшити · ${label}">${icon('minus')}</button>
 <input type="text" inputmode="decimal" id="pr-${k}" data-pref="${k}" title="${min} – ${max} мм" autocomplete="off">
 <small>мм</small><button data-step="1" aria-label="Збільшити · ${label}">${icon('plus')}</button></div></div>`
 $('printer').innerHTML=`<div class="prefIntro"><b>Зазори для друку</b><span id="prefState" role="status"></span></div>
 <p class="helper">Спільні для всіх підшипників у цьому браузері. Зміни діють одразу. Зазори вказані на один бік, якщо не зазначено інше.</p>
 <button id="applyPrinter">${icon('tune')}Застосувати всі до моделі</button>
 ${groups.map(([title,rows],i)=>'<div class="prefGroup"><h3>'+title+'</h3>'+rows.map(line).join('')+(i<3?'<div class="read">Зазор G у моделі<b id="total-'+rows[0][0]+'"></b></div>':'')+'</div>').join('')}
 <h3>Профіль принтера</h3>
 <p class="helper">Збережіть копію для іншого пристрою або перед очищенням даних браузера. Проєкти .bl містять власні розміри й зазори.</p>
 <div class="prefActions"><button id="outPrefs">${icon('down')}Зберегти</button><button id="inPrefs">${icon('folder')}Відкрити</button></div>
 <input type="file" id="prefsFile" accept=".json" hidden><button id="defaults">Відновити стандартні зазори</button>
 <div id="restorePrefs" hidden><p>Замінити всі зазори початковими значеннями?</p><div class="prefActions"><button id="confirmRestore">Відновити</button><button id="cancelRestore">Скасувати</button></div></div>`
 const state=(msg,error=false)=>{
  $('prefState').textContent=msg
  $('prefState').classList.toggle('warning',error)
 }
 const shown=x=>x.toLocaleString('uk-UA',{minimumFractionDigits:2,maximumFractionDigits:6,useGrouping:false})
 function paint(){
  for(const [,rows] of groups)for(const [k] of rows){
   $('pr-'+k).value=shown(prefs.profile[k])
   if($('total-'+k))$('total-'+k).textContent=shown(4*prefs.profile[k])+' мм'
  }
 }
 function save(next,keys){
  prefs.profile=next
  try{
   localStorage.setItem(profileKey,encoded(next))
   state('Збережено ✓')
  }catch{state('Лише на цей сеанс',true);notice('Браузер заборонив збереження. Завантажте копію профілю.')}
  update(next,keys);paint()
 }
 for(const [,rows] of groups)for(const [k,label,,min,max] of rows){
  const input=$('pr-'+k)
  function commit(value){
   const x=round(value)
   if(!Number.isFinite(x)||x<min||x>max){
    notice(label+' — від '+min+' до '+max+' мм. Залишено попереднє значення.')
    paint();return
   }
   if(prefs.profile[k]!==x)save({...prefs.profile,[k]:x},[k])
   else paint()
  }
  input.onchange=()=>commit(Number(input.value.trim().replace(',','.')))
  input.onkeydown=e=>{
   if(e.key==='Escape'){paint();input.blur()}
   if(e.key==='Enter')input.blur()
   if(['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();commit(prefs.profile[k]+(e.key==='ArrowUp'?.01:-.01))
   }
  }
  for(const button of input.parentNode.querySelectorAll('button'))button.onclick=()=>commit(prefs.profile[k]+Number(button.dataset.step)*.01)
 }
 const finish=()=>{if(document.activeElement?.dataset.pref)document.activeElement.blur()}
 window.addEventListener('pagehide',finish)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()})
 $('applyPrinter').onclick=apply
 $('defaults').onclick=()=>{$('restorePrefs').hidden=false;$('defaults').hidden=true;$('restorePrefs').scrollIntoView({block:'nearest'})}
 $('cancelRestore').onclick=()=>{$('defaults').hidden=false;$('restorePrefs').hidden=true}
 $('confirmRestore').onclick=()=>{save({...factory});$('cancelRestore').click()}
 $('outPrefs').onclick=()=>download('BearingLab-printer.json',encoded(prefs.profile))
 $('inPrefs').onclick=()=>{$('prefsFile').value='';$('prefsFile').click()}
 $('prefsFile').onchange=async e=>{
  const f=e.target.files[0]
  if(!f)return
  try{
   if(f.size>20000)throw Error()
   save(parseProfile(JSON.parse(await f.text())))
   notice('Профіль принтера завантажено.')
  }catch{notice('Перевірте файл профілю BearingLab. Зазори не змінено.')}
 }
 paint();state(prefs.message||'Автозбереження',!!prefs.message)
}
