import test from 'node:test'
import assert from 'node:assert/strict'
import {walkthrough} from './dist/demo.mjs'
test('Guided tour runs four fresh SDK requests, pays once per branch and revokes descendants',async()=>{
  const balances=[[97,27,5],[96,26,4],[96,26,4],[96,0,0]]
  const reasons=['executed','executed','out_of_scope','revoked']
  for(const step of [1,2,3,4,2,1]){
    const {branches,receipts,note,result}=await walkthrough(step)
    assert.deepEqual(branches.map(b=>b.remaining),balances[step-1])
    assert.deepEqual(receipts.map(r=>r.reason),reasons.slice(0,step))
    assert.equal(receipts.reduce((n,r)=>n+r.cost,0),step===1?3:4)
    if(step===2)assert.deepEqual(result.output,[note])
    if(step===4)assert.deepEqual(branches.map(b=>b.state),['active','revoked','revoked'])
  }
  await assert.rejects(walkthrough(0))
})
