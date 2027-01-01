// Paradigm Agent SDK 1.0.0. The host owns the root and trusted tool handlers.
// Model output is untrusted data. Never evaluate it or hand a model the root.
export const version = '1.0.0'
const valid = s => typeof s === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(s)
const positive = n => Number.isSafeInteger(n) && n > 0
const record = v => typeof v === 'object' && v !== null && !Array.isArray(v)
function requireThat(condition, message) { if (!condition) throw new TypeError(message) }

export function createRoot({budget, tools, guard}) {
  requireThat(positive(budget) && record(tools), 'Supply a positive budget and tools')
  requireThat(guard === undefined || typeof guard === 'function', 'Invalid guard')
  const registry = new Map(), history = [], names = new Set()
  let sequence = 0
  for (const [name, spec] of Object.entries(tools)) {
    const {cost, run, fields = [], description = name} = spec
    requireThat(valid(name) && positive(cost) && typeof run === 'function' &&
      typeof description === 'string' && Array.isArray(fields) &&
      fields.every(valid) && new Set(fields).size === fields.length, 'Invalid tool: ' + name)
    registry.set(name, {cost, run, description, fields:[...fields]})
  }
  function branch(name, budget, allow, deadline, parents) {
    const node = {name, budget, used:0, revoked:false, deadline}
    const path = [...parents, node], seen = new Set()
    const inactive = () => path.some(n => n.revoked) ? 'revoked' :
      Date.now() >= deadline ? 'expired' : null
    const available = () => Math.min(...path.map(n => n.budget-n.used))
    const snapshot = () => ({name, path:path.map(n => n.name), budget, used:node.used,
      remaining:inactive()?0:available(), allow:[...allow], expiresAt:Number.isFinite(deadline)?deadline:null,
      state:inactive() || (available() ? 'active' : 'exhausted')})
    function delegate({name:child, budget:limit, allow:scope, ttlMs}) {
      requireThat(!inactive() && path.length < 16, 'Branch inactive or too deep')
      requireThat(valid(child) && !names.has(child), 'Use a unique agent name')
      requireThat(positive(limit) && limit <= available(), 'Budget exceeds available credits')
      requireThat(Array.isArray(scope) && scope.length && scope.every(key => allow.has(key)), 'Scope exceeds parent')
      requireThat(ttlMs === undefined || (positive(ttlMs) && ttlMs <= 31536000000), 'Invalid lifetime')
      names.add(child)
      return branch(child,limit,new Set(scope),ttlMs ? Math.min(deadline, Date.now()+ttlMs) : deadline,path)
    }
    function definitions(format='mcp') {
      requireThat(['mcp','openai','anthropic'].includes(format), 'Unknown tool format')
      return [...allow].map(name => {
        const {description,fields} = registry.get(name)
        const schema = {type:'object',properties:Object.fromEntries(fields.map(k=>[k,{type:'string'}])),
          required:[...fields], additionalProperties:false}
        if (format==='openai') return {type:'function',name,description,parameters:schema,strict:true}
        if (format==='anthropic') return {name,description,input_schema:schema}
        return {name,description,inputSchema:schema}
      })
    }
    async function dispatch(request) {
      let tool, args, id
      const seq=++sequence
      function finish(status,reason,cost=0,output) {
        const receipt=Object.freeze({seq, agent:name, tool:valid(tool)?tool:null, status,reason,
          cost, remaining:snapshot().remaining, time:Date.now()})
        history.push(receipt)
        if(history.length>1000)history.shift()
        return {ok:status==='allowed',receipt,output}
      }
      const deny=reason=>finish('denied',reason)
      try {
        const req=structuredClone(request)
        if(!record(req))return deny('invalid_request')
        if(req.type==='function_call') {tool=req.name;args=req.arguments;id=req.call_id}
        else if(req.type==='function') {tool=req.function.name;args=req.function.arguments;id=req.id}
        else if(req.type==='tool_use') {tool=req.name;args=req.input;id=req.id}
        else if(req.type===undefined) {tool=req.name;args=req.arguments;id=req.id}
        else return deny('invalid_request')
        if(typeof args==='string') {
          if(args.length>65536)return deny('invalid_arguments')
          args=JSON.parse(args)
        }
      } catch {return deny('invalid_request')}
      if(inactive())return deny(inactive())
      if(!allow.has(tool))return deny('out_of_scope')
      const {fields,run,cost}=registry.get(tool)
      if(!record(args)||Object.keys(args).length!==fields.length||
        fields.some(k=>!Object.hasOwn(args,k)||typeof args[k]!=='string'||args[k].length>4096||!args[k].trim()))
        return deny('invalid_arguments')
      if(typeof id!=='string'||!id.trim()||id.length>256)return deny('invalid_id')
      if(seen.has(id))return deny('duplicate_id')
      if(guard) {
        try {if(guard({agent:snapshot(),tool,cost,args:Object.freeze(args)})!==true)return deny('policy')}
        catch {return deny('policy')}
      }
      // Check and charge every ancestor synchronously, before invoking the tool.
      if(inactive())return deny(inactive())
      if(seen.has(id))return deny('duplicate_id')
      if(cost>available())return deny('budget_exceeded')
      seen.add(id)
      for(const n of path)n.used+=cost
      try {return finish('allowed','executed',cost,await run(args,{name,id}))}
      catch {return finish('failed','handler_error',cost)}
    }
    return Object.freeze({snapshot, delegate, dispatch, definitions, revoke(){node.revoked=true},
      ...(parents.length ? {} : {receipts:()=>history.slice()})})
  }
  names.add('root')
  return branch('root',budget,new Set(registry.keys()),Infinity,[])
}

