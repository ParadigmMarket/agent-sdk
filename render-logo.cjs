// Reproject the live tree from a fixed angle into a transparent PNG.
const fs=require("fs"),zlib=require("zlib")
const src=fs.readFileSync('dist/forest.js','utf8')
const geometry=src.slice(src.indexOf('const {PI'),src.indexOf('const vs='))
const data=Function(geometry+';return data')()
function crc32(bytes){let n=-1;for(let x of bytes){n^=x;for(let j=0;j<8;j++)n=(n>>>1)^(n&1?0xedb88320:0)}return(n^-1)>>>0}
function int(x){const b=Buffer.alloc(4);b.writeUInt32BE(x);return b}
function chunk(key,payload){const body=Buffer.concat([Buffer.from(key),payload]);return Buffer.concat([int(payload.length),body,int(crc32(body))])}
function png(S,logo){
 const raw=Buffer.alloc(S*(4*S+1)),grid=new Float32Array(S*S*3)
 const d=S/500
 for(let i=0;i<data.length;i+=8){
  let [x,y,z,size,l,h,k]=data.subarray(i,i+7)
  if(k===5||k===3||k===2||k===4||x*x+z*z>320*320)continue
  let scale=.822*1150/(1150-z)
  let X=S/2+x*scale*d,Y=S/2-((y-196)*.99-z*.135)*scale*d
  let rad=(logo?6.3:1.36)*d*size,amp=l*(logo?.35:.72)
  for(let p=0;p<2;p++){
   for(let u=Math.max(0,Math.floor(X-rad));u<Math.min(S,X+rad);u++)for(let v=Math.max(0,Math.floor(Y-rad));v<Math.min(S,Y+rad);v++){
    let val=amp*Math.max(0,1-((u-X)**2+(v-Y)**2)/(rad*rad))**2
    let offset=(v*S+u)*3
    grid[offset]+=val;grid[offset+1]+=val*(.35+h*.57);grid[offset+2]+=val*(.09+h*.48)
   }
   if(logo)break
   rad*=6; amp*=.008
  }
 }
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const a=y*(4*S+1)+4*x+1,n=3*(y*S+x),alpha=Math.min(1,grid[n+2]*1.8)
  for(let i=0;i<3;i++){
   let col=1-Math.exp(-grid[n+i]*1.25)
   raw[a+i]=logo?Math.round([245,195,135][i]+col*[10,60,120][i]):Math.round(255*col+(1-col)*[8,7,6][i])
  }
  raw[a+3]=logo?Math.round(alpha*255):255
 }
 const header=Buffer.concat([int(S),int(S),Buffer.from([8,6,0,0,0])])
 fs.writeFileSync('dist/'+(logo?'tree-icon':'Paradigm-Tree-500')+'.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]))
}
png(500,false);png(100,true)
