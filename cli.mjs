#!/usr/bin/env node
import {readFileSync} from "node:fs"
import {compile,verify,bytecode,run,evolve,compare} from "./paradigm.mjs"
import {lean} from "./targets.mjs"
const [command,file,...params]=process.argv.slice(2)
const print=o=>console.log(JSON.stringify(o,null,2))
try{
  if(!file||!["lean","check","run","build","compare","evolve"].includes(command))
    throw Error("Usage: node cli.mjs lean|check|run|build|compare|evolve file.pdm [candidate.pdm | name=value ...]")
  const read=f=>readFileSync(f,"utf8")
  const src=read(file),p=compile(src)
  if(command==="lean") process.stdout.write(lean(p))
  else if(command==="check"||command==="compare"){
    if(command==="compare"&&params.length!==1)throw Error("Specify one candidate file")
    const r=command==="compare"?compare(src,read(params[0])):verify(p)
    print(r);if(!r.accepted)process.exitCode=1
  }else if(command==="run"){
    const args=Object.create(null)
    for(const arg of params){
      const match=/^(\w+)=(-?\d+)$/.exec(arg)
      if(!match||Object.hasOwn(args,match[1])||!p.inputs.some(x=>x.key===match[1]))throw Error("Invalid input "+arg)
      args[match[1]]=Number(match[2])
    }
    const rows=run(p,args);print(rows)
    if(rows.some(r=>!r.passed))process.exitCode=1
  }else if(command==="build")console.log(bytecode(p))
  else{
    if(!verify(p).accepted){console.error("Fix the rejected generation first.");process.exitCode=1}
    else{
      const {best}=evolve(src)
      if(best)process.stdout.write(best.src)
      else{console.error("No shorter equivalent found.");process.exitCode=1}
    }
  }
}catch(e){console.error(e.message);process.exitCode=2}
