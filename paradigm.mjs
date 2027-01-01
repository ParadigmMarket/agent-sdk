// Paradigm v0.2.0 • finite-domain expression compiler and stack machine
export const version = "0.2.0"
const precedence = {'||':1,'&&':2,'==':3,'!=':3,'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6}
const reserved = new Set("program input const gen return ensure result true false".split(" "))
function fail(line,msg){ throw new Error("Line "+line+" · "+msg) }
function lex(src){
  if(typeof src!=="string"||src.length>32768) throw Error("Source must be at most 32 KiB of text")
  const tokens=[]
  let line=1
  for(let m of src.matchAll(/\/\/[^\n]*|\n|[^\S\n]+|\d+|[a-zA-Z_]\w*|\.\.|&&|\|\||<=|>=|==|!=|./g)){
    const s=m[0]
    if(s==="\n")line++
    else if(!s.startsWith("//")&&s.trim())tokens.push({s,line})
  }
  if(tokens.length>1600) throw Error("Source exceeds 1,600 tokens")
  return [...tokens,{s:"<end>",line}]
}
export function compile(src){
  const tokens=lex(src), vars=new Map(), inputs=[], gens=[]
  let i=0, size=1, resultType
  const peek=()=>tokens[i].s, line=()=>tokens[i].line
  function take(s){
    if(s!==undefined&&s!==peek())fail(line(),"Expected '"+s+"', found '"+peek()+"'")
    if(peek()==="<end>")fail(line(),"Unexpected end of program")
    return tokens[i++].s
  }
  function ident(){
    if(!/^[a-zA-Z_]\w*$/.test(peek())||reserved.has(peek())||vars.has(peek()))fail(line(),"Expected a new identifier, found '"+peek()+"'")
    return take()
  }
  function num(){
    if(!/^\d+$/.test(peek())||!Number.isSafeInteger(+peek()))fail(line(),"Expected a safe non-negative integer")
    return +take()
  }
  function signed(){return peek()==="-"?(take(),-num()):num()}
  function expr(ens=false,min=1,depth=0){
    if(depth>48)fail(line(),"Expression nested too deeply")
    const at=line(), s=peek()
    let a
    if(s==="("){take();a=expr(ens,1,depth+1);take(")")}
    else if(s==="!"||s==="-"){
      take();a=expr(ens,7,depth+1)
      if(a.type!==(s==="!"?"bool":"int"))fail(at,"Wrong operand for "+s)
      a={type:a.type,code:[...a.code,[s==="!"?"not":"neg",null,at]],text:"("+s+a.text+")",args:[a],op:s==="!"?"not":"neg"}
    }
    else if(/^\d+$/.test(s))a={type:"int",code:[["push",num(),at]],text:s}
    else if(s==="true"||s==="false"){take();a={type:"bool",code:[["push",s==="true",at]],text:s}}
    else if(ens&&s==="result"){take();a={type:resultType,code:[["result",null,at]],text:s}}
    else if(vars.has(s)){take();a={type:"int",code:[[...vars.get(s),at]],text:s}}
    else fail(at,"Unknown name or missing expression at '"+s+"'")
    while(Object.hasOwn(precedence,peek())&&precedence[peek()]>=min){
      const l=line(), op=take(), p=precedence[op], b=expr(ens,p+1,depth+1)
      if(a.type!==b.type||(p<=2&&a.type!=="bool")||(p>=4&&a.type!=="int"))fail(l,"Incompatible types for "+op)
      a={type:p<=4?"bool":"int",code:[...a.code,...b.code,[op,null,l]],text:"("+a.text+" "+op+" "+b.text+")",op,args:[a,b]}
    }
    return a
  }
  take("program");const name=ident()
  while(["const","input"].includes(peek())){
    const kind=take(),key=ident()
    if(kind==="const"){take("=");vars.set(key,["push",signed()]);continue}
    take(":");const lo=signed();take("..");const hi=signed()
    if(lo>hi)fail(line(),"Reversed range for "+key)
    size*=hi-lo+1
    if(size>100000||inputs.length>=8)fail(line(),"Limit is 100,000 combinations and 8 inputs")
    vars.set(key,["load",key]);inputs.push({key,lo,hi})
  }
  if(!inputs.length)fail(line(),"Declare at least one input")
  let rules=[],work=0
  while(peek()==="gen"){
    take();const id=num()
    if(id!==gens.length+1||id>32)fail(line(),"Expected consecutive generations starting at 1, maximum 32")
    take("{");take("return");const body=expr()
    if(resultType&&body.type!==resultType)fail(line(),"An upgrade cannot change its result type")
    resultType=body.type
    while(peek()==="ensure"){
      const l=line();take();const rule=expr(true)
      if(rule.type!=="bool")fail(l,"An ensure expression must return a boolean")
      rules=[...rules,{...rule,from:id,line:l}]
    }
    take("}")
    if(!rules.length)fail(line(),"Generation 1 needs at least one ensure clause")
    work+=size*(body.code.length+rules.reduce((n,r)=>n+r.code.length,0))
    if(work>12000000)fail(line(),"Verification exceeds 12 million operations. Narrow the ranges.")
    gens.push({id,body,rules})
  }
  if(!gens.length||peek()!=="<end>")fail(line(),"Expected a gen block, found '"+peek()+"'")
  return {name,inputs,gens,size,resultType,work}
}
// Internal evaluations are synchronous, with primitive operands only.
const stack=[]
function exec(code,values,result){
  let top=0
  for(let pc=0;pc<code.length;pc++){
    const step=code[pc],op=step[0],x=step[1],line=step[2]
    if(op==="push"){stack[top++]=x;continue}
    if(op==="load"){stack[top++]=values[x];continue}
    if(op==="result"){stack[top++]=result;continue}
    const b=stack[--top]
    if(op==="not"){stack[top++]=!b;continue}
    if(op==="neg"){stack[top++]=-b;continue}
    const a=stack[--top]
    let v
    switch(op){
      case "+":v=a+b;break
      case "-":v=a-b;break
      case "*":v=a*b;break
      case "/":case "%":
        if(b===0)fail(line,"Division by zero")
        v=op==="/"?Number(BigInt(a)/BigInt(b)):a%b;break
      case "==":v=a===b;break
      case "!=":v=a!==b;break
      case "<=":v=a<=b;break
      case ">=":v=a>=b;break
      case "<":v=a<b;break
      case ">":v=a>b;break
      case "&&":v=a&&b;break
      case "||":v=a||b;break
      default:throw Error("Invalid instruction")
    }
    if(typeof v==="number"&&!Number.isSafeInteger(v))fail(line,"Integer overflow")
    stack[top++]=v
  }
  return stack[0]
}
function* cases(p){
  const args=Object.create(null)
  for(let i=0;i<p.size;i++){
    let index=i
    for(let inp of p.inputs){
      const len=inp.hi-inp.lo+1
      args[inp.key]=inp.lo+(index%len);index=Math.floor(index/len)
    }
    yield args
  }
}
export function run(p,args){
  for(let {key,lo,hi} of p.inputs)if(!Object.hasOwn(args,key)||!Number.isSafeInteger(args[key])||args[key]<lo||args[key]>hi)throw Error(key+" must be an integer in "+lo+".."+hi)
  return p.gens.map(gen=>{
    const result=exec(gen.body.code,args)
    return {id:gen.id,result,passed:gen.rules.every(r=>exec(r.code,args,result))}
  })
}
export function verify(p){
  let accepted=true,rows=[]
  for(const {id,body,rules} of p.gens){
    const row={id,checked:0,failed:0,witness:null,ops:body.code.length,rules:rules.length,status:"blocked"}
    rows.push(row)
    if(!accepted) continue
    for(const args of cases(p)){
      row.checked++
      let result
      try{
        result=exec(body.code,args)
        for(const rule of rules){
          if(!exec(rule.code,args,result)){
            row.failed++
            row.witness??={args:{...args},result,from:rule.from,line:rule.line,rule:rule.text}
            break
          }
        }
      }catch(e){row.failed++;row.witness??={args:{...args},error:e.message}}
    }
    accepted=row.failed===0
    row.status=accepted?"passed":"rejected"
  }
  return {program:p.name,version,domain:p.size,accepted,rows}
}
// Enumerate shorter expression trees, then screen them against the full domain.
function* shrink(t){
  if(!t.args)return
  const [a,b]=t.args
  if(b&&a.op==="-"&&b.text==="0"&&["<=",">=","==","!=","<",">"].includes(t.op))
    yield "("+a.args[0].text+" "+t.op+" "+a.args[1].text+")"
  if(t.op==="not"&&a.op==="not")yield a.args[0].text
  for(const node of t.args) if(node.type===t.type)yield node.text
  for(const sub of shrink(a))yield b?"("+sub+" "+t.op+" "+b.text+")":"("+(t.op==="not"?"!":"-")+sub+")"
  if(b)for(const sub of shrink(b))yield "("+a.text+" "+t.op+" "+sub+")"
}
export function evolve(src){
  const p=compile(src),last=p.gens.at(-1)
  if(!verify(p).accepted)throw Error("Fix the rejected generation before evolving.")
  if(last.id===32)throw Error("Generation limit reached.")
  let tried=0, best=null, cost=0
  const choices=new Set()
  for(const s of shrink(last.body)){choices.add(s);if(choices.size>=48)break}
  for(const text of choices){
    const next=src.trimEnd()+"\n\ngen "+(last.id+1)+" {\n  return "+text+"\n}\n"
    let q
    try{q=compile(next)}catch{continue}
    const candidate=q.gens.at(-1).body
    if(candidate.code.length>=(best?.ops??last.body.code.length))continue
    cost+=p.size*(last.body.code.length+candidate.code.length)
    if(cost>24000000)break
    tried++
    let same=true
    try{
      for(const args of cases(p)){
        if(exec(last.body.code,args)!==exec(candidate.code,args)){same=false;break}
      }
    }catch{same=false}
    if(same)best={src:next,ops:candidate.code.length}
  }
  if(best&&!verify(compile(best.src)).accepted)throw Error("Candidate failed verification")
  return {tried,before:last.body.code.length,best}
}
export function bytecode(p){
  const show=code=>code.map(([op,x],i)=>"  "+String(i).padStart(3,"0")+"   "+op.toUpperCase()+(x===null?"":" "+x)).join("\n")
  return p.gens.map(g=>"GEN "+g.id+" / RETURN\n"+show(g.body.code)+"\n\n"+g.rules.map(r=>"ENSURE / FROM GEN "+r.from+"\n"+show(r.code)).join("\n\n")).join("\n\n")
}

export function compare(original,candidate){
  const base=compile(original),next=compile(candidate)
  const a=lex(original).slice(0,-1), b=lex(candidate)
  if(next.gens.length<=base.gens.length||a.some(({s},i)=>b[i]?.s!==s))throw Error("Expected unchanged program tokens followed by a new generation")
  return verify(next)
}
