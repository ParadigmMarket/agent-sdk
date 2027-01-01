import {starter,getModule,serverConfig} from './integrations.mjs'
const sample={name:'Scout',budget:30,allow:['remember','recall','analyze']}
export const sdkDocs={
quickstart:['Agent SDK',`
<p>Paradigm is a JavaScript SDK for connecting AI agents to tools. Your app creates a root, registers functions and grants each agent a subset of those functions. Every call passes through the same permission and budget checks.</p>
<h3>Run it in the browser</h3>
<p>The <a href="#console/demo">guided demo</a> runs four SDK calls in isolation. Scout saves a note, then Reader searches it and tries to write. Revoke Scout and see how the next search fails. Select a step to replay through it with fresh state. The demo leaves your console session untouched.</p>
<p>Choose <a href="#connect">Connect agent</a> to configure an integration. Or open the <a href="#console">console</a> and run <b>Remember</b> as Scout. Select <b>Recall</b> and run again. You should find the saved note with 26 of Scout’s 30 credits left. Both calls appear in the receipt log.</p>
<h3>Use it in your application</h3>
<p>Explore the <a href="https://github.com/ParadigmMarket/agent-sdk" target="_blank" rel="noopener">SDK source, examples and tests on GitHub</a>. The standalone module lives in <code>dist/v1/root.mjs</code>.</p>
<p>Paste this into a JavaScript module in a modern browser. The only network request this example needs is the module import. The SDK runs in your process and requires no account.</p>
<pre>${starter(sample)}</pre>
<p>For a Node 22+ project, save the module in your working directory, review it and import from <code>./root.mjs</code> instead. Pin a reviewed copy for production.</p>
<pre>${getModule}</pre>
<p>See <a href="#docs/adapters">OpenAI and Claude</a> for agent loops, <a href="#docs/mcp">MCP</a> for desktop clients and <a href="#docs/tools">custom tools</a> for your own functions.</p>
<h3>Where the work happens</h3>
<p>The web console is a local runtime. Copying a configuration starts a separate session in your application. The site never receives your model keys, hosts an agent or syncs your session. Use your own model client for inference.</p>`],
delegation:['Roots and delegation',`
<p><code>createRoot({ budget, tools, guard? })</code> creates a session with a fixed set of tool names and a positive integer credit ceiling. A credit is a unit of work you define. It has no monetary value.</p>
<pre>const team = root.delegate({
  name: 'Research', budget: 20,
  allow: ['remember', 'recall']
})
const reader = team.delegate({
  name: 'Reader', budget: 5,
  allow: ['recall'], ttlMs: 60_000
})
console.log(reader.snapshot())
team.revoke()</pre>
<p>Names are unique per root, start with an ASCII letter and contain up to 48 letters, digits, underscores or hyphens. A child can only narrow its parent’s permissions. The tree supports 16 levels including the root.</p>
<h3>Shared accounting</h3>
<p>Budgets are ceilings. Creating a child reserves nothing. A call from Reader costing one credit charges Reader, Research and the root one credit each. Remaining capacity is the smallest unused allowance on that path. The SDK charges before it awaits the handler, so two concurrent requests in one runtime cannot spend the last credit twice.</p>
<p><code>ttlMs</code> sets a positive lifetime up to 365 days, capped by the earliest ancestor expiry. Omit it to inherit the parent deadline. Revocation is permanent within a session and stops new calls throughout a branch. It cannot cancel work already running. Failed handlers consume their cost because side effects may have occurred.</p>
<p><code>snapshot()</code> returns name, path, budget, used, remaining, allow, expiresAt and state. Names are local labels. Authenticate the caller in your app and bind its identity to a handle there.</p>`],
tools:['Custom tools',`
<p>Register trusted JavaScript functions at the root. Keep credentials and access to private resources on your server. Let the model supply only the arguments to a specific function.</p>
<pre>import { createRoot } from './root.mjs'

const root = createRoot({
  budget: 25,
  tools: {
    word_count: {
      description: 'Count words in the supplied text',
      cost: 2, fields: ['text'],
      run: ({ text }) =&gt; text.trim().split(/\\s+/).length
    }
  }
})
const agent = root.delegate({
  name: 'editor', allow: ['word_count'], budget: 6
})
await agent.dispatch({
  id: 'job-1', name: 'word_count',
  arguments: { text: 'A small example' }
})</pre>
<p>Each tool needs a positive integer cost and a <code>run(args, { name, id })</code> handler. Handlers can be asynchronous. Return JSON-compatible data for model adapters. Every field must be a nonblank string of up to 4,096 UTF-16 code units. Missing and extra fields are rejected. Validate tool-specific meaning inside your handler.</p>
<h3>Built-in session tools</h3>
<p><code>memoryTools()</code> provides <code>remember({text})</code> for three credits, <code>recall({query})</code> for one and <code>analyze({text})</code> for two. Recall returns the last ten matching notes, ignoring case. Analyze counts words, distinct words and Unicode code points.</p>
<p>All branches under the same toolkit can access the same notes if given the corresponding tool. Treat those notes as untrusted input. Use separate roots and new toolkits for different users.</p>`],
calls:['Calls and receipts',`
<p>Use <code>await agent.dispatch(request)</code>. The Tool call tab generates a fresh ID for every run. To test your own payload or replay a call, choose JSON. It accepts one object at a time. Supply a fresh ID for each intended action.</p>
<pre>{
  "id": "event-031",
  "name": "recall",
  "arguments": { "query": "agent" }
}</pre>
<p>The response contains <code>ok</code>, <code>receipt</code> and, on success, <code>output</code>. Receipts include sequence, agent, tool, decision, reason, cost, remaining credits at completion and a Unix timestamp in milliseconds. The root retains the last 1,000 completed receipts in completion order. Use <code>root.receipts()</code> to inspect them.</p>
<h3>When a call fails</h3>
<p><code>out_of_scope</code> means the branch lacks access. <code>invalid_arguments</code> means the fields did not match. <code>invalid_request</code> indicates an unsupported envelope or malformed JSON arguments. <code>invalid_id</code> means a missing, blank or oversized ID. <code>duplicate_id</code> means an accepted call already used that ID on this branch.</p>
<p><code>revoked</code> and <code>expired</code> are terminal. <code>budget_exceeded</code> means an ancestor or the branch lacks credits. <code>policy</code> means a guard rejected the request. Denials cost zero. A <code>handler_error</code> indicates the tool was invoked and threw. Check external effects before retrying.</p>
<p>IDs are strings up to 256 characters. Duplicate detection lasts for the life of a branch and does not cross restarts or independent workers. Receipts are local records, not signed attestations.</p>`],
adapters:['OpenAI and Claude',`
<p>Keep your existing model client. The SDK translates tool definitions and dispatches the resulting calls. Copy one adapter below into <code>agent.mjs</code> beside <code>root.mjs</code>. Import <code>tools</code> and <code>onCall</code> from your app. Run one root per session.</p>
<h3>OpenAI Responses</h3>
<pre>${starter(sample,'openai')}</pre>
<p>Include <code>tools</code> in the model request. Pass each <code>function_call</code> output item to <code>onCall</code>. Include the returned output items in the next request with the prior conversation context. The SDK also accepts Chat Completions function objects through dispatch, but that API uses a different reply envelope.</p>
<h3>Claude Messages</h3>
<pre>${starter(sample,'anthropic')}</pre>
<p>Include <code>tools</code> in the Messages request. For each <code>tool_use</code> block, pass the complete block to <code>onCall</code>. Collect the results into the next user message immediately after the assistant turn. Set limits on model turns and handle provider errors in your application.</p>
<p>For either provider, keep authentication in your existing server. These adapters do not send prompts or make model requests themselves.</p>`],
mcp:['MCP server',`
<p>Connect a local agent client over standard input and output. The included server exposes tool discovery and calls. It does not open a network port. You need Node 22+ and a client that supports stdio.</p>
<h3>1. Save the SDK</h3><pre>${getModule}</pre>
<h3>2. Create agent.mjs beside root.mjs</h3>
<pre>${starter(sample,'mcp')}</pre>
<h3>3. Configure the client</h3>
<p>Use this example for clients that read <code>mcpServers</code> JSON. Replace the path with the absolute location of your file. On Windows you can use forward slashes. If your client uses a graphical setup, enter node as the command and the absolute path as its argument.</p>
<pre>${serverConfig}</pre>
<p>Restart the client, inspect the three tools and ask your agent to remember a short note. Use recall in the same process. The response contains both the tool output and receipt.</p>
<h3>Transport scope</h3><p>The server handles initialization, ping, tools/list and tools/call over newline-delimited JSON-RPC. It negotiates 2025-11-25, 2025-06-18, 2025-03-26 and 2024-11-05. The process keeps credits and notes in memory until exit. A client restart starts fresh. Use stderr for diagnostics.</p>`],
boundaries:['Policies and limits',`
<p>A synchronous <code>guard({ agent, tool, cost, args })</code> can narrow access. The SDK proceeds only on literal true. Use pure functions with no effects. Here, a branch must have five credits left after a write.</p>
<pre>const root = createRoot({
  budget: 100,
  tools: memoryTools(),
  guard: ({agent, tool, cost}) =&gt;
    tool !== 'remember' || agent.remaining - cost &gt;= 5
})</pre>
<h3>What the console verifies</h3>
<p>The console adds a guard using the <a href="#playground/vault">Vault policy</a>. It checks 10,201 pairs of spent and requested credits across two generations. At dispatch it evaluates the current root spending and tool cost. Changing the policy in the lab does not change a running console session.</p>
<p>The <a href="#proofs">Lean 4 view</a> shows proof scripts for the arithmetic model. The JavaScript runtime and your handlers are outside that proof. Run the scripts in Lean for independent verification.</p>
<h3>Trust boundary</h3>
<p>Only route data from the model through dispatch. Never give untrusted code direct access to the process or to other tool paths. The SDK does not sandbox arbitrary code, isolate processes, persist account balances or authorize real payments. For long-running services add authentication, persistent idempotency, rate limits, timeouts and logs in the host.</p>`]
}