// One memory store per toolkit. Pass distinct toolkits to isolate namespaces.
export function memoryTools() {
  const notes=[]
  return {
    remember:{cost:3, description:'Store a note in this session', fields:['text'],
      run({text}){notes.push(text);return {saved:notes.length}}},
    recall:{cost:1, description:'Find session notes containing a phrase', fields:['query'],
      run({query}){return notes.filter(v=>v.toLowerCase().includes(query.toLowerCase())).slice(-10)}},
    analyze:{cost:2, description:'Count words, distinct words and characters',fields:['text'],
      run({text}){const words=text.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]
        return {words:words.length,unique:new Set(words).size,characters:[...text].length}}}
  }
}

// Minimal MCP stdio server. Only the tools capability is advertised.
export function mcpSession(agent) {
  let phase='start'
  const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05']
  return async req=>{
    const {id,method,params}=req??{}
    const error=(code,message)=>({jsonrpc:'2.0',id:id??null,error:{code,message}})
    const reply=result=>({jsonrpc:'2.0',id,result})
    if(req?.jsonrpc!=='2.0'||typeof method!=='string')return error(-32600,'Invalid request')
    if(id===undefined){
      if(method==='notifications/initialized'&&phase==='negotiated')phase='ready'
      return
    }
    if(typeof id!=='string'&&!Number.isSafeInteger(id))return error(-32600,'Invalid id')
    if(method==='ping')return reply({})
    if(method==='initialize' && phase==='start'){
      if(typeof params?.protocolVersion!=='string')return error(-32602,'Missing protocol version')
      phase='negotiated'
      return reply({protocolVersion:versions.includes(params.protocolVersion)?params.protocolVersion:versions[0],
        capabilities:{tools:{}},serverInfo:{name:'paradigm-root',version}})
    }
    if(phase!=='ready')return error(-32002,'Session not initialized')
    if(method==='tools/list')return reply({tools:agent.definitions()})
    if(method!=='tools/call')return error(-32601,'Method not found')
    if(!valid(params?.name))return error(-32602,'Missing or invalid tool name')
    const result=await agent.dispatch({id:JSON.stringify(id),name:params.name,arguments:params.arguments??{}})
    return reply({isError:!result.ok,content:[{type:'text',text:JSON.stringify(result)}]})
  }
}

export async function serve(agent) {
  const {createInterface}=await import('node:readline')
  const handle=mcpSession(agent)
  for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
    let message
    try{message=JSON.parse(line)}
    catch{process.stdout.write('{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}\n');continue}
    const response=await handle(message)
    if(response)process.stdout.write(JSON.stringify(response)+'\n')
  }
}
