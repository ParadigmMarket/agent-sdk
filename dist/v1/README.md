# JavaScript SDK

Import [root.mjs](./root.mjs) from a browser module or Node.js 22+. The module has no package dependencies.

- Use createRoot to register trusted tool handlers and set a shared budget.
- Use delegate to grant a subset of the parent's tools.
- Route each request through dispatch and inspect its receipt.
- Call revoke to block new requests for an entire branch.

[Integration guide](https://paradigm.market/#docs) · [Interactive example](https://paradigm.market/#console/demo)
