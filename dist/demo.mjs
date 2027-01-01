import {createRoot, memoryTools} from './v1/root.mjs'

const note = 'Launch review moved to Thursday.'
export async function walkthrough(step) {
  if (!Number.isInteger(step) || step < 1 || step > 4) throw RangeError('Choose a step from 1 to 4')
  const root = createRoot({budget:100, tools:memoryTools()})
  const scout = root.delegate({name:'Scout',budget:30,allow:['remember','recall']})
  const reader = scout.delegate({name:'Reader',budget:5,allow:['recall']})
  const read = id => reader.dispatch({id, name:'recall', arguments:{query:'launch'}})
  let result = await scout.dispatch({id:'save',name:'remember',arguments:{text:note}})
  if (step >= 2) result = await read('find')
  if (step >= 3) result = await reader.dispatch({id:'edit',name:'remember',arguments:{text:'Launch review cancelled.'}})
  if (step === 4) {
    scout.revoke()
    result = await read('retry')
  }
  return {result, note, branches:[root,scout,reader].map(a=>a.snapshot()), receipts:root.receipts()}
}
