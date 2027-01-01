import {verify} from './paradigm.mjs'
export const MAX=(1n<<64n)-1n
export function guard(spent,amount,cap){
  if([spent,amount,cap].some(n=>typeof n!=="bigint"||n<0n||n>MAX))throw Error("Each input must be a u64.")
  const sum=spent+amount,wrapped=BigInt.asUintN(64,sum)
  return {sum,wrapped,reference:sum<=cap,naive:wrapped<=cap,fixed:spent<=cap&&amount<=cap-spent}
}
export const guardLean=`import Std

-- Natural numbers model u64s interpreted without wraparound.
-- The guard must reject an already-overspent account, even for amount zero.
theorem guarded_sub_equiv (spent amount cap : Nat) :
    (spent ≤ cap ∧ amount ≤ cap - spent) ↔ spent + amount ≤ cap := by
  constructor <;> intro h <;> omega

-- A concrete witness for unsigned addition modulo 2^64.
example : (18446744073709551615 + 1 : Nat) % 18446744073709551616 = 0 := by
  decide
`
export const guardRust=`#![no_std]
// Pure Rust policy helper. Validate accounts, authority and state elsewhere.
pub fn allows(spent: u64, amount: u64, cap: u64) -> bool {
    spent <= cap && amount <= cap - spent
}
#[cfg(test)]
mod tests {
    use super::allows;
    #[test]
    fn boundaries() {
        for &a in &[0,1,80,100,u64::MAX-1,u64::MAX] {
            for &b in &[0,1,20,40,u64::MAX] {
                for &c in &[0,1,100,u64::MAX] {
                    assert_eq!(allows(a,b,c), a as u128 + b as u128 <= c as u128);
                }
            }
        }
    }
}
`
const sym={"==":"=","!=":"≠","<=":"≤",">=":"≥","&&":"∧","||":"∨"}
function render(t,env,result){
  if(!t.args){
    const [op,v]=t.code[0]
    if(op==='load')return env.get(v)
    if(op==='result')return result
    return t.type==='bool'?(v?'True':'False'):'('+v+' : Int)'
  }
  const [a,b]=t.args, left=render(a,env,result)
  if(!b)return '('+(t.op==='not'?'¬ ':'-')+left+')'
  if(['/','%'].includes(t.op)||t.op==='*'&&(a.args||a.code[0][0]!=='push')&&(b.args||b.code[0][0]!=='push'))
    throw Error('Lean export requires linear arithmetic. Division, remainder and variable products are unsupported.')
  let op=sym[t.op]??t.op
  if(a.type==='bool'&&['==','!='].includes(t.op))op='↔'
  const s='('+left+' '+op+' '+render(b,env,result)+')'
  return a.type==='bool'&&t.op==='!='?'(¬ '+s+')':s
}
export function lean(p){
  if(!verify(p).accepted)throw Error("Fix rejected generations before exporting.")
  const env=new Map(p.inputs.map((q,i)=>[q.key,'v'+i]))
  const binds=p.inputs.map(({lo,hi,key},i)=>'(v'+i+' : Int) (lo'+i+' : ('+lo+' : Int) ≤ v'+i+') (hi'+i+' : v'+i+' ≤ ('+hi+' : Int))').join('\n    ')
  const lines=['import Std','', '-- Paradigm translated model. Check with Lean 4.']
  for(const [key,v] of env)lines.push('-- '+v+' = '+key)
  for(const g of p.gens){
    const result=render(g.body,env)
    g.rules.forEach((rule,i)=>{
      const expr=render(rule,env,result)
      let proof='omega'
      if(rule.op==='=='&&rule.args[0].type==='bool')proof='constructor <;> intro h <;> omega'
      if(expr==='True')proof='trivial'
      lines.push('','-- Inherited from gen '+rule.from,
        'theorem gen_'+g.id+'_rule_'+(i+1)+'\n    '+binds+' :\n    '+expr+' := by\n  '+proof)
    })
  }
  return lines.join('\n')+'\n'
}
