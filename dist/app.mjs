import {lean} from './targets.mjs'
import {compile, verify, run, bytecode, evolve, compare} from './paradigm.mjs'
import {examples} from './examples.mjs'
import {docs} from './docs.mjs'

const $=id=>document.getElementById(id)
const src=$('src'), example=$('example'), report=$('report'), trace=$('trace')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const format=n=>n.toLocaleString('en-US')
const tick='<span class="tick"><svg><use href="#check"/></svg></span>'
const names=['Spending limit','Budget reset','Fee rounding','Permissions','Square function']
const descriptions=['Preserve the same spending limit after a rewrite.','Catch an upgrade that forgets previous spending.','Round a four-fifths payout using integer arithmetic.','Find the missing pause condition across three generations.','Strengthen a guarantee on a signed input range.']
const drafts=new Map(),baselines=new Map()
function showBaseline(){
 const base=baselines.get(selected)
 $('baseline').textContent=base?'Baseline · '+selected+' through generation '+base.count:''
 $('compare').disabled=!base
 $('pin').textContent=base?'Update baseline':'Set baseline'
}
let selected,program,receipt,timer
function toast(msg){$('notice').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',3200)}
function mode(tab){
 const asm=!!tab
 $('byte').classList.toggle('selected',tab===true)
 $('leanTab').classList.toggle('selected',tab==='lean')
 $('file').classList.toggle('selected',!asm)
 $('asm').hidden=!asm;src.hidden=asm
 if(asm){
   $('asm').scrollTop=$('asm').scrollLeft=0
   try{const p=compile(src.value);$('asm').textContent=tab==='lean'?lean(p):bytecode(p)}
   catch(e){$('asm').textContent=e.message}
 }
}
$('leanTab').onclick=()=>mode('lean')
function panel(inputs){
 $('traceTab').classList.toggle('selected',inputs);$('reportTab').classList.toggle('selected',!inputs)
 report.hidden=inputs;trace.hidden=!inputs
}
function sync(){
 $('nums').scrollTop=$('paint').scrollTop=src.scrollTop
 $('paint').scrollLeft=src.scrollLeft
}
function cursor(){
 const lines=src.value.slice(0,src.selectionStart).split('\n')
 $('cursor').textContent='Ln '+lines.length+', Col '+(lines.at(-1).length+1)
}
function paint(){
 $('nums').textContent=src.value.split('\n').map((_,n)=>n+1).join('\n')+'\n '
 $('paint').innerHTML=esc(src.value).replace(/\/\/[^\n]*|\b(?:gen|program|input|const|return|ensure|result|true|false|\d+|[A-Z]\w*)\b/g,s=>'<span class="'+(s.startsWith('//')?'comment':/^\d/.test(s)?'num':/^[A-Z]/.test(s)?'named':'kw')+'">'+s+'</span>')+'\n '
 drafts.set(selected,src.value);sync();cursor()
}
function ready(label,state=''){
 $('led').textContent=label;$('led').className='led '+state
 $('receipt').disabled=!receipt
}
function dirty(){
 $('verdict').textContent='';paint();receipt=program=null;ready('Edited','pending')
 report.innerHTML=trace.innerHTML='<p class="muted">Source changed. Run checks to update the results.</p>'
}
function renderTrace(args){
 if(!program)return
 trace.innerHTML='<div class="overline">Test one input combination</div>'+program.inputs.map(({key,lo,hi})=>'<label>'+key+' ('+lo+'…'+hi+') <input type="number" step="1" min="'+lo+'" max="'+hi+'" value="'+(args?.[key]??(key==='spent'&&hi===100&&lo===0?80:key==='amount'&&hi===100&&lo===0?20:lo))+'"></label>').join('')+'<div id="testResult"></div>'
 function update(){
  const vals=Object.fromEntries([...trace.querySelectorAll('input')].map((e,i)=>[program.inputs[i].key,e.valueAsNumber]))
  try{
   $('testResult').innerHTML=run(program,vals).map(r=>'<div class="phase">Gen '+r.id+'<div class="push"></div>'+r.result+'<strong class="'+(r.passed?'':'bad')+'">'+(r.passed?'Pass':'Fail')+'</strong></div>').join('')+'<p class="muted">This runs each body separately, even if a previous generation failed. Use Verification for the full domain.</p>'
  }catch(e){$('testResult').innerHTML='<p class="fault">'+esc(e.message)+'</p>'}
 }
 trace.oninput=update;update()
}
function check(message=''){
 panel(false);report.scrollTop=0;program=receipt=null
 try{
  program=compile(src.value)
  const r=verify(program), failed=r.rows.find(x=>x.failed)
  receipt={...r,source:src.value}
  window.dispatchEvent(new CustomEvent('verified',{detail:{ok:r.accepted,label:r.program+' / Gen '+(failed?.id??r.rows.length)+(failed?' rejected':' verified')}}))
  ready(r.accepted?'Passed':'Rejected',r.accepted?'':'rejected')
  const w=failed?.witness
  report.innerHTML=(message?'<div class="hint">'+esc(message)+'</div>':'')+
    '<div class="summary '+(failed?'rejected':'')+'">'+(failed?'<span class="tick">×</span>Generation '+failed.id+' rejected':tick+'All guarantees hold')+'</div>'+
    '<div class="stats">'+[[format(r.domain),'Input cases'],[r.rows.length,'Generations'],[format(failed?.failed||0),'Violations']].map(([value,title])=>'<div><b>'+value+'</b><small>'+title+'</small></div>').join('')+'</div>'+
    (failed?'<pre class="witness">'+esc(Object.entries(w.args).map(([k,v])=>k+' = '+v).join(', '))+'\n'+esc(w.error??('result = '+w.result+'\nGen '+w.from+' · Line '+w.line+'\n'+w.rule))+'</pre><button class="plain" id="replay">Replay counterexample</button>':'')+
    '<div class="overline">Generation history</div>'+
    r.rows.map(row=>'<div class="phase '+row.status+'">'+(row.status==='passed'?tick:'<span class="tick">'+(row.failed?'×':'–')+'</span>')+'Gen '+String(row.id).padStart(2,'0')+'<div class="push"></div><small>'+row.ops+' ops · '+row.rules+' rule'+(row.rules>1?'s':'')+'</small><strong class="'+(row.failed?'bad':row.status==='blocked'?'pending':'')+'">'+(row.status==='passed'?format(row.checked)+' passed':row.failed?format(row.failed)+' failed':'Blocked')+'</strong></div>').join('')+
    '<p class="muted">'+(failed?'A rule failed for the inputs above. Update the return expression, then run checks again.':'All declared input combinations were checked for each generation. Guarantees apply within these ranges.')+'</p>'
  renderTrace(w?.args)
  if(w)$('replay').onclick=()=>{renderTrace(w.args);panel(true)}
 }catch(e){
  $('verdict').textContent='';ready('Error','rejected');report.innerHTML=trace.innerHTML='<h3>Compilation failed</h3><p class="fault">'+esc(e.message)+'</p><a class="plain" href="#docs/syntax">See language syntax</a>'
 }
}
function load(name,restore=false){
 selected=example.value=name;showBaseline();$('file').querySelector('span').textContent=name
 mode(false);src.value=restore?examples[name]:drafts.get(name)??examples[name];src.setSelectionRange(0,0);src.scrollTop=src.scrollLeft=0;paint();check();$('resultInfo').textContent=''
}
Object.keys(examples).forEach((key,i)=>{
 example.add(new Option(names[i],key))
 const link=document.createElement('a');link.href='#playground/'+key.split('.')[0]
 link.innerHTML='<code>'+key+'</code><span>'+descriptions[i]+'</span>'
 link.onclick=()=>{if(location.hash===link.hash){load(key);window.scrollTo(0,0)}};$('exList').append(link)
})
example.onchange=()=>load(example.value)
$('runBtn').onclick=()=>check()
$('reset').onclick=()=>{load(selected,true);toast('Example restored')}
$('receipt').onclick=()=>{
 if(!receipt)return
 $('reportDialog').querySelector('h3').textContent='Verification report'
 $('reportText').textContent=JSON.stringify(receipt,null,2)
 $('reportDialog').showModal()
}
$('pin').onclick=()=>{
 try{
  const p=compile(src.value)
  if(!verify(p).accepted)throw Error('Fix the failing generation before setting a baseline.')
  baselines.set(selected,{source:src.value,count:p.gens.length})
  showBaseline()
  $('resultInfo').textContent='Append a generation or choose Evolve, then compare.'
 }catch(e){$('resultInfo').textContent=e.message}
}
$('compare').onclick=()=>{
 const base=baselines.get(selected)
 if(!base)return
 try{
   const r=compare(base.source,src.value)
   check()
   $('resultInfo').textContent=r.accepted?'Original generations unchanged. All '+format(r.domain)+' cases passed for each generation.':'Original generations unchanged. The new version failed verification.'
 }catch(e){$('resultInfo').textContent=base.source===src.value?'Append a generation first. Try Evolve on the spending limit example.':e.message}
}
$('copyBtn').onclick=async()=>{try{await navigator.clipboard.writeText(src.hidden?$('asm').textContent:src.value);toast('Copied to clipboard')}catch{mode(false);src.select();toast('Press Ctrl or ⌘ + C to copy')}}
$('byte').onclick=()=>mode(true);$('file').onclick=()=>mode(false)
$('traceTab').onclick=()=>panel(true);$('reportTab').onclick=()=>panel(false)
$('evolve').onclick=()=>{
 try{
 const {best,tried,before}=evolve(src.value)
 if(best){mode(false);src.value=best.src;paint();src.scrollTop=src.scrollHeight;sync()}
 check(best?'Added a generation. '+before+' → '+best.ops+' VM instructions with identical outputs across the domain.':'No shorter equivalent found in this search. '+tried+' candidates tested.')
 }catch(e){check();toast(e.message)}
}
src.oninput=dirty;src.onscroll=sync;src.onkeyup=src.onclick=src.onselect=cursor
src.onkeydown=e=>{
 if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();check()}
 if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();src.setRangeText('  ',src.selectionStart,src.selectionEnd,'end');dirty()}
}
function menu(v){$('hamburger').setAttribute('aria-expanded',String(v));$('nav').classList.toggle('open',v)}
$('hamburger').onclick=()=>menu(!$('nav').classList.contains('open'))
$('nav').onclick=()=>menu(false)
const keys=Object.keys(docs)
function chapterList(key){
 const term=$('search').value.trim().toLowerCase()
 const matches=keys.filter(k=>docs[k].join(' ').replace(/<[^>]+>/g,' ').toLowerCase().includes(term))
 $('chapters').innerHTML=matches.map(k=>'<a href="#docs/'+k+'" class="'+(key===k?'active':'')+'">'+docs[k][0]+'</a>').join('')||'<p>No matching chapters</p>'
}
$('search').oninput=()=>chapterList(location.hash.split('/')[1]||keys[0])
$('search').onkeydown=e=>{if(e.key==='Enter')$('chapters').querySelector('a')?.click()}
let copyTimer
$('copyMint').onclick=async()=>{
 const mint=$('mintAddress'), label=$('copyMint').querySelector('span')
 clearTimeout(copyTimer)
 try {
  await navigator.clipboard.writeText(mint.textContent)
  label.textContent='Copied'
  $('mintStatus').textContent='Mint address copied'
 } catch {
  const range=document.createRange(), selection=window.getSelection()
  range.selectNodeContents(mint)
  selection.removeAllRanges()
  selection.addRange(range)
  $('mintStatus').textContent='Address selected. Use your device’s Copy command.'
 }
 copyTimer=setTimeout(()=>{label.textContent='Copy';$('mintStatus').textContent=''},3200)
}
function route(){
 const [page,section]=location.hash.slice(1).split('?')[0].split('/')
 const routes={token:'token',console:'desk',connect:'desk',docs:'manual',playground:'workspace',challenge:'proofs',proofs:'proofs'}
 const target=Object.hasOwn(routes,page)?routes[page]:'home'
 if(document.body.classList.contains('expanded'))$('expand').click()
 for(const el of document.querySelectorAll('main'))el.hidden=el.id!==target
 document.body.dataset.page=target
 menu(false)
 for(const a of $('nav').children)a.classList.toggle('active',a.hash==='#'+(page==='challenge'?'proofs':page||'home'))
 let title={token:'Paradigm Token',home:'The root layer for AI agents',desk:'Agent console',workspace:'Policy Lab',proofs:'Proofs in Lean 4'}[target]
 if(target==='manual'){
  const key=keys.includes(section)?section:keys[0],index=keys.indexOf(key),next=keys[index+1]
  title=docs[key][0]
  $('search').value='';chapterList(key)
  $('chapter').innerHTML='<div class="edition">Paradigm documentation</div><h2>'+title+'</h2>'+docs[key][1]+'<a class="next" href="'+(next?'#docs/'+next:'#playground')+'">'+(next?'Next chapter · '+docs[next][0]:'Open Policy Lab')+'</a>'
  $('chapters').querySelector('.active').scrollIntoView({block:'nearest',inline:'nearest'})
 }
 if(page==='playground'){
  if(section==='lean'){load('vault.pdm');mode('lean')}
  else if(Object.hasOwn(examples,section+'.pdm'))load(section+'.pdm')
 }
 document.title=target==='token'?title:'Paradigm — '+title
 if(page==='sdk'||page==='language'||page==='challenge')$(page).scrollIntoView()
 else window.scrollTo(0,0)
 window.dispatchEvent(new Event('scenechange'))
}
load('vault.pdm');window.onhashchange=route;route()


