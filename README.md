![Paradigm. The root layer for AI agents.](dist/Paradigm-Banner-1500x500.png)

# Paradigm Agent SDK

Paradigm gives AI agents a shared budget and a limited set of tools. Your application controls the root. Each branch can delegate a narrower scope and revoke access for its descendants.

[Guided demo](https://paradigm.market/#console/demo) · [Agent console](https://paradigm.market/#console) · [SDK reference](https://paradigm.market/#docs)

## Paradigm Token

Solana mint address

`Cb2mF664Fqza172i5Sr2kmMeDYKSu2uHNBaG2zZJpump`

[Token page](https://paradigm.market/#token) · [Solscan](https://solscan.io/token/Cb2mF664Fqza172i5Sr2kmMeDYKSu2uHNBaG2zZJpump) · [pump.fun](https://pump.fun/coin/Cb2mF664Fqza172i5Sr2kmMeDYKSu2uHNBaG2zZJpump)

The SDK uses application-defined credits. You can run the demo without a wallet or tokens.

## Run a tool call

Use Node.js 22 or later. Save this as `example.mjs` in the project root and run `node example.mjs`.

```js
import { createRoot, memoryTools } from './dist/v1/root.mjs'

const root = createRoot({ budget: 100, tools: memoryTools() })
const scout = root.delegate({ name: 'Scout', budget: 30, allow: ['remember', 'recall'] })
const reader = scout.delegate({ name: 'Reader', budget: 5, allow: ['recall'] })

await scout.dispatch({ id: 'save', name: 'remember', arguments: { text: 'Launch review moved to Thursday.' } })
const search = { name: 'recall', arguments: { query: 'launch' } }
console.log(await reader.dispatch({ ...search, id: 'find' }))
console.log(await reader.dispatch({ id: 'edit', name: 'remember', arguments: { text: 'Cancelled.' } }))
scout.revoke()
console.log(await reader.dispatch({ ...search, id: 'retry' }))
console.table(root.receipts())
```

The first two calls use four credits in total. The SDK denies the third call because Reader has no write access. Revocation stops the fourth call. Inspect `root.snapshot().remaining` to see the 96 credits left.

## Integration and limits

Keep the root and all credentials in your trusted host. Give the model tool descriptions and pass its requests to the intended branch. Only calls routed through the SDK are checked. The host supplies the tool handlers, sets their costs, and controls any external side effects. Revoking a branch blocks new calls. It cannot undo work already dispatched.

The SDK keeps its accounting and most recent 1,000 receipts in memory per root. Sample memory tools share one store within a toolkit. Credits are application-defined units. Set up external storage and coordination before using limits across multiple processes. The console generates integration examples for browser JavaScript, OpenAI, Claude and MCP.

## Development

Run `node --test test.mjs root.test.mjs demo.test.mjs` from this directory. Serve `dist/` as a static website with JavaScript MIME types for .mjs, for example with `python -m http.server 8787 --bind 127.0.0.1 --directory dist`. The interactive tour in `dist/demo.mjs` runs on the SDK in a fresh root for each replay.

## Paradigm policy language 0.2.0

A programming language by [Paradigm Labs](https://x.com/ParadigmMarket). Each generation inherits the guarantees of the previous one. The Lean 4 model in `Inheritance.lean` defines acceptance and states how appended rules preserve earlier guarantees. Run `lake build` with the pinned Lean toolchain.

Paradigm checks pure, finite-domain programs across a sequence of generations. Its JavaScript compiler emits custom stack instructions with no host calls. Use Node.js 22 or later. No npm packages are required.

Open Policy Lab to run checks, set a baseline, compare changes, and inspect reports and Lean 4 translations in the browser. The Lean model concerns policy inheritance only. It does not verify the entire SDK.

### Policy CLI

```sh
node --test test.mjs
node cli.mjs check examples/vault.pdm
node cli.mjs run examples/vault.pdm spent=80 amount=40
node cli.mjs build examples/vault.pdm
node cli.mjs evolve examples/vault.pdm > next.pdm
node cli.mjs compare examples/vault.pdm next.pdm
```

Use an unused filename for redirected output. On Windows use PowerShell 7.4+ or cmd.exe for UTF-8 redirection. The compare command enforces token-level prefix equality and requires one or more extra generations. Comments and whitespace may change. Keep the original under version control.

## Examples

Vault checks a cap over 10,201 input pairs. Reset deliberately violates the cap on 5,050 pairs. Fees checks integer rounding. Access deliberately fails in generation three. Square adds a stronger guarantee. See MANUAL.md for syntax, VM semantics and limits.

The finite check establishes only the written predicates for the specified domain, assuming the compiler and evaluator are correct. There is no blockchain integration, model API, persistent state or bundled Lean runtime. The optimizer searches for simpler expressions and compares every output. Treat reports as reproducible test results.

The website serves the compiler module from dist/paradigm.mjs. The repository includes a byte-identical copy at the root, the command-line interface, manual, examples and tests.

## Native Lean 4 comparison

Run node differential.mjs --lean with Lean 4 installed. It runs Reference.lean, checks the three decision columns against the .pdm examples, and fails on any mismatch. This file also contains separate proofs about the mathematical specification. The companion Guard.lean, guard.rs and Vault.lean have distinct scopes. The translation and Rust implementation are not certified by the reference model. See MANUAL.md for details.
