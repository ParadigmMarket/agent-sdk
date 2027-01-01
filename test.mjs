import test from 'node:test'
import assert from 'node:assert/strict'
import {compile,verify,run,bytecode,evolve,compare} from './paradigm.mjs'
import {readFileSync} from 'node:fs'
const file=name=>readFileSync(new URL('examples/'+name+'.pdm',import.meta.url),'utf8')
const valid=file('vault'),broken=file('reset')
const gen=(body,rule='true')=>'program X input a: -2..2 gen 1 { return '+body+' ensure '+rule+' }'
test('complete finite product',()=>assert.deepEqual(verify(compile(valid)).rows.map(r=>r.checked),[10201,10201]))
test('rejected program reports all bad inputs',()=>assert.equal(verify(compile(broken)).rows[1].failed,5050))
test('playback',()=>assert.deepEqual(run(compile(broken),{spent:80,amount:40}).map(r=>r.result),[false,true]))
test('boundaries',()=>assert.ok(run(compile(valid),{spent:80,amount:20}).every(r=>r.result)))
test('all fixed payouts checked',()=>assert.ok(verify(compile(file('fees'))).accepted))
test('stronger rule inherited',()=>assert.equal(verify(compile(file('access'))).rows[2].witness.from,2))
test('blocked descendant',()=>assert.equal(verify(compile(broken+'gen 3 {return true}')).rows[2].status,'blocked'))
test('candidate shortens actual bytecode',()=>{let r=evolve(valid);assert.equal(r.before,7);assert.equal(r.best.ops,5);assert.ok(compare(valid,r.best.src).accepted)})
test('integer candidate',()=>assert.equal(evolve(file('square')).best.ops,3))
test('old guarantees protected',()=>assert.throws(()=>compare(valid,valid.replace('cap = 100','cap = 125')+'gen 3 {return true}'),/unchanged/))
test('same program disallowed',()=>assert.throws(()=>compare(valid,valid)))
test('history can add comments',()=>assert.ok(compare(valid,'// test\n'+valid+'gen 3 {return spent + amount <= cap}').accepted))
test('bytecode lowering',()=>assert.match(bytecode(compile(valid)),/LOAD spent/))
test('no equivalent',()=>assert.equal(evolve(gen('a')).best,null))
test('domain enforcement',()=>assert.throws(()=>run(compile(gen('a')),{a:3})))
test('arithmetic order',()=>assert.equal(run(compile(gen('2 + a * 4 - 1')),{a:2})[0].result,9))
test('signed division',()=>assert.equal(run(compile(gen('-5 / 2')),{a:2})[0].result,-2))
test('zero divisor',()=>assert.equal(verify(compile(gen('1 / a'))).rows[0].failed,1))
test('overflow caught',()=>assert.equal(verify(compile(gen('9007199254740991 + a'))).rows[0].failed,2))
test('prototype identifiers',()=>assert.ok(verify(compile('program P input __proto__: 0..3 gen 1 {return __proto__ ensure result >= 0}')).accepted))
for(const [title,bad] of Object.entries({
  'invalid syntax':gen('a @ 2'),'type conflict':gen('a + true'),'rule type':gen('true','a'),
  'no ensure':'program P input a: 0..1 gen 1 {return a}','no implicit result':gen('result'),
  'too many cases':gen('a').replace('-2..2','0..100000'),'reverse':gen('a').replace('-2..2','2..-1'),
  'bad number':gen('9007199254740992'),'generation gap':gen('a')+'gen 3 {return a}',
  'type drift':gen('a')+'gen 2 {return true}','unknown input':gen('b'),
  'lexical tail':gen('a')+'oops','redeclare':gen('a').replace('gen 1','const a = 4 gen 1')
}))test(title,()=>assert.throws(()=>compile(bad)))
import {MAX,guard,lean} from './targets.mjs'
test('overflow changes the answer',()=>{const c=guard(MAX,1n,MAX);assert.equal(c.wrapped,0n);assert.ok(c.naive&&!c.fixed&&!c.reference)})
test('every pair for the small domain',()=>{for(let i=0n;i<=100n;i++)for(let j=0n;j<=100n;j++){const r=guard(i,j,100n);assert.equal(r.reference,r.fixed);assert.equal(r.reference,r.naive)}})
test('boundary cross product',()=>{const edge=[0n,1n,2n,80n,100n,MAX-1n,MAX];for(let i of edge)for(let j of edge)for(let k of edge){let r=guard(i,j,k);assert.equal(r.fixed,r.reference)}})
test('reject inputs outside u64',()=>assert.throws(()=>guard(-1n,1n,2n)))
test('emit inherited rule',()=>assert.match(lean(compile(evolve(valid).best.src)),/gen_3_rule_1/))
test('unsupported arithmetic rejected by Lean exporter',()=>assert.throws(()=>lean(compile(file("fees"))),/linear/))
test('rejected upgrade blocks Lean export',()=>assert.throws(()=>lean(compile(broken)),/rejected/))
test('first failing tuple retained',()=>assert.deepEqual(verify(compile(broken)).rows[1].witness.args,{spent:100,amount:1}))
import {trace,check} from './differential.mjs'
const fixture=[...trace()].join('\n')
test('trace self-check and exact case counts',()=>assert.deepEqual(check(fixture),{cases:10201,decisions:30603,violations:5050}))
test('reject one changed decision',()=>assert.throws(()=>check('0'+fixture.slice(1)),/Trace mismatch/))
test('reject missing decision',()=>assert.throws(()=>check(fixture.slice(0,-4)),/Trace mismatch/))

test('Vault proof text matches the tracked export',()=>{
  const normalized=s=>s.replaceAll('\r\n','\n').trimEnd()
  assert.equal(normalized(lean(compile(valid))),normalized(readFileSync(new URL('Vault.lean',import.meta.url),'utf8')))
})
test('linear export pairs every generation with all active rules',()=>{
  const p=compile(valid+'gen 3 { return spent + amount <= cap ensure !result || spent <= cap }')
  assert.equal(lean(p).match(/^theorem /gm).length,4)
})
