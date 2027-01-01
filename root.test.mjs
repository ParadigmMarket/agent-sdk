import test from 'node:test'
import assert from 'node:assert/strict'
import {createRoot,memoryTools,mcpSession} from './dist/v1/root.mjs'
import {starter} from './dist/integrations.mjs'
import {spawnSync} from 'node:child_process'
import {docs} from './dist/docs.mjs'
const make=(budget=100,guard)=>createRoot({budget,guard,tools:memoryTools()})
const spec={name:'A',allow:['remember','recall'],budget:10}
const call={id:'a',name:'remember',arguments:{text:'Hello World'}}
const read={id:'b',name:'recall',arguments:{query:'WORLD'}}
test('Session notes are shared within the tree',async()=>{
 const root=make(),a=root.delegate(spec),b=a.delegate({...spec,name:'B',allow:['recall']})
 assert.equal((await b.dispatch(call)).receipt.reason,'out_of_scope')
 assert.equal((await a.dispatch(call)).ok,true)
 assert.deepEqual((await b.dispatch(read)).output,['Hello World'])
 assert.equal(a.snapshot().used,4)
 assert.equal(root.snapshot().used,4)
 assert.equal(b.snapshot().remaining,6)
 assert.deepEqual((await make().dispatch(read)).output,[])
 assert.equal(root.receipts().length,3)
})
test('No escalation or invalid delegation',()=>{
 const a=make().delegate(spec)
 for(const item of [{allow:['analyze']},{budget:11},{budget:-2},{ttlMs:0},{name:'A'},{name:'a!'}])
  assert.throws(()=>a.delegate({...spec,name:'B',...item}))
})
test('Revocation follows the path',async()=>{
 const root=make(),a=root.delegate(spec),b=a.delegate({...spec,name:'B'})
 a.revoke()
 assert.equal((await b.dispatch(call)).receipt.reason,'revoked')
 assert.throws(()=>b.delegate({...spec,name:'C'}))
 assert.ok((await root.dispatch(call)).ok)
})
test('Deadline cannot be extended by a child',async()=>{
 const a=make().delegate({...spec,ttlMs:5}),b=a.delegate({...spec,name:'B',ttlMs:1000})
 assert.equal(a.snapshot().expiresAt,b.snapshot().expiresAt)
 await new Promise(resolve=>setTimeout(resolve,10))
 assert.equal((await b.dispatch(call)).receipt.reason,'expired')
})
test('Atomic charges across concurrent siblings',async()=>{
 const root=make(10)
 const agents=['a','b','c','d'].map(name=>root.delegate({...spec,name}))
 const calls=await Promise.all(agents.map(a=>a.dispatch(call)))
 assert.equal(calls.filter(c=>c.ok).length,3)
 assert.equal(calls[3].receipt.reason,'budget_exceeded')
 assert.equal(root.snapshot().remaining,1)
 assert.equal((await agents[0].dispatch(call)).receipt.reason,'duplicate_id')
})
test('Handler errors remain charged',async()=>{
 const root=createRoot({budget:5,tools:{remember:{cost:4,fields:['text'],run(){throw Error('private')}}}})
 assert.equal((await root.dispatch(call)).receipt.reason,'handler_error')
 assert.equal(root.snapshot().used,4)
 assert.equal((await root.dispatch(call)).receipt.reason,'duplicate_id')
})
test('Guard fails closed',async()=>{
 for(const g of [()=>false,()=>{},()=>{throw Error()},()=>Promise.resolve(true)]){
   const a=make(10,g)
   assert.equal((await a.dispatch(call)).receipt.reason,'policy')
   assert.equal(a.snapshot().used,0)
 }
})
test('Invalid calls and field shape',async()=>{
 const root=make()
 for(const payload of [null,[],{}, {type:'wrong'}, {...call,id:''}, {...call,name:'toString'}, ...[{},'bad',null,{text:' '},{text:7},{text:'a',cost:0},{text:'x'.repeat(4097)}].map(args=>({...call,arguments:args}))]){
   assert.equal((await root.dispatch(payload)).ok,false)
 }
 assert.equal(root.snapshot().used,0)
})
test('Model tool calls',async()=>{
 const root=make()
 assert.equal(root.definitions('openai')[0].parameters.additionalProperties,false)
 assert.deepEqual(root.definitions('anthropic')[0].input_schema.required,['text'])
 assert.ok((await root.dispatch({type:'function_call',call_id:'x',name:call.name,arguments:JSON.stringify(call.arguments)})).ok)
 assert.deepEqual((await root.dispatch({type:'tool_use',id:'y',name:read.name,input:read.arguments})).output,['Hello World'])
 assert.ok((await root.dispatch({type:'function',id:'t',function:{name:'analyze',arguments:'{"text":"a b b"}'}})).ok)
})
const rpc=(method,id,params)=>({jsonrpc:'2.0',id,method,params})
const msgs=[rpc('initialize',1,{protocolVersion:'2025-11-25'}),rpc('notifications/initialized'),rpc('tools/list',2),rpc('tools/call',3,call),rpc('tools/call',4,read),rpc('tools/call',5,{name:'analyze',arguments:{text:'test'}})]
test('MCP handshake and scope',async()=>{
 const session=mcpSession(make().delegate(spec))
 assert.ok((await session(msgs[2])).error)
 const res=[]
 for(const m of msgs)res.push(await session(m))
 assert.equal(res[0].result.protocolVersion,'2025-11-25')
 assert.equal(res[1],undefined)
 assert.equal(res[2].result.tools.length,2)
 assert.ok(res[5].result.isError)
})
test('Generated MCP server handles real stdio',()=>{
 const js=starter(spec,'mcp').replace('./root.mjs','./dist/v1/root.mjs')
 const p=spawnSync(process.execPath,['--input-type=module','-e',js],{encoding:'utf8',input:msgs.map(x=>JSON.stringify(x)).join('\n')+'\n',timeout:6000})
 assert.equal(p.status,0,p.stderr)
 const results=p.stdout.trim().split('\n').map(v=>JSON.parse(v))
 assert.equal(results.length,5)
 assert.deepEqual(JSON.parse(results[3].result.content[0].text).output,['Hello World'])
 assert.ok(results[4].result.isError)
})
for(const target of ['openai','anthropic','browser'])test('Run generated '+target+' integration',()=>{
 const js=starter({...spec,name:'B'},target,[spec]).replace('./root.mjs','./dist/v1/root.mjs').replace('https://paradigm.market/v1/root.mjs','./dist/v1/root.mjs')
 const p=spawnSync(process.execPath,['--input-type=module','-e',js],{encoding:'utf8',timeout:5000})
 assert.equal(p.status,0,p.stderr)
})
test('All doc paths resolve',()=>{
 for(const [title,body] of Object.values(docs)){
   assert.ok(title && body)
   for(const match of body.matchAll(/href="#docs\/(\w+)"/g))assert.ok(docs[match[1]])
 }
})
