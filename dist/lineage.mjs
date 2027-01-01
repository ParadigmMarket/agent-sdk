import {compile,verify} from './paradigm.mjs'
import {examples} from './examples.mjs'
const get=s=>document.getElementById(s)
const buttons=Array.from(document.querySelectorAll('[data-phase]'))
const root=examples['vault.pdm'].split('gen 2')[0]
const sequence=[root,examples['reset.pdm'],root+'gen 2 { return amount <= cap - spent }']
let timer
function selectPhase(index){
 get('explanation').textContent=[
 'A vault allows a payment only if the total stays within its cap. The first generation makes that rule permanent.',
 'This rewrite ignores earlier spending. With 80 already spent, a payment of 40 slips past a cap of 100.',
 'Subtract earlier spending from the cap first. The new code satisfies the original rule for every input in range.'
 ][index]
 const program=compile(sequence[index]),report=verify(program),current=report.rows.at(-1)
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
 get('expression').textContent=program.gens.at(-1).body.text.slice(1,-1)
 get('total').textContent=current.failed?current.failed.toLocaleString('en-US')+' violations':report.domain.toLocaleString('en-US')+' passed'
 get('lineage').classList.toggle('invalid',!report.accepted)
 window.dispatchEvent(new CustomEvent('phase',{detail:{index,ok:report.accepted}}))
}
function stop(){
 clearTimeout(timer)
 get('watch').innerHTML='<svg><use href="#run"/></svg>Replay evolution'
}
buttons.forEach((button,i)=>button.onclick=()=>{stop();selectPhase(i)})
get('watch').onclick=()=>{
 stop();let i=0
 const advance=()=>{
   selectPhase(i)
   if(i===2){stop();return}
   get('watch').innerHTML='<svg><use href="#restart"/></svg>Replaying 0'+(i+1)+' / 03'
   i++;timer=setTimeout(advance,2400)
 }
 advance()
}
get('growth').addEventListener('input',stop)
get('center').addEventListener('click',()=>{stop();selectPhase(2)})
get('viewReference').onclick=async()=>{
 const panel=get('leanView')
 panel.hidden=!panel.hidden
 get('viewReference').textContent=panel.hidden?'Read Lean reference':'Close reference'
 if(panel.hidden||panel.textContent)return
 try{
   const res=await fetch('Reference.lean')
   if(!res.ok)throw Error()
   panel.textContent=await res.text()
 }catch{panel.textContent='Unable to load the reference file.'}
}
selectPhase(0)
