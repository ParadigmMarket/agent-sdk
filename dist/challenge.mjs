import {MAX,guard,guardRust,guardLean} from './targets.mjs'
import {examples} from './examples.mjs'
import {compile,verify,run} from './paradigm.mjs'
const $=id=>document.getElementById(id)
const fields=['spent64','amount64','cap64'].map($)
function calc(notify=true){
 $('replayValue').hidden=true
 try{
  const params=fields.map(el=>{
    if(!/^\d{1,20}$/.test(el.value))throw Error('Use integers between 0 and '+MAX+'.')
    return BigInt(el.value)
  })
  const {sum,wrapped,reference,naive,fixed}=guard(...params)
  $('wresult').innerHTML='<div>Exact sum <b>'+sum+'</b></div><div>u64 wrapping sum <b>'+wrapped+'</b></div><div>Wrapping decision <b class="'+(naive!==reference?'bad':'')+'">'+(naive?'Allow':'Reject')+'</b></div><div>Guarded decision <b>'+(fixed?'Allow':'Reject')+'</b></div><div class="outcome '+(naive!==reference?'bad':'')+'">'+(naive!==reference?'Counterexample found. Wrapping changes the decision.':'Both expressions agree on this input.')+'</div>'
  $('replayLink').disabled=false; if(notify)window.dispatchEvent(new CustomEvent('verified',{detail:{label:'',ok:naive===reference}}))
 }catch(e){$('replayLink').disabled=true;$('wresult').textContent=e.message}
}
fields.forEach(el=>el.oninput=calc)
for(let b of document.querySelectorAll('[data-case]')) b.onclick=()=>{
 const vs=[[MAX,1n,MAX],[80n,20n,100n],[80n,40n,100n],[MAX,0n,0n]][+b.dataset.case]
 fields.forEach((e,i)=>e.value=String(vs[i]));calc()
}
function inspect(src){const pre=$('guardView');pre.hidden=!pre.hidden&&pre.textContent===src;pre.textContent=src}
$('proof64').onclick=()=>inspect(guardLean)
$('rust64').onclick=()=>inspect(guardRust)
$('runComparison').onclick=()=>{
 const vault=compile(examples['vault.pdm']),reset=compile(examples['reset.pdm'])
 const counts=[0,0,0]
 let n=0
 for(let amount=0;amount<=100;amount++)for(let spent=0;spent<=100;spent++){
  const input={amount,spent},[original,repaired]=run(vault,input),broken=run(reset,input)[1]
  const expected=guard(BigInt(spent),BigInt(amount),100n).reference
  for(const [i,r] of [original,broken,repaired].entries())if(r.result!==expected)counts[i]++
  n++
 }
 $('traceResult').innerHTML=['Original','Broken rewrite','Repair'].map((name,i)=>'<div class="phase">'+name+'<span class="push"></span><strong class="'+(counts[i]?'bad':'')+'">'+counts[i].toLocaleString('en-US')+' mismatches</strong></div>').join('')+'<p class="muted">'+(n*3).toLocaleString('en-US')+' decisions checked in your browser against exact sums.</p>'
}
$('bench').onclick=async()=>{
 const src=$('src').value
 try{
 const p=compile(src)
 if(!verify(p).accepted)throw Error('Benchmark requires an accepted program.')
 $('bench').disabled=true
 $('resultInfo').textContent='Measuring verification…'
 const times=[]
 for(let i=0;i<11;i++){
  await new Promise(resolve=>setTimeout(resolve,0))
  const t=performance.now();verify(p);times.push(performance.now()-t)
 }
 if(src!==$('src').value)throw Error('Source changed. Benchmark again.')
 const median=times.sort((a,b)=>a-b)[5]
 $('resultInfo').textContent=p.name+' · '+(median===0?'below clock resolution':median.toFixed(2)+' ms')+' median · 11 local verification runs · '+p.work.toLocaleString('en-US')+' scheduled VM instructions per run'
 }catch(e){$('resultInfo').textContent=e.message}
 finally{$('bench').disabled=false}
}
$('src').addEventListener('input',()=>$('resultInfo').textContent='')
for(const id of ['example','reset','evolve'])$(id).addEventListener(id==='example'?'change':'click',()=>$('resultInfo').textContent='')
function replay(){
 const m=/^#challenge\?(\d{1,20}),(\d{1,20}),(\d{1,20})$/.exec(location.hash)
 if(m)fields.forEach((el,i)=>el.value=m[i+1])
 calc(false)
}
$('replayLink').onclick=async()=>{
 const url=new URL(location.href);url.search='';url.hash='challenge?'+fields.map(el=>el.value).join(',')
 const text=url.href
 try{await navigator.clipboard.writeText(text);$('replayLink').textContent='Replay link copied';setTimeout(()=>$('replayLink').textContent='Copy replay link ↗',2000)}
 catch{const el=$('replayValue');el.hidden=false;el.value=text;el.select()}
}
replay();addEventListener('hashchange',replay)
