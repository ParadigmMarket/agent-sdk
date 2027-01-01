export const endpoint='https://paradigm.market/v1/root.mjs'
export const formats={
  browser:'JavaScript',openai:'OpenAI',anthropic:'Claude',mcp:'MCP'
}
export function starter({name,budget,allow},target='browser',ancestors=[]) {
  const mcp=target==='mcp'
  const imports=mcp?'createRoot, memoryTools, serve':'createRoot, memoryTools'
  let previous='root'
  const chain=[...ancestors,{name,budget,allow}].map((spec,i)=>{
    const local=i===ancestors.length?'agent':'parent'+i
    const declaration=`const ${local} = ${previous}.delegate({
  name: '${spec.name}',
  budget: ${spec.budget},
  allow: ${JSON.stringify(spec.allow)}
})`
    previous=local
    return declaration
  }).join('\n')
  const start=`import { ${imports} } from '${target==='browser'?endpoint:'./root.mjs'}'

const root = createRoot({ budget: 100, tools: memoryTools() })
${chain}`
  if (mcp) return start+'\n\nawait serve(agent)'
  const args=allow[0]==='recall'?{query:'agent'}:{text:'Hello from my agent'}
  if (target==='browser') return start+`

const result = await agent.dispatch({
  id: 'example-1',
  name: '${allow[0]}',
  arguments: ${JSON.stringify(args)}
})
console.log(result, root.receipts())`
  if (target==='openai') return start+`

// Supply tools to your Responses API request.
export const tools = agent.definitions('openai')
export async function onCall(call) {
  // Pass one function_call item from response.output.
  const result = await agent.dispatch(call)
  return {
    type: 'function_call_output',
    call_id: call.call_id,
    output: JSON.stringify(result)
  }
}`
  return start+`

// Supply tools to your Messages API request.
export const tools = agent.definitions('anthropic')
export async function onCall(block) {
  // Pass one tool_use block from message.content.
  const result = await agent.dispatch(block)
  return {
    type: 'tool_result',
    tool_use_id: block.id,
    is_error: !result.ok,
    content: JSON.stringify(result)
  }
}`
}
export const serverConfig=JSON.stringify({mcpServers:{paradigm:{command:'node',args:['/absolute/path/to/agent.mjs']}}},null,2)
export const getModule='curl -fsSLo root.mjs '+endpoint

