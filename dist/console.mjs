import {createRoot,memoryTools} from './v1/root.mjs'
import {walkthrough} from './demo.mjs'
import {starter,formats,serverConfig,getModule} from './integrations.mjs'
import {compile,verify,run} from './paradigm.mjs'
import {examples} from './examples.mjs'
const $=id=>document.getElementById(id)
const dialog=$('connectForm'),form=$('agentForm'),fields=form.elements
const pick=(node,active)=>node.setAttribute('aria-pressed',String(active))
const el=(tag,text)=>{const x=document.createElement(tag);x.textContent=text;return x}
const format=v=>JSON.stringify(v,null,2)
const features=[
  ['root.delegate({ name: "scout", allow: ["recall"], budget: 10 })','Scout can search the shared notes. It cannot write to them or give another agent write access.'],
  ['await scout.dispatch(call)','Every call spends credits from its branch and the root. Two agents can share a pool without doubling it.'],
  ['scout.revoke()','Stop new calls from Scout and every agent below it. Other branches keep working.']
]
function feature(i){
  document.querySelectorAll('[data-focus]').forEach(b=>pick(b,+b.dataset.focus===i))
  $('rootLine').textContent=features[i][0];$('rootCaption').textContent=features[i][1]
  window.dispatchEvent(new CustomEvent('verified',{detail:{ok:i!==2}}))
}
document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>feature(+b.dataset.focus))
feature(0)
let root,agents,selected,tools,index,issuer,mode='browser',drafts
const vault=compile(examples['vault.pdm'])
if(!verify(vault).accepted)throw Error('Vault policy failed verification')
function restart(){
  tools=memoryTools()
  root=createRoot({budget:100,tools,guard:({cost})=>{
    const check=run(vault,{spent:root.snapshot().used,amount:cost}).at(-1)
    return check.passed && check.result
  }})
  const scout=root.delegate({name:'Scout',budget:30,allow:['analyze','recall','remember']})
  agents=new Map([['root',root],['Scout',scout]])
  index=0;drafts=new Map()
  choose(scout)
}
async function copy(button,text){
  const original=button.innerText
  try {await navigator.clipboard.writeText(text);button.textContent='Copied'}
  catch {const box=$('reportText');$('reportDialog').querySelector('h3').textContent='Select and copy';box.textContent=text;$('reportDialog').showModal()
    const r=document.createRange();r.selectNodeContents(box);const s=getSelection();s.removeAllRanges();s.addRange(r)}
  setTimeout(()=>button.textContent=original,1500)
}
let toolName,raw=false,edited=false
function payload(){
  return {id:'call-'+(++index),name:toolName,arguments:{[tools[toolName].fields[0]]:$('payload').value}}
}
function sync(){edited=false;$('request').value=format(payload())}
function example(name,value){
  toolName=name
  $('payload').value=value??(name==='recall'?'agent':'One root connects many agents.')
  $('payloadLabel').textContent={remember:'Note to save in shared memory',recall:'Search shared notes',analyze:'Text to analyze'}[name]
  sync()
  for(const b of document.querySelectorAll('[data-call]')){
    const key=b.dataset.call
    pick(b,key===name)
    const active=selected.snapshot().allow.includes(key)
    b.replaceChildren(key[0].toUpperCase()+key.slice(1),el('small',active?tools[key].cost+' cr':'restricted'))
  }
}
function choose(agent){
  if(selected && agents.get(selected.snapshot().name)===selected)
    drafts.set(selected,{name:toolName,text:$('payload').value,json:$('request').value,edited,raw})
  selected=agent
  $('reply').replaceChildren()
  const draft=drafts.get(agent),scope=agent.snapshot().allow
  example(draft?.name??(scope.includes('remember')?'remember':scope[0]),draft?.text)
  if(draft?.edited){$('request').value=draft.json;$('request').oninput()}
  tab(false,draft?.raw??false);refresh()
}
function refresh(){
  const balance=root.snapshot().remaining,s=selected.snapshot()
  $('balance').textContent=balance+' / 100';$('meter').value=balance
  const list=$('branches');list.replaceChildren()
  const draw=(a,level)=>{
    const v=a.snapshot(),btn=el('button','')
    btn.style.paddingLeft=10+Math.min(level,5)*13+'px'
    const title=el('span',v.name)
    btn.append(title,el('small',v.state==='active'?v.remaining+' cr':v.state))
    pick(btn,a===selected);btn.onclick=()=>choose(a)
    list.append(btn)
    for(const other of agents.values())if(other.snapshot().path.at(-2)===v.name)draw(other,level+1)
  }
  draw(root,0)
  $('who').textContent=s.path.join(' / ')
  $('scopeText').textContent=(s.state==='active'?s.remaining+' credits available':s.state)+' · '+s.allow.join(' · ')
  $('revoke').hidden=selected===root||s.state==='revoked'
  $('branchNew').disabled=!s.remaining||s.path.length>=16
  $('pluginTab').hidden=selected===root
  const log=$('log'),entries=root.receipts().reverse()
  log.replaceChildren();$('copyLog').disabled=!entries.length
  if(!entries.length)log.append(el('p','Run a tool call to see its decision and cost.'))
  for(const r of entries){
    const row=el('div','');row.className='logRow '+r.status
    row.append(el('small','#'+r.seq),el('span',r.agent),el('span',r.tool||'—'),el('strong',r.status),el('span',r.reason),el('span',r.cost+' cr'))
    log.append(row)
  }
}
function tab(code,json=raw){
  raw=json
  pick($('pluginTab'),code);pick($('callTab'),!code&&!raw);pick($('rawTab'),!code&&raw)
  $('simple').hidden=raw;$('request').hidden=!raw
  if(!code)document.querySelectorAll('[data-call]').forEach(b=>pick(b,(!raw||!edited)&&toolName===b.dataset.call))
  $('callPanel').hidden=code;$('pluginPanel').hidden=!code
  if(code)renderCode()
}
function snippet(title,txt){
  const bar=el('div',''),btn=el('button','Copy')
  bar.className='panelTitle';btn.onclick=()=>copy(btn,txt)
  bar.append(el('span',title),btn)
  $('snippets').append(bar,el('pre',txt))
}
function renderCode(){
  const info=selected.snapshot()
  const ancestors=info.path.slice(1,-1).map(name=>agents.get(name).snapshot())
  $('integrationGuide').href=mode==='mcp'?'#docs/mcp':mode==='browser'?'#docs/quickstart':'#docs/adapters'
  $('snippets').replaceChildren()
  for(const b of $('formats').children)pick(b,b.dataset.format===mode)
  $('steps').textContent=mode==='browser'?'Paste in a browser module. Replace the example call with your agent’s tool request.':
    mode==='mcp'?'Use Node 22+. Save the module and agent.mjs together. Set the absolute path in your MCP client and restart it.':
    'Use Node 22+. Save the module and agent.mjs together. Pass tools to your model and send each tool request to onCall.'
  if(mode!=='browser')snippet('1 · Terminal',getModule)
  snippet(mode==='browser'?'Browser module':'2 · agent.mjs',starter(info,mode,ancestors))
  if(mode==='mcp')snippet('3 · MCP client config',serverConfig)
  $('snippets').append(el('p','This starts a fresh root in your app. Session notes, usage and revocations stay in this tab.'))
}
function start(parent){
  issuer=parent
  const s=issuer.snapshot()
  form.reset();$('formError').textContent=''
  $('context').textContent='Parent / '+s.name
  $('formTitle').textContent=issuer===root?'Connect agent':'Delegate tools'
  $('formInfo').textContent='Choose a scope for a local test and get matching code for your agent. Credits count tool use and have no cash value.'
  let n=agents.size
  while(agents.has('agent-'+n))n++
  fields.agentName.value='agent-'+n
  fields.limit.max=s.remaining
  fields.limit.value=Math.min(20,s.remaining)
  fields.provider.value=mode
  $('grants').replaceChildren()
  for(const key of s.allow){
    const label=el('label',''),input=document.createElement('input')
    input.type='checkbox';input.checked=true;input.value=key;input.name='tool'
    label.append(input,el('span',key),el('small',tools[key].cost+' cr'))
    $('grants').append(label)
  }
  form.querySelector('[type=submit]').disabled=!s.remaining
  if(!s.remaining)$('formError').textContent='Budget exhausted. Reset the console to start a new session.'
  dialog.showModal();fields.agentName.select()
}
const tourSteps=[
  ['Scout saves a note.','Scout can read and write. Saving one note uses three of its 30 credits. The same three count toward the root limit.','Read as Reader'],
  ['Reader finds it.','Scout gave Reader five credits and search access. This one-credit search counts against all three limits.','Try to write'],
  ['A write is blocked.','Reader tries to save a cancellation. Only search was delegated, so the SDK blocks the write before it reaches the tool.','Revoke Scout & retry'],
  ['The branch goes quiet.','Scout is revoked. Reader repeats the same search, but its access ended with Scout’s. The root still has 96 credits.','']
]
for(const [i,[title]] of tourSteps.entries()){
  const button=el('button','0'+(i+1))
  button.setAttribute('aria-label','Step '+(i+1)+'. '+title)
  button.onclick=()=>showStep(i+1);$('tourSteps').append(button)
}
let replay=0
async function showStep(step){
  const ticket=++replay
  const {branches,result,receipts,note}=await walkthrough(step)
  if(ticket!==replay)return
  const [title,body,next]=tourSteps[step-1],r=result.receipt
  $('tourTitle').textContent=title;$('tourBody').textContent=body
  $('tourDecision').className=r.status
  $('tourDecision').replaceChildren(el('span',r.agent+'.'+r.tool+'()'),el('strong',r.status),el('span',r.cost+' cr'))
  $('tourNote').textContent=result.ok?'“'+(step===1?note:result.output[0])+'”':r.reason.replaceAll('_',' ')
  $('tourTree').replaceChildren()
  for(const [i,node] of branches.entries()){
    const row=el('div','')
    row.className=node.state+(node.name===r.agent?' current':'')
    const name=el('span',i?node.name:'Root')
    name.append(el('small',['Shared budget','Read & write','Read only'][i]))
    row.append(name,el('output',node.state==='revoked'?'Revoked':node.remaining+' / '+node.budget+' cr'))
    $('tourTree').append(row)
  }
  for(const [i,b] of [...$('tourSteps').children].entries())pick(b,i+1===step)
  $('tourTrace').textContent=format(receipts)
  $('tourNext').textContent=next;$('tourNext').hidden=!next;$('tourDone').hidden=!!next
  $('tourNext').onclick=()=>showStep(step+1)
  if(!next)$('tourDone').focus({preventScroll:true})
}
function onRoute(){
  const demo=location.hash==='#console/demo'
  $('tour').hidden=!demo;$('workbench').hidden=demo;$('fresh').hidden=demo
  document.querySelector('.deskHint').hidden=demo
  if(demo){$('tour').querySelector('details').open=false;showStep(1)}
  if(location.hash==='#connect'){if(!dialog.open)start(root)}
  else if(dialog.open)dialog.close()
}
dialog.onclose=()=>{if(location.hash==='#connect')location.hash='console'}
$('dismiss').onclick=()=>dialog.close()
form.onsubmit=e=>{
  e.preventDefault()
  try{
    const name=fields.agentName.value,allow=new FormData(form).getAll('tool')
    if(!allow.length)throw Error('Choose at least one tool.')
    const child=issuer.delegate({name,allow,budget:fields.limit.valueAsNumber})
    agents.set(name,child);mode=fields.provider.value;choose(child);tab(true);dialog.close()
  }catch(e){$('formError').textContent=e.message}
}
$('branchNew').onclick=()=>start(selected)
$('revoke').onclick=()=>{
  if(confirm('Revoke this branch and all its children for this session?')){
    selected.revoke();$('reply').replaceChildren();tab(false);refresh()
  }
}
$('fresh').onclick=()=>{if(confirm('Clear all agents, notes and receipts in this tab?'))restart()}
$('copyLog').onclick=()=>copy($('copyLog'),format(root.receipts()))
$('callTab').onclick=()=>tab(false,false);$('rawTab').onclick=()=>tab(false,true);$('pluginTab').onclick=()=>tab(true)
for(const [key,label] of Object.entries(formats)){
  const button=el('button',label);button.dataset.format=key;button.onclick=()=>{mode=key;renderCode()}
  $('formats').append(button)
}
document.querySelectorAll('[data-call]').forEach(b=>b.onclick=()=>{example(b.dataset.call);$('reply').replaceChildren()})
$('request').oninput=()=>{document.querySelectorAll('[data-call]').forEach(b=>pick(b,false));$('reply').replaceChildren()}
$('request').addEventListener('input',()=>{edited=true})
$('payload').oninput=()=>{if(!edited)sync();$('reply').replaceChildren()}
$('sendCall').onclick=async()=>{
  let data
  if(!raw)data=payload()
  else try {data=JSON.parse($('request').value);edited=true}catch{$('reply').textContent='Invalid JSON. Choose a preset or correct the request.';return}
  const result=await selected.dispatch(data),r=result.receipt
  const summary=el('strong',r.status+' · '+r.reason+' · '+r.cost+' cr')
  summary.className=r.status
  $('reply').replaceChildren(summary)
  if(result.ok&&raw)$('reply').append(el('pre',format(result.output)),el('p','Use a new ID for another call, or select a preset above.'))
  else if(result.ok){
    const out=result.output
    const text=r.tool==='remember'?'Note saved. Use Recall to find it.':r.tool==='recall'?
      out.join('\n')||'No matching notes. Try another search.':
      out.words+' words, '+out.unique+' distinct words, '+out.characters+' characters.'
    $('reply').append(el('p',text))
  }else{
    const tip={revoked:'Access ended for this branch. Choose an active agent.',out_of_scope:'This agent lacks permission to use that tool.',duplicate_id:'This call ID was already used. Give the next request a new ID.',invalid_arguments:'Check that all required fields contain text.',budget_exceeded:'This call costs more than the available credits.'}[r.reason]
    if(tip)$('reply').append(el('p',tip))
  }
  refresh()
}
function improveDocs(){
  for(const block of document.querySelectorAll('#chapter pre:not([data-ready])')){
    block.dataset.ready='true'
    const btn=el('button','Copy')
    btn.className='copySnippet'
    btn.onclick=()=>copy(btn,block.textContent)
    const holder=el('div','')
    holder.className='docSnippet'
    block.before(holder);holder.append(btn,block)
  }
}
new MutationObserver(improveDocs).observe($('chapter'),{childList:true})
improveDocs()
restart()
window.addEventListener('hashchange',onRoute);window.addEventListener('DOMContentLoaded',onRoute)
