// Paradigm — a curved filament skeleton and a cloud of leaf particles in world space.
(()=>{
const $=s=>document.getElementById(s), canvas=$('world')
const {PI,cos,sin,sqrt,pow,max,min,abs}=Math
const tau=PI*2, mix=(x,y,t)=>x+(y-x)*t, clamp=x=>max(0,min(1,x)), smooth=x=>clamp(x)**2*(3-2*clamp(x))
let seed=5983
const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const r=(lo,hi)=>mix(lo,hi,rnd()),gauss=()=>rnd()+rnd()+rnd()-1.5
const cloud=[]
// x,y,z, diameter, luminance, hue, material, phase
function add(x,y,z,s,l,h,k=0){cloud.push(x,y,z,s,l,h,k,rnd())}
function light(x,y,z,size,strength=1){
 add(x,y,z,size*11,.066*strength,.4,4)
 add(x,y,z,size*3,.36*strength,.45,4)
 add(x,y,z,size,1*strength,1,0)
}
function blend(a,b,t){return a.map((x,i)=>mix(x,b[i],t))}
function spline(p,t){
 let a=blend(p[0],p[1],t),b=blend(p[1],p[2],t),c=blend(p[2],p[3],t)
 return blend(blend(a,b,t),blend(b,c,t),t)
}
function cord(p,base,tip,count,twist=1.6,exposure=.72){
 let len=0
 for(let i=1;i<4;i++)len+=Math.hypot(...p[i].map((v,k)=>v-p[i-1][k]))
 const steps=Math.ceil(len*1.14)
 let knots=[]
 for(let i=0;i<=steps;i++)knots.push(spline(p,i/steps))
 for(let k=0;k<count;k++){
  let a=r(0,tau),d=r(.15,1.15),alpha=r(.16,.95)*exposure
  const wind=twist*r(.7,1.22)
  const hue=r(.03,.79),sz=r(.74,1.64)
  for(let i=0;i<=steps;i++){
   let [x,y,z]=knots[i],t=i/steps
   let angle=a+t*wind+sin(t*7)*.16,rad=mix(base,tip,t)*d*(.8+.19*cos(t*10+a))
   let wx=x+cos(angle)*rad, wz=z+sin(angle)*rad
   add(wx,y+rad*.27*sin(angle),wz,sz,alpha*r(.52,1.24),hue)
   if(rnd()<.095) add(wx+gauss()*rad*1.2,y+gauss()*rad,wz+gauss()*rad,1.27,r(.1,.86),hue)
  }
 }
}
// Roots, heartwood, and scaffold limbs
for(let i=0;i<39;i++){
 const a=i*2.4,L=r(73,224),bend=r(-.44,.44)
 const v=(u,y,m=0)=>[cos(a+m)*L*u,y,sin(a+m)*L*u]
 cord([v(.025,r(28,63)),v(.17,0,bend),v(.4,r(0,15),-bend),v(1,r(-6,4),bend)],r(4,13),.1,4,3,.44)
}
cord([[0,5,0],[76,105,-22],[-71,117,24],[8,235,8]],29,12,88,5, .5)
cord([[-15,5,9],[53,116,28],[-50,166,-19],[20,233,0]],16,9,40,4,.51)
cord([[0,196,6],[38,288,2],[-35,266,18],[-14,375,-15]],13,2,22,4)
function leaves(x,y,z,sz){
 const tone=r(.03,.94), bright=r(.48,1)
 // Micro-clusters arranged along an asymmetric ellipsoidal crown.
 for(let j=0;j<11;j++){
  let theta=r(0,tau),f=sqrt(rnd()),u=x+cos(theta)*sz*f,v=y+sz*(.44-.63*f*f+r(-.24,.24)),w=z+sin(theta)*sz*f
  let b=r(.25,1)*bright
  for(let i=0;i<68;i++){
   const dx=gauss(),dy=gauss(),dz=gauss()
   let l=b*(1+dy*.5)*r(.23,1.27)
   add(u+dx*sz*.63,v+dy*sz*.36,w+dz*sz*.55,r(.63,2.27),l,tone*.72+dy*.15,1)
  }
  if(rnd()<.32)light(u,v,w,r(1.2,3.6),.88)
 }
}
function twigs(x,y,z,a,scale,n){
 let l=scale*r(.74,1.18),dx=cos(a)*l,dz=sin(a)*l,dy=l*r(.29,.91)
 let end=[x+dx,y+dy,z+dz]
 cord([[x,y,z],[x+.5*dx,y+dy*.09,z+.6*dz],[x+.68*dx,y+.84*dy,z+.68*dz],end],n*1.7+.8,.43,n*2+2,1.5,.59)
 if(n===0){leaves(...end,r(14,29));return}
 for(let j=-1;j<2;j++)twigs(...end,a+j*1.1+r(-.36,.36),scale*.54,n-1)
}
const limbs=[
 [11,95,0, 147,164,51], [2,126,0,-137,180,-59],[-9,151,0, 9,171,-157],
 [-11,164,1,-64,190,115],[-8,162,3,106,217,-110],[0,191,4,155,241,6],
 [0,186,7,-151,260,43], [7,217,5, 59,244,98],[0,216,4,-74,263,-126],
 [10,229,0,87,296,-39],[9,252,1,-80,299,37],
 [1,265,0,9,310,-91],[-7,292,0,16,318,52],[-11,309,0,-48,348,-21],
 [-18,339,-8,1,367,-9]]
for(let [x,y,z,X,Y,Z] of limbs){
 const h=(Y-y)*.58
 cord([[x,y,z],[x+X*.32,y+h,z+Z*.37],[X*.83,Y-h*.76,Z*.73],[X,Y,Z]],9,3,14,2,.6)
 const angle=Math.atan2(Z,Z===0?1:X)
 twigs(X,Y,Z,angle,r(40,56),2)
 twigs(X*.8,Y-8,Z*.84,angle+1.27,35,1)
 if(rnd()<.75)light(X,Y,Z,3.5)
}
for(let i=0;i<1800;i++){
 let y=r(5,435),a=r(0,tau),L=r(24,340)
 let x=cos(a)*L,z=sin(a)*L
 if(i%33===0)light(x,y,z,r(1.5,3.4))
 else add(x,y,z,r(.55,1.96),r(.09,.77),r(0,1),3)
}
for(let i=0;i<4400;i++){
 let x=r(-1590,1590),y=r(-310,830),z=r(-900,470)
 add(x,y,z,r(.5,1.62),r(.08,.62),r(.1,.94),5)
 if(i%120===0)light(x,y,z,2)
}
// Backlit boughs fill the middle and upper crown. Each has its own wind phase.
for(const [x,y,z,X,Y,Z] of [
 [8,133,1,102,189,104],[-5,147,2,-123,198,64],
 [7,206,3,120,253,72],[6,211,2,-105,257,-77],
 [4,233,0,-69,302,94],[5,250,1,83,292,36],
 [-4,287,-5,-67,343,-41],[-9,307,4,48,334,31],
 [-11,316,1,7,355,47],[-2,176,0,117,215,-75],[-4,188,0,-112,232,32]
]){
 cord([[x,y,z],[x+(X-x)*.39,y+73,z+Z*.3],[X*.68,Y-17,Z*.86],[X,Y,Z]],6,1.2,8,2,.41)
 twigs(X,Y,Z,Math.atan2(Z,X),r(30,43),1)
}
// Scattered pollen catching the light through the canopy
for(let i=0;i<4800;i++){
 const a=r(0,tau),v=r(18,386),l=r(30,266)*(1-.46*Math.pow(v/386,3))
 const x=cos(a)*l,z=sin(a)*l
 if(i%129===0)light(x,v,z,r(1.4,3.1),.8)
 else add(x,v,z,r(.48,1.78),r(.14,.97),r(.22,1),3)
}
// Dust on the orbital paths
for(const [radius,tilt,phase] of [[333,.27,.3],[315,.31,.36],[349,-.24,1.7]]){
 for(let i=0;i<2800;i++){
  let a=phase+i*tau/2800
  const x=cos(a)*radius,z=sin(a)*radius
  let y=193+x*tilt+z*.16
  add(x,y,z,.9,(radius===315?.09:.22)*(.7+.4*sin(a*4)),.15)
  if(i===56||i===1352)light(x,y,z,4.8)
 }
}
// A rippled, receding field whose surface is continuous with the roots.
for(let i=0;i<205;i++){
 let z=-970+i*7
 for(let j=0;j<390;j++){
  let x=(j-195)*7.3,q=sqrt(x*x+z*z)
  let h=sin(.012*x+.016*z)+.52*cos(.022*x-.027*z)+.25*sin(x*.009-z*.05)
  let y=-12+(h*24+6)*smooth(q/468)+9*cos(q*.033)*Math.exp(-q/450)
  let intensity=(.31+.1*h)*r(.25,1.1)*(1-smooth((q-680)/760))
  add(x,y,z,r(.85,1.84),intensity,.1,2)
 }
}
for(let j=0;j<7;j++){
 let rad=85+j*22
 for(let i=0;i<980;i++){
  let a=i*tau/980
  add(cos(a)*rad,-2+1.7*sin(a*6+j*.5),sin(a)*rad,1.2,.6-j*.069,.14,2)
 }
}
// Fine luminous ridges along the surface, thin enough for distant detail.
for(let k=0;k<24;k++){
 const z0=k*14+25
 for(let j=-690;j<690;j++){
  const x=j*1.25,z=z0+23*sin(x*.008+k*.09),q=sqrt(x*x+z*z)
  const h=sin(.012*x+.016*z)+.52*cos(.022*x-.027*z)+.25*sin(x*.009-z*.05)
  let y=-12+(h*24+6)*smooth(q/468)+9*cos(q*.033)*Math.exp(-q/450)
  const bright=(.064+.04*sin(k*.36+x*.009))*smooth(q/340)*(1-smooth((q-650)/400))
  add(x,y,z,1.12,bright,.19,2)
 }
}
const data=new Float32Array(cloud);cloud.length=0
const vs=`
attribute vec4 pos;
attribute vec4 info;
uniform vec4 camera;
uniform vec4 lens;
uniform vec4 motion;
uniform vec2 screen;
varying vec4 tint;
void main(){
 float tm=motion.x, stage=motion.y, pass=motion.z;
 vec3 world=pos.xyz;
 float k=info.z,rand=info.w,alpha=info.x;
 float sx=sin(tm*.73+world.y*.025+world.z*.009);
 if(k==1.){world.x+=sx*2.6;world.y+=sin(world.x*.061+tm*.96)*1.1;}
 if(k==2.)world.y+=sin(world.x*.009+world.z*.021+tm*.61)*5.;
 if(k==3.)world.y+=sin(tm*.45+rand*40.)*15.;
 float turn=camera.z+(k==5.?-.8*camera.z:0.);
 float x=world.x*cos(turn)+world.z*sin(turn);
 float z=world.z*cos(turn)-world.x*sin(turn);
 float y=world.y-lens.y;
 float height=y*cos(camera.w)-z*sin(camera.w);
 float depth=z*cos(camera.w)+y*sin(camera.w);
 float p=1150./max(370.,1150.-depth),scale=lens.x*p;
 vec2 px=vec2(x*.903,-height)*scale+camera.xy;
 gl_Position=vec4(px/screen*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 float wave=1.-smoothstep(0.,55.,abs(motion.w-world.y));
 float grow=(k==2.||k==5.?1.:1.-smoothstep(stage,stage+48.,world.y));
 float flicker=k==4.?1.:.86+.14*sin(rand*220.+tm*1.6);
 float d=pos.w*scale;
 if(k==1.){alpha*=.63;d*=.87;}
 if(k==2.){alpha*=1.18;d*=1.04;}
 if(k==0.){alpha*=.66;}
 if(k==5.)alpha*=.39;
 gl_PointSize=max(1.,d);
 alpha*=min(1.,d*d)*flicker*grow*(.51+.42*smoothstep(-250.,230.,depth));
 vec3 color=mix(vec3(.94,.40,.10),vec3(1.,.93,.75),clamp(info.y,0.,1.));
 if(k==1.)color=mix(vec3(1.,.35,.069),vec3(1.,.92,.68),info.y*1.13);
 if(k==5.)color=vec3(1.,.89,.74);
 if(k==2.)color=vec3(.94,.51,.20);
 if(k==4.)alpha*=1.05;
 if(k!=5.&&k!=2.){
 color=mix(color,pass>0.?vec3(1.,.95,.75):vec3(1.,.17,.05),wave);
 alpha*=1.+wave*2.4;
 }
 tint=vec4(color,alpha);
}`
const fs=`precision mediump float;
varying vec4 tint;
void main(){
 vec2 d=gl_PointCoord-.5;
 float a=max(0.,1.-4.*dot(d,d));
 gl_FragColor=vec4(tint.rgb*tint.a*a,1.);
}`
function renderer(){
 let gl=canvas.getContext('webgl',{antialias:false,alpha:false,powerPreference:'low-power'})
 if(!gl)return software()
 const program=gl.createProgram()
 for(let [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 gl.linkProgram(program);gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
 for(let [name,offset] of [['pos',0],['info',16]]){
  let loc=gl.getAttribLocation(program,name)
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,4,gl.FLOAT,false,32,offset)
 }
 let [cam,lens,motion,screen]=['camera','lens','motion','screen'].map(n=>gl.getUniformLocation(program,n))
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
 return function(x,y,a,b,s,cy,tm,stage,pass,wave){
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT)
  gl.uniform2f(screen,canvas.width,canvas.height);gl.uniform4f(cam,x,y,a,b);gl.uniform4f(lens,s,cy,0,0);gl.uniform4f(motion,tm,stage,pass,wave)
  gl.drawArrays(gl.POINTS,0,data.length/8)
 }
}
// CPU projection for devices without WebGL. Reuse the same geometry and camera.
function software(){
 const c=canvas.getContext('2d',{alpha:false})
 let im
 return function(ox,oy,a,b,s,cy,tm,stage,pass,wave){
  const W=canvas.width,H=canvas.height,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b)
  if(!im||W!==im.width||H!==im.height)im=c.createImageData(W,H)
  let pix=im.data;pix.fill(0)
  for(let i=0;i<data.length;i+=8){
   let x=data[i],y=data[i+1],z=data[i+2],k=data[i+6],j=data[i+7]
   if(y>stage+22&&k!=5)continue
   if(k===1)x+=2.4*sin(tm*.73+y*.025+z*.009)
   if(k===2)y+=sin(x*.009+z*.021+tm*.61)*5
   if(k===3)y+=sin(tm*.45+j*40)*15
   const Z=z*ca-x*sa,Y=y-cy,depth=Z*cb+Y*sb
   const scale=s*1150/max(370,1150-depth)
   const u=ox+(x*ca+z*sa)*scale*.903,v=oy-(Y*cb-Z*sb)*scale
   if(u<0||u>=W-2||v<0||v>=H-2)continue
   const idx=((v|0)*W+(u|0))*4
   const d=min(3,data[i+3]*scale),flash=clamp(1-abs(y-wave)/55)
   const value=150*data[i+4]*(.62+.34*clamp(depth/300+.5))*d*d*(1+flash*2)
   let red=value*.88,green=value*(k===2?.43:.35+data[i+5]*.65),blue=value*(k===2?.14:.09+data[i+5]*.5)
   if(pass<0&&flash>0){red+=flash*value;green*=1-flash}
   let f=u%1,h=v%1
   for(let q=0;q<4;q++){
    let n=idx+(q%2)*4+(q>>1)*W*4,l=(q%2?f:1-f)*(q>1?h:1-h)
    pix[n]+=red*l;pix[n+1]+=green*l;pix[n+2]+=blue*l
   }
  }
  for(let i=3;i<pix.length;i+=4)pix[i]=255
  c.putImageData(im,0,0)
 }
}
let draw=renderer()
canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
canvas.addEventListener('webglcontextrestored',()=>{draw=renderer();resize()})
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let paused=reduced.matches,angle=0,tilt=0,clock=0,drag=false,lastX=0,lastY=0,dx=0,dy=0,zoom=1
let last=0,w=0,h=0,dpr=1,dirty=true,shot=0,accepted=1,pulse=-9999,growth=500
const halo=$('halo'),scene=$('scene'),orbit=$('orbit'),stage=$('growth')
function resize(){
 w=document.documentElement.clientWidth;h=innerHeight;dpr=min(1.8,devicePixelRatio,Math.sqrt(2400000/(w*h)))
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);dirty=true
}
reduced.onchange=e=>{paused=e.matches;dirty=true}
function reset(){angle=tilt=dx=dy=0;zoom=1;stage.value=100;stage.oninput();dirty=true}
$('center').onclick=reset
function expand(){
 document.body.classList.toggle('expanded')
 const opened=document.body.classList.contains('expanded')
 if(opened){stage.value=100;stage.oninput()}
 $('expand').setAttribute('aria-label',opened?'Close tree viewer':'Expand tree')
 $('expand').title=opened?'Close tree viewer':'Expand tree'
 $('expand').innerHTML='<svg><use href="#'+(opened?'closeIcon':'expandIcon')+'"/></svg>'
 if(opened)$('expand').focus()
 dirty=true
}
$('expand').onclick=expand
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('expanded'))expand()})
stage.oninput=()=>{$('percent').textContent=stage.value+'%';stage.style.setProperty('--level',stage.value+'%');dirty=true}
stage.oninput()
orbit.onpointerdown=e=>{drag=true;lastX=e.clientX;lastY=e.clientY;orbit.setPointerCapture(e.pointerId)}
orbit.onpointermove=e=>{
 if(!drag)return
 angle+=(e.clientX-lastX)*.008;tilt=min(.46,max(-.48,tilt+(e.clientY-lastY)*.004))
 lastX=e.clientX;lastY=e.clientY;dirty=true
}
orbit.onlostpointercapture=()=>drag=false
orbit.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return
 e.preventDefault()
 if(e.key==='Home')reset()
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight')angle+=e.key==='ArrowLeft'?-.18:.18
 else tilt=max(-.48,min(.46,tilt+(e.key==='ArrowUp'?-.07:.07)))
 dirty=true
}
orbit.onwheel=e=>{if(document.body.classList.contains('expanded')){e.preventDefault();zoom=min(2.5,max(.55,zoom-e.deltaY*.001));dirty=true}}
window.addEventListener('pointermove',e=>{if(!paused&&!drag&&e.pointerType==='mouse'){dx=e.clientX/w-.5;dy=e.clientY/h-.5}})
window.addEventListener('resize',resize)
window.addEventListener('scroll',()=>dirty=true,{passive:true})
window.addEventListener('hashchange',()=>dirty=true)
window.addEventListener('verified',e=>{
 accepted=e.detail.ok?1:-1;pulse=performance.now();dirty=true
 if(!e.detail.label)return
 $('verdict').textContent=e.detail.label
 $('verdict').classList.toggle('bad',!e.detail.ok)
})
let phaseHeight=485
window.addEventListener('phase',e=>{
 phaseHeight=[267,393,485][e.detail.index]
 stage.value=[55,81,100][e.detail.index];stage.oninput()
 accepted=e.detail.ok?1:-1;pulse=scrollY>100?performance.now():-9999
})
window.addEventListener('scenechange',()=>{dirty=true})
function animate(now){
 requestAnimationFrame(animate)
 if(!dirty&&(paused||document.hidden||now-last<($('home').hidden?480:32)))return
 const elapsed=min(.074,(now-last)/1000);last=now
 dirty=false
 if(!paused&&!drag)clock+=elapsed
 const small=w<=760,doc=$('home').hidden,full=document.body.classList.contains('expanded')
 const hero=$('intro').offsetHeight
 const t=full||doc?0:smooth(scrollY/Math.max(1,hero*.97))
 const travel=doc||full?0:smooth((scrollY-$('sdk').offsetTop)/Math.max(1,$('sdk').offsetHeight))
 const fade=doc||full?0:smooth((scrollY-$('language').offsetTop)/Math.max(1,$('language').offsetHeight))
 const ease=reduced.matches||paused?1:1-Math.exp(-elapsed*6)
 let x=(full?.5:doc?.83:small?.5:mix(.736,.248,t))*w
 let y=full?.47*h:doc?.45*h:small?mix($('mobileSpace').getBoundingClientRect().top+w*.45,h*.18,t):mix(hero*.53,h*.51,t)
 let unit=full?min(w/610,h/545)*zoom:doc?min(w/680,h/500):small?w/515:min(w/925,hero/618)
 let elev=198,turn=angle+(reduced.matches?0:.14*sin(clock*.18)+clock*.018)+t*1.34+travel*1.9+dx*.09
 let pitch=.159+tilt+dy*.05+.078*t
 unit*=1-.07*t
 let opacity=full?1:doc?.065:(small?1-.8*t:1-.14*t)*(1-.89*fade)
 let level=full?4.85*stage.value:mix(493,phaseHeight,travel)
  growth=mix(growth,level,ease)
 const signal=!paused?(now-pulse)*.42-55:950
 if(abs(growth-level)>.3)dirty=true
 if(shot!==opacity){scene.style.opacity=opacity;shot=opacity}
 scene.style.setProperty('--cx',Math.round(x)+'px');scene.style.setProperty('--cy',Math.round(y)+'px')
 const diameter=Math.round(unit*459)+'px'
 if(halo.style.width!==diameter)halo.style.width=diameter
 draw(x*dpr,y*dpr,turn,pitch,unit*dpr,elev,clock,growth,accepted,signal)
}
resize();requestAnimationFrame(animate)
})()

function headerMode(){document.body.classList.toggle('scrolled',scrollY>30);document.body.classList.toggle('docs',location.hash.startsWith('#docs'))}
window.addEventListener('scroll',headerMode)
window.addEventListener('hashchange',headerMode)
headerMode()
