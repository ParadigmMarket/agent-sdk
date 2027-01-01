// Independent process comparison. Reject an absent, incomplete or unequal trace.
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {compile,run} from './paradigm.mjs'
import {guard} from './targets.mjs'
const load=name=>compile(readFileSync(new URL('examples/'+name+'.pdm',import.meta.url),'utf8'))
const original=load('vault'),reset=load('reset')
export function* trace(){
 for(let amount=0;amount<=100;amount++)for(let spent=0;spent<=100;spent++){
   const q={amount,spent},[base,next]=run(original,q),[,broken]=run(reset,q)
   const fixed=guard(BigInt(spent),BigInt(amount),100n).fixed
   if(next.result!==fixed)throw Error('Guard differs at '+JSON.stringify(q))
   yield [base.result,broken.result,next.result].map(Number).join('')
 }
}
export function check(text){
 const rows=text.trimEnd().split(/\r?\n/)
 let n=0,violations=0
 for(const expected of trace()){
   if(expected!==rows[n])throw Error('Trace mismatch at spent='+n%101+', amount='+Math.floor(n/101)+', expected '+expected+', got '+rows[n])
   if(expected[0]!==expected[1])violations++
   n++
 }
 if(n!==rows.length||n!==10201||violations!==5050)throw Error('Unexpected trace length or violation count')
 return {cases:n,decisions:n*3,violations}
}
if(process.argv.includes('--lean')){
 const res=spawnSync('lean',['--run','Reference.lean'],{encoding:'utf8'})
 if(res.error)throw res.error
 if(res.status!==0)throw Error(res.stderr+res.stdout)
 console.log(check(res.stdout))
}

