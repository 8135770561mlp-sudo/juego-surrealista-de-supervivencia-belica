import * as T from 'three';
import {mat,detalle,textura} from './materiales.js';
import {cargar,ESPECIES} from './animales.js';
const $=i=>document.getElementById(i);
const falla=t=>{$('intro').textContent=t;$('jugar').textContent='No disponible'};
const leer=(k,d)=>{try{return JSON.parse(localStorage.getItem('insomnio-'+k))??d}catch{return d}};
const guardar=(k,v)=>{try{localStorage.setItem('insomnio-'+k,JSON.stringify(v))}catch{}};
const calma=matchMedia('(prefers-reduced-motion: reduce)').matches;
const iniciar=async()=>{
const {sin,cos,PI,random,hypot,min,max,atan2,abs}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),az=(a,b)=>a+random()*(b-a),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

/* ---------- Motor ---------- */
const lienzo=$('vista');
const R=new T.WebGLRenderer({canvas:lienzo,antialias:true,powerPreference:'high-performance'});
let calidad=min(devicePixelRatio||1,1.75);
R.setPixelRatio(calidad);R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=.92;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const E=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.1,700);
E.fog=new T.Fog('#ffcf9a',50,230);
const hemi=new T.HemisphereLight('#bfeef0','#b8693a',.55),sol=new T.DirectionalLight('#fff0cf',3.4);
sol.castShadow=true;sol.shadow.mapSize.set(1024,1024);sol.shadow.bias=-.0006;sol.shadow.normalBias=.05;
Object.assign(sol.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:150});
E.add(hemi,sol,sol.target);
const ajustar=()=>{const w=innerWidth,h=innerHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?70:58;cam.updateProjectionMatrix()};
addEventListener('resize',ajustar);ajustar();

/* ---------- Modelado: une piezas de colores en una sola malla ---------- */
const base=mat(),mMadera=mat({},'corteza'),mMarmol=mat({},'marmol'),mRoca=mat({},'roca'),mHoja=mat({},'pelo',.55),mLiso=mat({roughness:.35},'marmol');
const pz=(g,c,p=[0,0,0],s=[1,1,1],r=[0,0,0])=>({g,c,p,s:typeof s=='number'?[s,s,s]:s,r});
const unir=piezas=>{
  const pos=[],nor=[],col=[],m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),c=new T.Color();
  for(const a of piezas){
    const g=a.g.index?a.g.toNonIndexed():a.g.clone();
    g.applyMatrix4(m.compose(V(...a.p),q.setFromEuler(e.set(...a.r)),V(...a.s)));c.set(a.c);
    const P=g.attributes.position.array,N=g.attributes.normal.array;
    for(let i=0;i<P.length;i+=3){pos.push(P[i],P[i+1],P[i+2]);nor.push(N[i],N[i+1],N[i+2]);col.push(c.r,c.g,c.b)}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  return g};
const malla=(g,m=base,som=true)=>{const o=new T.Mesh(g,m);o.castShadow=som;o.receiveShadow=som;return o};
const esf=new T.SphereGeometry(1,18,14),caja=new T.BoxGeometry(1,1,1),cil=new T.CylinderGeometry(1,1,1,16),cono=new T.ConeGeometry(1,1,16),cap=new T.CapsuleGeometry(1,1,5,12);
const torno=(...p)=>new T.LatheGeometry(p.map(([x,y])=>new T.Vector2(x,y)),22);
const tubo=(pts,r,n=20)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),n,r,8);

/* ---------- Cielo ---------- */
const PAL=[['#0f7f8a','#ffcf9a','#fff0cf'],['#a82a48','#ffcb85','#ffd9b0'],['#22307a','#ff9a80','#ffd2d8'],['#c9780f','#f7e6b4','#fff6d8'],['#113b36','#e98a5a','#d8f2dd']];
const uC={a:{value:new T.Color(PAL[0][0])},b:{value:new T.Color(PAL[0][1])},t:{value:0}};
const mCielo=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:uC,
 vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 v;uniform vec3 a,b;uniform float t;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){vec3 d=normalize(v);float y=max(d.y,0.);vec3 c=mix(b,a,smoothstep(0.,.55,y));
 vec2 p=d.xz/(y+.18)*1.6+t*.012;float f=n(p+n(p*2.)*1.5)*.6+n(p*2.7)*.28+n(p*6.)*.12;
 float k=smoothstep(.5,.72,f)*smoothstep(.03,.22,y);c=mix(c,mix(b*1.06,vec3(1.,.96,.88),smoothstep(.55,.8,f)),k*.88);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});E.add(new T.Mesh(new T.SphereGeometry(500,32,20),mCielo));
/* luz ambiente y reflejos tomados del propio cielo */
const pmrem=new T.PMREMGenerator(R),eCielo=new T.Scene();eCielo.add(new T.Mesh(new T.SphereGeometry(50,32,20),mCielo),new T.Mesh(new T.CircleGeometry(50,24).rotateX(-PI/2).translate(0,-4,0),new T.MeshBasicMaterial({color:'#a8703f'})));let rEnt;
const entorno=p=>{const a=uC.a.value.clone(),b=uC.b.value.clone();uC.a.value.set(p[0]);uC.b.value.set(p[1]);rEnt?.dispose();rEnt=pmrem.fromScene(eCielo,.02,.1,100);E.environment=rEnt.texture;uC.a.value.copy(a);uC.b.value.copy(b)};entorno(PAL[0]);

/* ---------- Terreno ---------- */
const LIM=64;
const LAG={x:-30,z:-2,r:10.500,y:-.15},suave=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const alt=(x,z)=>{const r=hypot(x,z),k=clamp((r-14)/30,0,1),l=clamp((r-70)/60,0,1),q=hypot(x-LAG.x,z-LAG.z),h=
  k*(sin(x*.075+1)*cos(z*.062)*1.7+sin((x+z)*.13)*.55+1)+l*(6+sin(x*.045)*7+cos(z*.05+x*.02)*6);
  if(q>17)return h;return (h*suave(10.500,17,q)+.45*(1-suave(10.500,17,q)))*suave(5,10.500,q)-1.350*(1-suave(5,10.500,q))};
{const g=new T.PlaneGeometry(2,2,190,190);g.rotateX(-PI/2);const p=g.attributes.position,tuerce=u=>Math.sign(u)*(abs(u)*95+abs(u)**4*165),c=[],a=new T.Color('#dc9a4c'),b=new T.Color('#a9512b'),d=new T.Color;
 for(let i=0;i<p.count;i++){const x=tuerce(p.getX(i)),z=tuerce(p.getZ(i)),y=alt(x,z);p.setXYZ(i,x,y,z);d.copy(a).lerp(b,clamp(.35+sin(x*.3+z*.12+sin(z*.2)*2)*.14-y*.07,0,1));c.push(d.r,d.g,d.b)}
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();const m=malla(g,mat({},'arena'));m.castShadow=false;E.add(m)}
const nAgua=textura('agua');nAgua.repeat.set(5,5);const agua=new T.Mesh(new T.CircleGeometry(LAG.r+1.500,48).rotateX(-PI/2),new T.MeshStandardMaterial({color:'#0c5f68',normalMap:nAgua,normalScale:new T.Vector2(.55,.55),roughness:.06,metalness:.1,transparent:true,opacity:.74}));agua.position.set(LAG.x,LAG.y,LAG.z);agua.receiveShadow=true;E.add(agua);
{const s=[];for(let i=-5;i<5;i++)for(let j=-5;j<5;j++)if(hypot(i+.5,j+.5)<5.3)s.push(pz(caja,(i+j)&1?'#f7e8cf':'#3b1c3a',[i*2.200+1.100,.02+random()*.05,j*2.200+1.100],[2.140,.3,2.140],[az(-.02,.02),0,az(-.02,.02)]));const m=malla(unir(s),mMarmol);m.castShadow=false;E.add(m)}

/* ---------- Escenografía surrealista ---------- */
const obst=[];const flot=[];
const pon=(o,x,z,r=0,dy=0)=>{o.position.set(x,alt(x,z)+dy,z);if(r)obst.push({x,z,r});E.add(o);return o};
const texto=(w,f)=>{const c=document.createElement('canvas');c.width=c.height=w;f(c.getContext('2d'),w);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
const tReloj=texto(512,(g,w)=>{g.fillStyle='#f6ead0';g.fillRect(0,0,w,w);g.translate(w/2,w/2);g.fillStyle='#24303f';g.font='bold 58px Georgia';g.textAlign='center';g.textBaseline='middle';
  ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].forEach((n,i)=>{g.save();g.rotate(i*PI/6);g.translate(0,-195);g.fillText(n,0,0);g.restore()});
  g.strokeStyle='#24303f';g.lineCap='round';g.lineWidth=15;g.beginPath();g.moveTo(-80,-70);g.lineTo(0,0);g.lineTo(125,-70);g.stroke();g.beginPath();g.arc(0,0,17,0,7);g.fill()});
const dobla=(x,z,s)=>{const a=.25,r=.32;let X=x,Y=0;if(x>a){const d=(x-a)*(1.300+.35*sin(z*5+s)),q=min(d/r,PI/2);X=a+sin(q)*r;Y=-(1-cos(q))*r-max(0,d-r*PI/2)}return[X,Y+.03*sin(z*6+s)*(x<a?1:0),z]};
const mCara=new T.MeshStandardMaterial({map:tReloj,side:T.DoubleSide});
const reloj=(s,esc)=>{const g=new T.RingGeometry(.001,1,44,14),p=g.attributes.position;for(let i=0;i<p.count;i++){const q=dobla(p.getX(i),-p.getY(i),s);p.setXYZ(i,q[0],q[1]+.05,q[2])}g.computeVertexNormals();
  const aro=[];for(let i=0;i<48;i++){const a=i/48*2*PI;aro.push(V(...dobla(cos(a),sin(a),s)).add(V(0,.03,0)))}
  const o=new T.Group();o.add(malla(g,mCara),malla(unir([pz(new T.TubeGeometry(new T.CatmullRomCurve3(aro,true),90,.065,7,true),'#c98a22')])));o.scale.setScalar(esc);return o};
const pedestal=(x,z,s,giro)=>{const o=new T.Group();o.add(malla(unir([pz(caja,'#a14b3a',[-.6*s,.9*s,0],[2.600*s,1.800*s,2.600*s]),pz(caja,'#d98a63',[-.6*s,1.800*s,0],[2.800*s,.18*s,2.800*s])]),mRoca));
  const r=reloj(x,1.500*s);r.position.set(.42*s,1.920*s,0);o.add(r);o.rotation.y=giro;pon(o,x,z,2*s,-.2)};
[[-19,-17,1.500,.6],[24,-9,1.200,2.500],[13,27,1.700,-1.500],[-33,16,1.300,-.6],[38,30,2,3],[-8,-42,1.800,-1.700]].forEach(a=>pedestal(...a));
const arbol=(x,z,s,giro)=>{const o=new T.Group();o.add(malla(unir([pz(tubo([[0,-.5,0],[.15,1.500,.1],[-.2,3,0],[.3,4.500,.1]],.26),'#8a6048'),pz(tubo([[-.15,2.900,0],[1.200,3.500,.1],[2.700,3.400,0]],.15),'#8a6048'),pz(tubo([[.1,3.900,0],[-1,4.900,.3],[-1.500,5.900,0]],.1),'#8a6048'),pz(tubo([[.25,4.300,.1],[.9,5.300,-.3],[.8,6.200,-.2]],.08),'#8a6048')]),mMadera));
  const r=reloj(x,1);r.rotation.y=-PI/2;r.position.set(1.700,3.620,-.05);o.add(r);o.scale.setScalar(s);o.rotation.y=giro;pon(o,x,z,.7*s)};
[[-14,12,1.400,.4],[19,-28,1.600,2],[-40,-14,1.800,1],[33,10,1.300,4],[-22,44,1.700,2.600]].forEach(a=>arbol(...a));
const gCip=unir([pz(cap,'#17524a',[0,5,0],[1,3.200,1]),pz(cono,'#1d6658',[0,8.600,0],[.75,4,.75]),pz(cil,'#8a6048',[0,.4,0],[.25,1.500,.25])]);
[[-50,-34],[-55,-28],[50,-40],[56,-34],[-54,38],[48,52],[4,58],[10,62],[-90,10],[95,-15],[80,55],[-70,-70]].forEach(([x,z],i)=>{const m=malla(gCip,mHoja);m.scale.setScalar(1+i%3*.35);pon(m,x,z,1.200)});
const gHuevo=unir([pz(esf,'#fff3e0',[0,2.200,0],[1.700,2.300,1.700]),pz(tubo([[-.9,2.900,1.480],[-.4,2.500,1.700],[0,3,1.620],[.5,2.600,1.670],[1,3,1.400]],.05),'#7a3a2a')]);
[[-28,-30,1.500],[42,-22,1.100],[27,42,1.300],[-46,8,.9]].forEach(([x,z,s])=>{const m=malla(gHuevo,mLiso);m.scale.setScalar(s);m.rotation.y=x;m.rotation.z=.12;pon(m,x,z,1.800*s,-.5)});
const pAlf=torno([0,0],[1.500,0],[1.500,.5],[1.100,.8],[.6,1.600],[.45,4],[.9,4.400],[.5,4.700],[.85,5.500],[.55,6.600],[.12,7.100],[0,7.400]);
const pTor=torno([0,0],[1.500,0],[1.500,.6],[1,1],[.75,4],[1.200,4.500],[1.200,5.700],[.8,5.700],[.8,5.200],[0,5.200]);
[[pAlf,'#f7e8cf',-10,-24,1.100],[pTor,'#3b1c3a',31,-38,1.500],[pAlf,'#3b1c3a',-37,32,1.500],[pTor,'#f7e8cf',46,8,1.400],[pTor,'#f7e8cf',-24,-52,1.500]].forEach(([g,c,x,z,s])=>{const m=malla(unir([pz(g,c)]),mMarmol);m.scale.setScalar(s);m.rotation.z=sin(x)*.1;pon(m,x,z,1.600*s,-.3)});
/* islas, escaleras y esferas que flotan */
const isla=(x,y,z,s,k)=>{const p=[pz(new T.ConeGeometry(4,6,9),'#9a4a38',[0,-3,0],1,[PI,0,0]),pz(cil,'#e9b060',[0,.1,0],[4.100,.4,4.100])];
  if(k%2)for(let i=0;i<11;i++)p.push(pz(caja,i%2?'#f7e8cf':'#d9253d',[2-i*.05+cos(i*.55)*2,.6+i*.62,sin(i*.55)*2],[2.200,.22,.9],[0,-i*.55,0]));
  else p.push(pz(cap,'#17524a',[-1,3.500,0],[.7,2.400,.7]),pz(esf,'#d9253d',[1.500,1.300,.6],1.100),pz(cil,'#8a6048',[1.500,2.500,.6],[.07,.8,.07],[0,0,.3]));
  const m=malla(unir(p),mRoca);m.position.set(x,y,z);m.scale.setScalar(s);flot.push({m,y,f:x});E.add(m)};
isla(-34,21,-38,1.500,1);isla(40,24,-52,2,2);isla(55,17,24,1.400,1);isla(-60,26,20,2.200,2);isla(8,30,64,1.800,1);
for(let i=0;i<14;i++){const a=i*2.400,r=26+i*3.100,m=malla(unir([pz(esf,['#d9253d','#f7e8cf','#1597a5'][i%3],[0,0,0],.5+i%4*.35)]),mLiso);m.position.set(cos(a)*r,9+i%5*3,sin(a)*r);flot.push({m,y:m.position.y,f:i*2});E.add(m)}
/* el gran ojo del cielo */
const tOjo=texto(1024,(g,w)=>{g.fillStyle='#fff6ea';g.fillRect(0,0,w,w);const cx=w*.75,cy=w/2;g.save();g.translate(cx,cy);g.scale(.5,1);
  g.strokeStyle='#e0606055';g.lineWidth=5;for(let i=0;i<26;i++){const a=i*.24+random()*.1;g.beginPath();g.moveTo(cos(a)*470,sin(a)*470);g.quadraticCurveTo(cos(a+.12)*350,sin(a+.12)*350,cos(a)*250,sin(a)*250);g.stroke()}
  const q=g.createRadialGradient(0,0,60,0,0,210);q.addColorStop(0,'#ffd27a');q.addColorStop(.4,'#1fa3a3');q.addColorStop(1,'#0b3e55');g.fillStyle=q;g.beginPath();g.arc(0,0,210,0,7);g.fill();
  g.strokeStyle='#ffffff40';g.lineWidth=4;for(let i=0;i<60;i++){const a=i*PI/30;g.beginPath();g.moveTo(cos(a)*95,sin(a)*95);g.lineTo(cos(a)*195,sin(a)*195);g.stroke()}
  g.fillStyle='#120812';g.beginPath();g.arc(0,0,92,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(-52,-60,30,0,7);g.fill();g.restore()});
const ojo=new T.Group(),mOjo=new T.MeshStandardMaterial({map:tOjo,fog:false,emissive:'#fff',emissiveMap:tOjo,emissiveIntensity:.35});
const geOjo=new T.SphereGeometry(1,40,28);geOjo.rotateY(PI);/* iris hacia +Z */
const globo=new T.Mesh(geOjo,mOjo);const giraOjo=new T.Group();giraOjo.add(globo);
const mPar=new T.MeshStandardMaterial({color:'#e2745a',side:T.DoubleSide,fog:false,emissive:'#7a2a2a',emissiveIntensity:.4});
const parA=new T.Mesh(new T.SphereGeometry(1.070,40,14,0,2*PI,0,PI/2),mPar),parB=new T.Mesh(new T.SphereGeometry(1.070,40,14,0,2*PI,PI/2,PI/2),mPar);
ojo.add(giraOjo,parA,parB);ojo.position.set(0,86,-190);ojo.scale.setScalar(30);E.add(ojo);
/* puertas por donde entra el enemigo */
const puertas=[];
for(let i=0;i<7;i++){const a=i/7*2*PI+.3,x=sin(a)*56,z=cos(a)*56,o=new T.Group(),c=['#d9253d','#1597a5','#6d3aa8','#c77f16'][i%4];
  o.add(malla(unir([pz(caja,'#f7e8cf',[-1.700,2.900,0],[.45,6,.7]),pz(caja,'#f7e8cf',[1.700,2.900,0],[.45,6,.7]),pz(caja,'#f7e8cf',[0,6,0],[4.300,.5,.9]),pz(caja,'#c9b08c',[0,.05,0],[4.300,.3,1.600])]),mMarmol));
  const v=new T.Mesh(new T.PlaneGeometry(3,5.800),new T.MeshBasicMaterial({color:'#12081c',side:T.DoubleSide}));v.position.y=2.900;o.add(v);
  const h=new T.Group();h.position.set(-1.480,.1,.1);h.add(malla(unir([pz(caja,c,[1.480,2.850,0],[2.950,5.700,.16]),pz(caja,'#1d1022',[1.480,4.100,.09],[2,2,.05]),pz(caja,'#1d1022',[1.480,1.500,.09],[2,1.800,.05]),pz(caja,c,[1.480,4.100,.12],[1.750,1.750,.05]),pz(caja,c,[1.480,1.500,.12],[1.750,1.550,.05]),pz(esf,'#ffd27a',[2.650,2.800,.2],.16)]),mMadera));
  o.add(h);o.rotation.y=a+PI;pon(o,x,z,0,-.1);puertas.push({x,z,a,h,ab:0})}

/* ---------- Personajes ---------- */
const gSon=unir([pz(torno([0,.75],[.62,.75],[.5,1.100],[.36,1.700],[.3,2],[0,2.050]),'#0f7f8a'),pz(cil,'#d9253d',[0,2,0],[.33,.2,.33]),pz(tubo([[.1,2,-.25],[.3,1.850,-.7],[.1,1.900,-1.200],[.35,1.700,-1.650]],.1),'#d9253d'),
  pz(esf,'#fffaf0',[0,2.550,0],.44),pz(esf,'#ffe9d6',[.38,2.450,.05],.3),pz(esf,'#fffaf0',[-.38,2.480,0],.32),pz(esf,'#fffaf0',[.15,2.850,-.05],.33),pz(esf,'#ffe9d6',[-.2,2.750,-.22],.32),
  pz(esf,'#1d1022',[-.15,2.560,.42],[.055,.09,.04]),pz(esf,'#1d1022',[.15,2.560,.42],[.055,.09,.04]),pz(esf,'#ffd27a',[0,1.550,.4],.06),pz(esf,'#ffd27a',[0,1.250,.49],.06)]);
const gPata=c=>unir([pz(cap,c,[0,-.4,0],[.12,.5,.12]),pz(esf,'#1d1022',[0,-.78,.08],[.15,.11,.24])]);
const gBrazo=(c,m)=>unir([pz(cap,c,[0,-.3,0],[.11,.45,.11]),pz(esf,m,[0,-.68,0],.13)]);
const persona=(g,cp,cb,cm,m=base)=>{const o=new T.Group(),l=[];o.add(malla(g,m));const gp=gPata(cp),gb=gBrazo(cb,cm);
  for(const s of[-1,1]){const p=malla(gp,m);p.position.set(.2*s,.88,0);const b=malla(gb,m);b.position.set(.46*s,1.780,0);b.rotation.z=.18*s;o.add(p,b);l.push(p,b)}o.l=l;return o};
const camina=(o,f,k)=>{const s=sin(f)*k;o.l[0].rotation.x=s;o.l[2].rotation.x=-s;o.l[1].rotation.x=-s*.8;o.l[3].rotation.x=s*.8};
const traje=[pz(torno([0,.8],[.44,.8],[.4,1.200],[.5,1.800],[.3,2.050],[0,2.050]),'#2a1730'),pz(caja,'#f7e8cf',[0,1.750,.4],[.22,.5,.1]),pz(cono,'#d9253d',[0,1.650,.47],[.07,.45,.05],[PI,0,0])];
const gOjoS=unir([...traje,pz(esf,'#fff6ea',[0,2.520,0],.5),pz(esf,'#d9253d',[0,2.520,.2],[.32,.32,.33]),pz(esf,'#120812',[0,2.520,.36],[.17,.17,.18]),pz(cil,'#1d1022',[0,2.950,0],[.62,.06,.62]),pz(torno([0,0],[.4,0],[.42,.25],[.25,.42],[0,.45]),'#1d1022',[0,2.950,0])]);
const gTrom=unir([...traje,pz(cil,'#2a1730',[0,2.150,0],[.16,.4,.16]),pz(new T.CylinderGeometry(.75,.14,1.200,18,1,true),'#e2a52e',[0,2.550,.45],1,[PI/2,0,0]),pz(new T.CylinderGeometry(.7,.1,1.100,18,1,true).scale(-1,1,1),'#7a2030',[0,2.550,.5],1,[PI/2,0,0]),pz(esf,'#e2a52e',[0,2.500,-.15],.27)]);
const gPez=unir([pz(esf,'#e2503a',[0,0,0],[.45,.6,.95]),pz(cono,'#ffb04a',[0,0,-1.150],[.12,.9,.65],[PI/2,0,0]),pz(cono,'#ffb04a',[0,.65,-.1],[.08,.6,.4]),pz(esf,'#fff6ea',[.36,.14,.5],.2),pz(esf,'#fff6ea',[-.36,.14,.5],.2),pz(esf,'#120812',[.5,.14,.58],.1),pz(esf,'#120812',[-.5,.14,.58],.1),pz(tubo([[0,.6,.3],[0,1,.4],[.1,1.200,.7]],.05),'#1d1022'),pz(esf,'#ffe27a',[.1,1.220,.74],.12)]);
const gEle=unir([pz(esf,'#8d7a94',[0,0,-.3],[1.700,1.500,2.300]),pz(esf,'#9b88a2',[0,.5,2],[1.050,1.100,1.050]),pz(tubo([[0,.4,2.800],[0,-.7,3.500],[0,-1.800,3.400],[0,-2.300,4.100]],.27),'#9b88a2'),pz(esf,'#7a6783',[1.250,.5,1.700],[.75,1.050,.15],[0,.5,0]),pz(esf,'#7a6783',[-1.250,.5,1.700],[.75,1.050,.15],[0,-.5,0]),pz(tubo([[.45,-.1,2.700],[.6,-.6,3.500],[.6,-.2,4.200]],.12),'#fff3e0'),pz(tubo([[-.45,-.1,2.700],[-.6,-.6,3.500],[-.6,-.2,4.200]],.12),'#fff3e0'),pz(esf,'#d9253d',[.7,.8,2.750],.17),pz(esf,'#d9253d',[-.7,.8,2.750],.17),pz(caja,'#d9253d',[0,1.350,-.4],[2.400,.3,2.600]),pz(new T.ConeGeometry(.75,4.500,4),'#f7e8cf',[0,3.700,-.4],1,[0,PI/4,0]),pz(esf,'#ffd27a',[0,6,-.4],.25)]);
const gZan=unir([pz(tubo([[0,.6,0],[.1,-2,.1],[0,-4,-.2],[0,-7.200,0]],.17,16),'#8d7a94'),pz(esf,'#7a6783',[.05,-3.300,-.05],.34),pz(cil,'#1d1022',[0,-7.200,0],[.4,.35,.4])]);
const zancudo=m=>{const o=new T.Group(),b=new T.Group();b.position.y=7.700;b.add(malla(gEle,m));o.l=[];for(const[x,z]of[[-1,1.300],[1,1.300],[-1,-1.800],[1,-1.800]]){const p=malla(gZan,m);p.position.set(x,-.5,z);b.add(p);o.l.push(p)}o.add(b);return o};
const gPeon=unir([pz(torno([0,0],[.55,0],[.55,.2],[.35,.4],[.2,1.200],[.36,1.300],[.2,1.400],[0,1.450]),'#fff3e0'),pz(esf,'#fff3e0',[0,1.700,0],.36),pz(cil,'#c98a22',[.5,1,.35],[.04,2.100,.04],[.5,0,0]),pz(cono,'#e8eef0',[.5,1.980,.88],[.1,.35,.1],[.5,0,0])]);
const lejos=[0,1,2].map(i=>{const o=zancudo(mat({},'arruga',.4));o.scale.setScalar(2.600+i*.5);E.add(o);return{o,a:i*2.100+.5,r:125+i*14}});

const soñ=persona(gSon,'#f7e8cf','#0f7f8a','#fffaf0');E.add(soñ);

/* ---------- Partículas y efectos ---------- */
const NP=260,part=new T.InstancedMesh(new T.TetrahedronGeometry(.2),new T.MeshBasicMaterial(),NP),dat=Array.from({length:NP},()=>({t:0,p:V(),v:V()})),O=new T.Object3D,col=new T.Color;let ip=0;
part.frustumCulled=false;for(let i=0;i<NP;i++)part.setColorAt(i,col.set('#fff'));E.add(part);
const chispas=(p,c,n=8,f=5)=>{for(let i=0;i<n;i++){const d=dat[ip];d.t=d.T=az(.35,.8);d.p.copy(p);d.v.set(az(-f,f),az(0,f*1.300),az(-f,f));part.setColorAt(ip,col.set(c));ip=(ip+1)%NP}part.instanceColor.needsUpdate=true};
const fx=[];
const onda=(p,c,r,t,dmg=0)=>{const m=new T.Mesh(new T.TorusGeometry(1,.05,6,48),new T.MeshBasicMaterial({color:c,transparent:true}));m.rotation.x=PI/2;m.position.copy(p);m.position.y=alt(p.x,p.z)+.5;E.add(m);fx.push({m,t:0,T:t,r,dmg,tipo:'onda'})};
const rayo=(a,b)=>{const p=[];for(let i=0;i<=8;i++){const q=a.clone().lerp(b,i/8);if(i&&i<8)q.add(V(az(-1,1),az(-.4,.4),az(-1,1)));p.push(q)}const c=new T.CurvePath();for(let i=0;i<8;i++)c.add(new T.LineCurve3(p[i],p[i+1]));
  const m=new T.Mesh(new T.TubeGeometry(c,32,.13,5),new T.MeshBasicMaterial({color:'#e6fbff',transparent:true,fog:false}));E.add(m);fx.push({m,t:0,T:.4,tipo:'rayo'})};

/* ---------- Sonido ---------- */
let ac,vol,mudo=leer('mudo',false);
const audio=()=>{try{if(!ac){ac=new(window.AudioContext||webkitAudioContext)();vol=ac.createGain();vol.gain.value=mudo?0:.5;vol.connect(ac.destination);
  for(const[f,d]of[[55,.2],[82.500,.13],[110.600,.07]]){const o=ac.createOscillator(),g=ac.createGain(),l=ac.createOscillator(),k=ac.createGain();o.type='triangle';o.frequency.value=f;g.gain.value=d*.5;l.frequency.value=.07+f/900;k.gain.value=d*.4;l.connect(k).connect(g.gain);o.connect(g).connect(vol);o.start();l.start()}}ac.resume().catch(()=>{})}catch{}};
const son=(f,g,t,tipo='sine',v=.2)=>{if(!ac||mudo)return;const o=ac.createOscillator(),q=ac.createGain(),n=ac.currentTime;o.type=tipo;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(max(20,g),n+t);q.gain.setValueAtTime(v,n);q.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(q).connect(vol);o.start();o.stop(n+t)};
const pintaMudo=()=>{$('ondas').style.display=mudo?'none':'';$('sonido').setAttribute('aria-pressed',!mudo)};pintaMudo();

/* ---------- Estado ---------- */
let modo='menu',dif=leer('dif',1),J,noche=1,bajas=0,cola=[],tCola=0,enes=[],peones=[],balas=[],cosas=[],lento=0,sacude=0,tiempo=0,tBotin=0,daño=0,fase=0;
let yaw=.5,pit=.3,zoom=10,zoomV=10;const foco=V(0,2,0);
const nuevo=()=>({p:V(0,0,5),vy:0,suelo:true,vida:100,ener:60,luc:100,mira:PI,tiro:0,inv:0,cd:[0,0,0,0],m:{cad:0,dano:0,vida:0,ener:0,vel:0,luc:0,doble:0}});J=nuevo();
const vMax=()=>100+J.m.vida*30;
const PODER=[{c:35,cd:12},{c:40,cd:9},{c:30,cd:6},{c:45,cd:16}];
const MEJ=[['cad','Parpadeo veloz','Disparas un 22 % más rápido.','#d9253d'],['dano','Mirada pesada','Tus disparos hacen un 30 % más de daño.','#8c1d4f'],['vida','Corazón de repuesto','30 más de vida máxima y curación completa.','#23805a'],['ener','Marea interior','Recuperas la energía un 50 % más rápido.','#0f7f8a'],['vel','Pies de viento','Corres un 12 % más rápido.','#1279b8'],['luc','Almohada de plomo','Pierdes la lucidez un 25 % más despacio.','#a8650f'],['doble','Segundo ojo','Un proyectil más en cada disparo (máximo 4).','#6d3aa8']];
let tAviso;const aviso=(t,s=2)=>{const a=$('aviso');a.textContent=t;a.style.opacity=1;clearTimeout(tAviso);tAviso=setTimeout(()=>a.style.opacity=0,s*1000)};

const TIPO={ojo:{hp:30,v:3.500,r:.75,h:1.700,pts:1},trom:{hp:26,v:3,r:.75,h:1.700,pts:1},pez:{hp:14,v:6.200,r:.95,h:0,pts:1},ele:{hp:420,v:2.400,r:2.700,h:7.700,pts:10}};
const saca=t=>{const d=puertas[random()*puertas.length|0],k=TIPO[t],m=mat({emissive:'#fff',emissiveIntensity:0},t=='ele'?'arruga':t=='pez'?'pluma':'tela');
  const o=t=='ojo'?persona(gOjoS,'#2a1730','#2a1730','#fff3e0',m):t=='trom'?persona(gTrom,'#2a1730','#2a1730','#fff3e0',m):t=='pez'?new T.Group().add(malla(gPez,m)):zancudo(m);
  const hp=k.hp*(1+noche*.09)*(.7+dif*.3);const x=d.x-sin(d.a)*1.500,z=d.z-cos(d.a)*1.500;
  o.position.set(x,alt(x,z)+(t=='pez'?2.500:0),z);E.add(o);d.ab=2;chispas(V(x,alt(x,z)+2,z),'#1d1022',10,4);
  enes.push({t,k,o,m,hp,max:hp,v:k.v*az(.88,1.120)*(1+min(noche,12)*.025),cd:az(1,2.500),f:random()*9,lev:0,y:0,des:az(-1,1),fl:0});if(t=='ele')son(90,45,1.200,'sawtooth',.25)};
const empieza=()=>{const n=4+noche*2+(dif>1?2:0);cola=[];for(let i=0;i<min(n,34);i++){const r=random();cola.push(noche>1&&r<.28?'trom':noche>2&&r<.5?'pez':'ojo')}
  if(noche%3==0)for(let i=0;i<min(noche/3,3);i++)cola.splice((i+1)*3,0,'ele');
  tCola=2;fase=1;J.ener=min(100,J.ener+30);const p=PAL[(noche-1)%PAL.length];destino=p;entorno(p);aviso('Noche '+noche);son(220,440,.8,'triangle',.2);
  guardar('partida',{noche,bajas,m:J.m,dif,vida:J.vida,luc:max(J.luc,40)});for(let i=0;i<4;i++)botin()};
let destino=PAL[0];
const gCos={vida:unir([pz(esf,'#7fb82e',[0,0,0],[.42,.4,.42]),pz(cil,'#8a6048',[0,.45,0],[.04,.25,.04],[0,0,.2]),pz(esf,'#2f7d3a',[.18,.5,0],[.18,.05,.1],[0,0,.4])]),ener:unir([pz(esf,'#35c4ee',[0,-.1,0],.36),pz(cono,'#35c4ee',[0,.35,0],[.3,.65,.3])]),luc:unir([pz(esf,'#ffc93a',[0,.1,0],[.2,.62,.05],[0,0,.3]),pz(cil,'#fff3e0',[.05,-.1,0],[.03,1.300,.03],[0,0,.3])])};
const mBri=mat({emissive:'#fff',emissiveIntensity:.12});
const botin=(p,t)=>{if(cosas.length>16)return;if(!p){const a=random()*7,r=az(8,50);p=V(cos(a)*r,0,sin(a)*r);if(hypot(p.x-LAG.x,p.z-LAG.z)<10)p.x+=22}t??=['vida','ener','luc','luc'][random()*4|0];const m=malla(gCos[t],mBri);m.scale.setScalar(1.350);m.position.set(p.x,alt(p.x,p.z)+1,p.z);E.add(m);cosas.push({m,t,f:random()*6,vida:45})};
const limpia=()=>{for(const l of[enes,peones])l.forEach(e=>E.remove(e.o));for(const l of[balas,cosas,fx])l.forEach(e=>e.pez||E.remove(e.m));J.mon=J.pez=null;soñ.l[0].rotation.z=soñ.l[2].rotation.z=0;fauna.forEach(enCasa);enes=[];peones=[];balas=[];cosas=[];fx.length=0;cola=[];lento=0};

/* ---------- Combate ---------- */
const centro=e=>V(e.o.position.x,e.o.position.y+e.k.h,e.o.position.z);
const golpea=(e,d)=>{if(e.hp<=0)return;e.hp-=d;e.fl=.12;if(e.hp<=0){bajas+=1;const c=centro(e);chispas(c,'#d9253d',e.t=='ele'?50:12,e.t=='ele'?11:6);chispas(c,'#fff3e0',8);son(300,60,.25,'square',.12);E.remove(e.o);e.m.dispose();
  if(e.t=='ele'){for(const t of['vida','ener','luc','vida'])botin(c.clone().add(V(az(-3,3),0,az(-3,3))),t);aviso('¡Cayó el zancudo!')}else if(random()<.34)botin(c);if(e.t=='pez')estalla(c,3,8,false)}};
const hiere=d=>{if(J.inv>0||modo!='juego')return;J.vida-=d*(.6+dif*.4)*(J.mon?.65:1);J.inv=.45;daño=1;sacude=.4;son(140,50,.25,'sawtooth',.2);if(J.vida<=0)muere('El ejército del insomnio te alcanzó')};
const estalla=(p,r,d,ami)=>{chispas(p,'#ffb04a',20,8);son(120,30,.5,'sawtooth',.25);if(!ami&&p.distanceTo(J.p)<r+1&&d>10)hiere(d);for(const q of peones)if(p.distanceTo(q.o.position)<r)q.hp-=d};
const gBala=new T.SphereGeometry(.24,10,8),mBala=new T.MeshBasicMaterial({color:'#fff2b8'}),mMala=new T.MeshBasicMaterial({color:'#e0203a'});
const asiento=()=>J.mon?J.mon.e.asiento+(J.mon.e.tipo=='aire'?.4:0):0;
const blanco=()=>{const fx=-sin(yaw),fz=-cos(yaw);let b=null,s=1e9;for(const e of enes){const x=e.o.position.x-J.p.x,z=e.o.position.z-J.p.z,d=hypot(x,z);if(d>58)continue;const c=(x*fx+z*fz)/(d||1);if(c<.55&&d>4)continue;const q=d*(2.200-c);if(q<s){s=q;b=e}}return b};
const dispara=()=>{if(J.pez)return lanza();const e=blanco(),o=J.p.clone().add(V(0,2.100+asiento(),0)),d=e?centro(e).sub(o).normalize():V(-sin(yaw),.02,-cos(yaw));J.tiro=.3/1.220**J.m.cad;J.mira=atan2(d.x,d.z);J.apunta=.35;
  const n=1+J.m.doble;for(let i=0;i<n;i++){const v=d.clone().applyAxisAngle(V(0,1,0),(i-(n-1)/2)*.09),m=new T.Mesh(gBala,mBala);m.scale.z=2.600;m.position.copy(o).addScaledVector(v,.8);m.lookAt(m.position.clone().add(v));E.add(m);balas.push({m,v:v.multiplyScalar(42),t:1.700,d:12*1.300**J.m.dano})}son(900,280,.12,'triangle',.1)};
const poder=i=>{if(modo!='juego'||J.cd[i]>0)return;const P=PODER[i];if(J.ener<P.c){aviso('Falta energía',.8);son(160,120,.15,'square',.08);return}
  J.ener-=P.c;J.cd[i]=P.cd;const p=J.p;
  if(i==0){lento=5.500;onda(p,'#ffd27a',40,.9);son(600,70,1.300,'sine',.3)}
  if(i==1){onda(p,'#b78bff',18,.6);son(80,500,.9,'sine',.3);for(const e of enes)if(e.o.position.distanceTo(p)<20){if(e.t=='ele')golpea(e,60+noche*4);else e.lev=2}}
  if(i==2){const l=enes.filter(e=>e.o.position.distanceTo(p)<42).sort((a,b)=>a.o.position.distanceTo(p)-b.o.position.distanceTo(p)).slice(0,6);for(const e of l){const c=centro(e);rayo(c.clone().add(V(az(-6,6),32,az(-6,6))),c);chispas(c,'#bff4ff',10);golpea(e,48+noche*3)}if(!l.length)rayo(p.clone().add(V(-sin(yaw)*8,32,-cos(yaw)*8)),p.clone().add(V(-sin(yaw)*8,0,-cos(yaw)*8)));sacude=.3;son(70,30,.8,'sawtooth',.35);son(1600,90,.2,'square',.1)}
  if(i==3){son(200,500,.5,'triangle',.3);for(let k=0;k<4;k++){const a=k*PI/2+yaw,o=new T.Group();o.add(malla(gPeon,mMarmol));o.scale.setScalar(1.250);o.position.set(p.x+sin(a)*3,0,p.z+cos(a)*3);E.add(o);peones.push({o,hp:60,t:18,cd:0,f:k,s:0});chispas(o.position.clone().setY(alt(o.position.x,o.position.z)+1),'#fff3e0',8)}}};
const salta=()=>{if(modo=='juego'&&J.suelo&&J.mon?.e.tipo!='aire'){J.vy=10.500;J.suelo=false;son(260,520,.18,'sine',.12)}};

/* ---------- Animales: montar, volar, agarrar y lanzar ---------- */
const fab=await cargar(p=>$('jugar').textContent=`Cargando animales ${Math.round(p*100)} %`),fauna=[];
const suelo=(x,z)=>max(alt(x,z),LAG.y-.7);
const enCasa=a=>{const e=a.e,q=random()*7;a.modo='libre';a.f=100;a.t=0;a.cd=0;a.vy=0;a.ang=q;a.meta=null;a.uso=0;
  if(e.tipo=='mano')a.p.set(LAG.x+cos(q)*4,LAG.y,LAG.z+sin(q)*4);else if(a.k=='tiburon'||a.k=='barramundi')a.p.set(LAG.x+cos(q)*6,3,LAG.z+sin(q)*6);
  else{const r=az(16,30);a.p.set(cos(q)*r,0,sin(q)*r);a.p.y=alt(a.p.x,a.p.z)+(e.tipo=='aire'?4:0)}a.o.visible=true};
for(const k in fab){const m=fab[k](),a={k,e:ESPECIES[k],o:new T.Group(),anima:m.anima,p:V(),inc:0};a.o.add(m.o);a.o.rotation.order='YXZ';enCasa(a);E.add(a.o);fauna.push(a)}
const cerca=()=>{let b=null,s=1e9;for(const a of fauna){if((a.modo!='libre'&&a.modo!='aliado'&&a.modo!='viene')||a.f<25)continue;const d=hypot(a.p.x-J.p.x,a.p.z-J.p.z);if(d<(a.e.tipo=='mano'?4:5.200)&&abs(a.p.y-J.p.y)<8&&d<s){s=d;b=a}}return b};
const baja=t=>{const a=J.mon;if(!a)return;J.mon=null;a.modo='aliado';a.t=14;a.uso=tiempo+.01;J.vy=6;J.suelo=false;soñ.l[0].rotation.z=soñ.l[2].rotation.z=0;if(t)aviso(t,1.200)};
const usar=()=>{if(modo!='juego')return;if(J.mon)return baja();if(J.pez)return dispara();
  const a=cerca();if(a){a.o.visible=true;if(a.e.tipo=='mano'){a.modo='mano';J.pez=a;son(300,700,.15,'sine',.2)}else{a.modo='mio';J.mon=a;a.ang=J.mira;J.p.x=a.p.x;J.p.z=a.p.z;J.p.y=max(a.p.y,suelo(a.p.x,a.p.z));J.vy=0;aviso('Montas: '+a.e.n,1.200);son(200,620,.3,'triangle',.25)}chispas(a.p.clone().add(V(0,1,0)),'#9be0b0',8);return}
  const l=fauna.filter(a=>a.modo=='libre'&&a.f>=60&&a.e.tipo!='mano').sort((a,b)=>a.uso-b.uso||a.p.distanceTo(J.p)-b.p.distanceTo(J.p))[0];
  if(l){l.modo='viene';l.t=12;l.uso=tiempo+.01;aviso('Viene: '+l.e.n,1.200);son(900,1500,.18,'sine',.2);setTimeout(()=>son(1500,1000,.25,'sine',.2),170)}else aviso('Los animales descansan',1)};
const embiste=(a,k=1)=>{if(a.cd>0)return;for(const e of enes)if(e.hp>0){const dx=e.o.position.x-a.p.x,dz=e.o.position.z-a.p.z;if(hypot(dx,dz)<a.e.r+e.k.r*.6&&abs(centro(e).y-a.p.y-.8)<(e.t=='ele'?9:3.600)){a.cd=a.e.cd;golpea(e,(a.e.daño+noche*2)*k);chispas(centro(e),'#fff3e0',6);son(170,70,.15,'square',.12);if(e.t!='ele'){e.o.position.x+=dx*.4;e.o.position.z+=dz*.4}break}}};
const vuelve=a=>{enCasa(a);a.f=0};
const mueve=(a,x,z,y,v,dt)=>{const dx=x-a.p.x,dz=z-a.p.z,d=hypot(dx,dz);if(d>.2){const q=atan2(dx,dz),g=atan2(sin(q-a.ang),cos(q-a.ang));a.ang+=clamp(g,-dt*3.200,dt*3.200);a.inc=g;const w=v*(d<3&&v>4?.6:1)*max(.25,cos(g));a.p.x+=sin(a.ang)*w*dt;a.p.z+=cos(a.ang)*w*dt}else a.inc=0;
  if(a.e.tipo=='tierra'){choca(a.p,1);a.p.y=suelo(a.p.x,a.p.z)}else a.p.y+=(y-a.p.y)*min(1,dt*2);return d};
const vive=dt=>{for(const a of fauna){const e=a.e;let v=0;a.cd-=dt;
  if(a.modo=='mio'){a.f-=e.gasto*dt;v=J.anda?1:.02;const q=atan2(sin(J.mira-a.ang),cos(J.mira-a.ang));a.inc=J.anda?q:0;if(J.anda)a.ang+=clamp(q,-dt*7,dt*7);a.p.copy(J.p);if(J.anda||e.tipo=='aire')embiste(a);if(e.da=='luc')J.luc=min(100,J.luc+3.500*dt);if(e.da=='ener')J.ener=min(100,J.ener+5*dt);if(a.f<=0){a.f=0;baja(`Se cansó: ${e.n}`)}}
  else if(a.modo=='mano'){a.ang=J.mira;v=1.500}
  else if(a.modo=='bala')v=2;
  else if(e.tipo=='mano'){a.f=min(100,a.f+dt*9);a.t+=dt;const q=a.t*.35+fauna.indexOf(a)*1.600,r=3.600+sin(a.t*.4)*1.300;a.ang=-q;a.p.set(LAG.x+cos(q)*r,LAG.y+.25+max(0,sin(a.t*.9))*.9,LAG.z+sin(q)*r);v=.5;a.o.visible=a.f>=25}
  else{a.f=min(100,a.f+dt*7);const g=suelo(a.p.x,a.p.z),dj=hypot(a.p.x-J.p.x,a.p.z-J.p.z);
    if(a.modo=='aliado'){a.t-=dt;let b=null,s=26;for(const n of enes){const d=n.o.position.distanceTo(a.p);if(d<s){s=d;b=n}}if(b){mueve(a,b.o.position.x,b.o.position.z,centro(b).y,e.v*.8,dt);v=1;embiste(a,.7)}else{if(dj>5)mueve(a,J.p.x,J.p.z,g+2.200,e.v*.7,dt);v=dj>5?.8:.02}if(a.t<=0)a.modo='libre'}
    else if(a.modo=='viene'){a.t-=dt;if(dj>3.400){mueve(a,J.p.x,J.p.z,g+1.700,e.v*1.500,dt);v=1}if(a.t<=0)a.modo='libre'}
    else if(e.tipo=='tierra'&&dj<6){v=0;a.inc=0}
    else{if(!a.meta||hypot(a.p.x-a.meta.x,a.p.z-a.meta.z)<4){const q=random()*7,r=az(12,50);a.meta=a.k=='tiburon'||a.k=='barramundi'?{x:LAG.x+cos(q)*az(3,15),z:LAG.z+sin(q)*az(3,15)}:{x:cos(q)*r,z:sin(q)*r}}
      mueve(a,a.meta.x,a.meta.z,g+(dj<14?1.700:e.sup?6+sin(tiempo*.4+a.ang)*1.500:3),e.v*(e.tipo=='tierra'?.3:.35),dt);v=.35}}
  a.anima(dt,v);if(a.modo=='mano')a.p.set(J.p.x,J.p.y+3.700,J.p.z);a.o.position.copy(a.p);if(a.modo!='bala'){a.o.rotation.y=a.ang;a.o.rotation.z+=((e.tipo=='aire'?-clamp(a.inc,-.8,.8)*.8:0)-a.o.rotation.z)*min(1,dt*5);a.o.rotation.x+=((a.modo=='mio'&&e.tipo=='aire'?-clamp(J.vy,-6,9)*.045:0)-a.o.rotation.x)*min(1,dt*5)}
  if(e.tipo=='aire'&&a.modo=='mio')a.o.position.y+=.9}};
const lanza=()=>{const a=J.pez,e=blanco();J.pez=null;J.tiro=.5;const o=a.p.clone(),d=e?centro(e).sub(o):V(-sin(yaw)*18,-2,-cos(yaw)*18),t=max(.35,d.length()/27),v=d.divideScalar(t);v.y+=9*t;a.modo='bala';a.o.rotation.set(0,atan2(v.x,v.z),0);J.mira=atan2(v.x,v.z);J.apunta=.35;balas.push({m:a.o,v,t:4,d:0,pez:a});son(240,640,.25,'sine',.25)};
const revienta=(p,a)=>{chispas(p,'#6fdcf0',34,9);chispas(p,'#ffffff',14,7);onda(p,'#8fe9ff',7,.5);sacude=.3;son(180,40,.5,'sawtooth',.3);for(const e of enes)if(e.hp>0){const c=centro(e);c.y=min(c.y,p.y+3);if(c.distanceTo(p)<6.500+e.k.r)golpea(e,65+noche*5)}vuelve(a);a.o.visible=false};
$('usar').addEventListener('pointerdown',e=>{e.preventDefault();usar()});$('usar').addEventListener('click',e=>{if(!e.detail)usar()});

/* ---------- Menús ---------- */
const PAN=['menu','mejora','pausa','fin'];
const ver=m=>{modo=m;for(const p of PAN)$(p).hidden=p!=m;$('hud').hidden=m!='juego';if(m!='juego')suelta()};
const arranca=g=>{audio();limpia();J=nuevo();noche=1;bajas=0;if(g){noche=g.noche;bajas=g.bajas;Object.assign(J.m,g.m);dif=g.dif;J.vida=g.vida;J.luc=g.luc}yaw=0;pit=.3;ver('juego');empieza();lienzo.focus({preventScroll:true})};
const muere=t=>{const r=leer('record',0),n=max(r,noche);guardar('record',n);guardar('partida',null);son(300,40,1.500,'sawtooth',.25);$('resumen').textContent=`${t}. Llegaste a la noche ${noche} con ${bajas} bajas enemigas. Tu mejor noche: ${n}.`;ver('fin')};
const menu=()=>{limpia();J=nuevo();const g=leer('partida',null);$('seguir').hidden=!g;if(g)$('seguir').textContent='Continuar en la noche '+g.noche;pintaDif();ver('menu')};
const pintaDif=()=>document.querySelectorAll('#dif button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.d==dif));
$('dif').onclick=e=>{const d=e.target.dataset.d;if(d){dif=+d;guardar('dif',dif);pintaDif()}};
const ofrece=()=>{$('mTit').textContent=`Sobreviviste la noche ${noche}`;const l=MEJ.filter(m=>m[0]!='doble'||J.m.doble<3).sort(()=>random()-.5).slice(0,3);
  $('cartas').innerHTML=l.map(m=>`<button data-m="${m[0]}" style="--c:${m[3]}"><b>${m[1]}</b><span>${m[2]}</span></button>`).join('');ver('mejora');son(330,660,.7,'triangle',.2)};
$('cartas').onclick=e=>{const b=e.target.closest('button');if(!b||modo!='mejora')return;J.m[b.dataset.m]++;J.vida=b.dataset.m=='vida'?vMax():min(vMax(),J.vida+25);J.luc=min(100,J.luc+30);noche++;ver('juego');empieza()};
$('jugar').onclick=()=>arranca();$('otra').onclick=()=>arranca();$('seguir').onclick=()=>arranca(leer('partida',null));$('inicio').onclick=$('salir').onclick=menu;
const pausa=()=>{if(modo=='juego')ver('pausa');else if(modo=='pausa')ver('juego')};$('pausar').onclick=$('volver').onclick=pausa;
$('sonido').onclick=()=>{mudo=!mudo;guardar('mudo',mudo);if(vol)vol.gain.value=mudo?0:.5;pintaMudo()};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(modo=='juego')pausa();ac?.suspend().catch(()=>{})}else ac?.resume().catch(()=>{})});

/* ---------- Controles ---------- */
const tec={},cruz={x:0,z:0},man={};
const suelta=()=>{for(const k in tec)tec[k]=0;for(const k in man)man[k]=0;dedos.clear();cruz.x=cruz.z=0;pintaCruz()};
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey)return;const k=e.code;if(modo=='juego'&&/^(Arrow|Space)/.test(k))e.preventDefault();if(e.repeat)return;tec[k]=1;
  if(k=='Space')salta();if(k=='KeyR')usar();if(/^Digit[1-4]$/.test(k))poder(+k[5]-1);if(k=='KeyP'||k=='Escape')pausa();if(k=='KeyM')$('sonido').click()});
addEventListener('keyup',e=>tec[e.code]=0);addEventListener('blur',()=>suelta());addEventListener('contextmenu',e=>e.preventDefault());
const mantiene=(id,k)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}man[k]=1});for(const x of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(x,()=>man[k]=0);
  b.addEventListener('click',e=>{if(!e.detail){man[k]=1;setTimeout(()=>man[k]=0,200)}})};
mantiene('girIzq','gi');mantiene('girDer','gd');mantiene('zMas','zi');mantiene('zMenos','zo');mantiene('disparo','f');mantiene('saltar','s');
const toca=(id,f)=>{$(id).addEventListener('pointerdown',e=>{e.preventDefault();f()});$(id).addEventListener('click',e=>{if(!e.detail)f()})};
toca('saltar',salta);for(let i=0;i<4;i++)toca('p'+i,()=>poder(i));
const cr=$('cruz'),fl=[...cr.children];
const pintaCruz=()=>{fl[0].classList.toggle('on',cruz.z<-.3);fl[1].classList.toggle('on',cruz.x<-.3);fl[2].classList.toggle('on',cruz.x>.3);fl[3].classList.toggle('on',cruz.z>.3)};
let idCruz=null;const mueveCruz=e=>{const b=cr.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,z=e.clientY-b.top-b.height/2;if(hypot(x,z)<12)cruz.x=cruz.z=0;else{const a=Math.round(atan2(z,x)/(PI/4))*PI/4;cruz.x=cos(a);cruz.z=sin(a)}pintaCruz()};
cr.addEventListener('pointerdown',e=>{e.preventDefault();idCruz=e.pointerId;try{cr.setPointerCapture(idCruz)}catch{}mueveCruz(e)});cr.addEventListener('pointermove',e=>{if(e.pointerId==idCruz)mueveCruz(e)});
for(const x of['pointerup','pointercancel','lostpointercapture'])cr.addEventListener(x,e=>{if(e.pointerId==idCruz){idCruz=null;cruz.x=cruz.z=0;pintaCruz()}});
const dedos=new Map();
lienzo.addEventListener('pointerdown',e=>{lienzo.focus({preventScroll:true});try{lienzo.setPointerCapture(e.pointerId)}catch{}dedos.set(e.pointerId,{x:e.clientX,y:e.clientY});if(e.pointerType=='mouse'&&e.button==0)man.f=1});
lienzo.addEventListener('pointermove',e=>{const d=dedos.get(e.pointerId);if(!d)return;const s=e.pointerType=='mouse'?.0055:.0075;
  if(dedos.size>=2){const[a,b]=[...dedos.values()],q=hypot(a.x-b.x,a.y-b.y);d.x=e.clientX;d.y=e.clientY;const w=hypot(a.x-b.x,a.y-b.y);zoom=clamp(zoom*q/max(w,1),1,24)}
  else{yaw-=(e.clientX-d.x)*s;pit=clamp(pit+(e.clientY-d.y)*s*.8,-.45,1.450);d.x=e.clientX;d.y=e.clientY}});
for(const x of['pointerup','pointercancel','lostpointercapture'])lienzo.addEventListener(x,e=>{dedos.delete(e.pointerId);if(e.pointerType=='mouse')man.f=0});
lienzo.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*1.001**(e.deltaY*(e.deltaMode?30:1)),1,24)},{passive:false});
for(const x of['gesturestart','touchmove'])document.addEventListener(x,e=>{if(modo=='juego'&&e.cancelable)e.preventDefault()},{passive:false});

/* ---------- Simulación ---------- */
const choca=(p,r)=>{for(const o of obst){const x=p.x-o.x,z=p.z-o.z,d=hypot(x,z),q=o.r+r;if(d<q&&d>.001){p.x=o.x+x/d*q;p.z=o.z+z/d*q}}};
const gira=(a,b,k)=>a+atan2(sin(b-a),cos(b-a))*min(1,k);
const paso=dt=>{
  /* jugador */
  let x=(tec.KeyD||tec.ArrowRight?1:0)-(tec.KeyA||tec.ArrowLeft?1:0)+cruz.x,z=(tec.KeyS||tec.ArrowDown?1:0)-(tec.KeyW||tec.ArrowUp?1:0)+cruz.z;const n=hypot(x,z);J.anda=n>.1;
  if(J.anda){x/=n;z/=n;const v=(J.mon?J.mon.e.v:7.800)*1.120**J.m.vel*dt,dx=x*cos(yaw)+z*sin(yaw),dz=z*cos(yaw)-x*sin(yaw);J.p.x+=dx*v;J.p.z+=dz*v;if(!(J.apunta>0))J.mira=gira(J.mira,atan2(dx,dz),dt*12)}
  if(!(J.mon?.e.tipo=='aire'&&J.p.y>alt(J.p.x,J.p.z)+6))choca(J.p,J.mon?1.200:.6);const r=hypot(J.p.x,J.p.z);if(r>LIM){J.p.x*=LIM/r;J.p.z*=LIM/r}
  const s=alt(J.p.x,J.p.z)+.17*(r<11);if(J.mon?.e.tipo=='aire'){const h=max(s,LAG.y)+1.300,q=man.s||tec.Space?9:J.p.y>h+.3?-4.500:(h-J.p.y)*4;J.vy+=(q-J.vy)*min(1,dt*4);J.p.y=clamp(J.p.y+J.vy*dt,h-.6,30);if(J.p.y>=30)J.vy=min(0,J.vy);J.suelo=false}
  else if(J.vy-=25*dt,J.p.y+=J.vy*dt,J.p.y<=s||(J.suelo&&J.p.y<s+.6)){J.p.y=s;J.vy=0;J.suelo=true}else J.suelo=false;
  J.apunta=max(0,(J.apunta||0)-dt);J.inv-=dt;J.tiro-=dt;if((man.f||tec.KeyF)&&J.tiro<=0)dispara();
  J.ener=min(100,J.ener+3.200*1.500**J.m.ener*dt);J.luc=max(0,J.luc-(1.150*.75**J.m.luc)*(.7+dif*.3)*dt);
  if(J.luc<=0){J.vida-=5*dt;daño=max(daño,.5);if(J.vida<=0){muere('Perdiste la lucidez');return}}
  J.cd=J.cd.map(c=>max(0,c-dt));
  vive(dt);
  /* oleada */
  lento=max(0,lento-dt);const k=lento>0?.22:1,de=dt*k;
  if(cola.length){tCola-=de;if(tCola<=0&&enes.length<22){saca(cola.shift());tCola=max(.5,1.900-noche*.09)}}
  else if(!enes.length&&fase==1){fase=2;tCola=1.800;aviso('Amanece')}
  else if(fase==2&&(tCola-=dt)<=0){fase=0;ofrece();return}
  if((tBotin-=dt)<0){tBotin=8;botin()}
  /* enemigos */
  for(const e of enes){if(e.hp<=0)continue;const p=e.o.position;e.fl=max(0,e.fl-dt);e.m.emissiveIntensity=e.fl>0?.75:0;e.f+=de*e.v*1.900;const g=alt(p.x,p.z);
    if(e.lev>0){e.lev-=dt;e.y=min(9,e.y+dt*9);e.o.rotation.x+=dt*2;p.y=g+e.y;if(e.lev<=0)e.cae=0;continue}
    if(e.y>0){e.cae+=dt*32;e.y-=e.cae*dt;if(e.y<=0){e.y=0;e.o.rotation.x=0;chispas(p,'#b78bff',8);son(90,40,.2,'square',.1);golpea(e,46+noche*3);if(e.hp<=0)continue}p.y=g+e.y;continue}
    let t=J.p,obj=null,d=hypot(J.p.x-p.x,J.p.z-p.z);if(e.t!='ele')for(const q of peones){const w=hypot(q.o.position.x-p.x,q.o.position.z-p.z);if(w<d){d=w;t=q.o.position;obj=q}}
    let vx=(t.x-p.x)/(d||1),vz=(t.z-p.z)/(d||1);e.o.rotation.y=gira(e.o.rotation.y,atan2(vx,vz),de*6);e.cd-=de;let v=e.v;
    if(e.t=='trom'){if(d<9)v*=-.7;else if(d<17){const a=vx;vx=vz*e.des;vz=-a*e.des;v*=.6}
      if(e.cd<=0&&d<34){e.cd=az(2,3);const o=V(p.x+sin(e.o.rotation.y),p.y+2.500,p.z+cos(e.o.rotation.y)),w=V(t.x,t.y+1.200,t.z).sub(o).normalize(),m=new T.Mesh(gBala,mMala);m.scale.setScalar(1.500);m.position.copy(o);E.add(m);balas.push({m,v:w.multiplyScalar(15),t:3.500,d:9,mala:1});son(420,310,.2,'sawtooth',.07)}}
    else if(e.t=='ojo'){if(d<1.900){v=0;if(e.cd<=0){e.cd=1.100;e.o.l[1].rotation.x=-2;if(obj)obj.hp-=14;else if(J.p.y-p.y<2.200)hiere(10)}}}
    else if(e.t=='pez'){p.y+=(t.y+1.600+min(d*.12,2.500)+sin(e.f*.5)*.4-p.y)*min(1,de*3);if(d<1.700&&abs(p.y-t.y-1.200)<2.200){const c=p.clone();e.hp=0;E.remove(e.o);e.m.dispose();estalla(c,3,18,false);continue}}
    else{if(d<6.500)v=0;if(e.cd<=0&&d<14){e.cd=3.400;onda(p,'#ffe0a0',17,1.150,24);sacude=.5;son(60,25,.7,'sawtooth',.4);chispas(p,'#e9a857',24,9)}}
    p.x+=vx*v*de;p.z+=vz*v*de;for(const q of enes)if(q!=e&&q.hp>0){const a=p.x-q.o.position.x,b=p.z-q.o.position.z,c=hypot(a,b),w=(e.k.r+q.k.r)*.9;if(c<w&&c>.001){p.x+=a/c*(w-c)*.3;p.z+=b/c*(w-c)*.3}}
    if(e.t!='pez'){if(e.t!='ele')choca(p,.5);p.y=alt(p.x,p.z);if(e.t=='ele')e.o.l.forEach((l,i)=>l.rotation.x=sin(e.f*.55+(i==0||i==3?0:PI))*.2*(v?1:.15));else camina(e.o,e.f,v?.75:.1)}else e.o.rotation.z=sin(e.f)*.15}
  enes=enes.filter(e=>e.hp>0);
  /* peones */
  for(const q of peones){const p=q.o.position;q.t-=dt;q.cd-=dt;q.f+=dt*9;let b=null,d=1e9;for(const e of enes){const w=hypot(e.o.position.x-p.x,e.o.position.z-p.z);if(w<d){d=w;b=e}}
    const t=b?b.o.position:J.p,w=hypot(t.x-p.x,t.z-p.z),lej=b?b.k.r+1.100:4;if(w>lej){p.x+=(t.x-p.x)/w*6.500*dt;p.z+=(t.z-p.z)/w*6.500*dt}else if(b&&q.cd<=0){q.cd=.7;q.s=1;golpea(b,14+noche);son(700,300,.08,'square',.05)}
    q.o.rotation.y=gira(q.o.rotation.y,atan2(t.x-p.x,t.z-p.z),dt*8);q.s=max(0,q.s-dt*4);q.o.rotation.x=q.s*.5;choca(p,.5);p.y=alt(p.x,p.z)+abs(sin(q.f))*.4;if(q.t<=0||q.hp<=0){chispas(p.clone().add(V(0,1,0)),'#fff3e0',10);E.remove(q.o);q.fin=1}}
  peones=peones.filter(q=>!q.fin);
  /* balas */
  for(const b of balas){const q=b.mala?de:dt,p=b.m.position,pasos=2;b.t-=q;for(let i=0;i<pasos&&b.t>0;i++){p.addScaledVector(b.v,q/pasos);if(b.pez){b.v.y-=18*q/pasos;b.pez.p.copy(p);b.m.rotation.x+=q*5;if(p.y<=suelo(p.x,p.z)+.3||enes.some(e=>e.hp>0&&p.distanceTo(centro(e))<e.k.r+1)){b.t=0;revienta(p.clone(),b.pez)}else if(b.t<=q)vuelve(b.pez);continue}
      if(p.y<alt(p.x,p.z)){b.t=0;chispas(p,'#e9a857',3,2);break}
      if(b.mala){if(p.distanceTo(V(J.p.x,J.p.y+1.300,J.p.z))<1){hiere(b.d);b.t=0}for(const w of peones)if(b.t>0&&p.distanceTo(w.o.position)<1.500){w.hp-=b.d;b.t=0}}
      else for(const e of enes)if(e.hp>0&&p.distanceTo(centro(e))<e.k.r+.4){golpea(e,b.d);chispas(p,'#fff2b8',4,3);b.t=0;break}}
    if(b.t<=0&&!b.pez)E.remove(b.m)}
  balas=balas.filter(b=>b.t>0);enes=enes.filter(e=>e.hp>0);
  /* provisiones */
  for(const c of cosas){c.vida-=dt;const p=c.m.position,d=hypot(p.x-J.p.x,p.z-J.p.z);if(d<3.500){p.x+=(J.p.x-p.x)*dt*5;p.z+=(J.p.z-p.z)*dt*5}
    if(d<1.300){c.vida=-1;if(c.t=='vida')J.vida=min(vMax(),J.vida+22);if(c.t=='ener')J.ener=min(100,J.ener+30);if(c.t=='luc')J.luc=min(100,J.luc+28);chispas(p,{vida:'#9be04a',ener:'#35c4ee',luc:'#ffc93a'}[c.t],10,4);son(520,1040,.2,'sine',.18)}if(c.vida<=0)E.remove(c.m)}
  cosas=cosas.filter(c=>c.vida>0)};

/* ---------- Dibujo por cuadro ---------- */
const rg=$('radar').getContext('2d'),tmp=V(),cA=new T.Color,H={};
const pon2=(id,v)=>{if(H[id]!==v){H[id]=v;$(id).textContent=v}},bar=(id,v)=>{v=clamp(v,0,1).toFixed(3);if(H[id]!==v){H[id]=v;$(id).style.transform=`scaleX(${v})`}};
const hud=()=>{bar('bVida',J.vida/vMax());bar('bEner',J.ener/100);bar('bLuc',J.luc/100);pon2('nVida',max(0,Math.ceil(J.vida))+'');pon2('nEner',J.ener|0);pon2('nLuc',Math.ceil(J.luc));pon2('tNoche','Noche '+noche);pon2('tInfo',`${cola.length+enes.length} enemigos · ${bajas} bajas`);
  PODER.forEach((P,i)=>{const b=$('p'+i),v=(J.cd[i]/P.cd).toFixed(2);if(H['c'+i]!==v){H['c'+i]=v;b.style.setProperty('--cd',v)}const s=J.ener<P.c;if(H['s'+i]!==s){H['s'+i]=s;b.classList.toggle('seco',s)}});
  const j=enes.find(e=>e.t=='ele');$('jefe').hidden=!j;if(j)bar('bJefe',j.hp/j.max);
  const b=modo=='juego'&&blanco();if(b){tmp.copy(centro(b)).project(cam);$('mira').toggleAttribute('hidden',tmp.z>1);$('mira').style.transform=`translate(${(tmp.x+1)/2*innerWidth}px,${(1-tmp.y)/2*innerHeight}px)`}else $('mira').setAttribute('hidden','');
  rg.clearRect(0,0,172,172);rg.fillStyle='#ffffff26';rg.beginPath();rg.moveTo(86,86);rg.arc(86,86,84,-PI/2-.5,-PI/2+.5);rg.fill();
  const pt=(p,c,r)=>{let x=p.x-J.p.x,z=p.z-J.p.z,a=x*cos(yaw)-z*sin(yaw),b=x*sin(yaw)+z*cos(yaw),d=hypot(a,b),k=min(1.500,76/(d||1));rg.fillStyle=c;rg.beginPath();rg.arc(86+a*k,86+b*k,r,0,7);rg.fill()};
  fauna.forEach(a=>{if(a.modo!='mio'&&a.modo!='mano'&&a.o.visible)pt(a.p,a.e.tipo=='mano'?'#8fe9ff':'#5fe39a',a.e.tipo=='mano'?3:6)});
  let tx='Llamar animal',ba=0;if(J.mon){tx='Bajar: '+J.mon.e.n;ba=J.mon.f/100}else if(J.pez){tx='Lanzar '+J.pez.e.n;ba=1}else{const c=cerca();if(c){tx=(c.e.tipo=='mano'?'Agarrar ':'Montar ')+c.e.n;ba=1}}if(H.tx!==tx){H.tx=tx;$('usar').lastElementChild.textContent=tx}ba=ba.toFixed(2);if(H.ba!==ba){H.ba=ba;$('usar').firstElementChild.style.transform=`scaleX(${ba})`}
  const CC={vida:'#9be04a',ener:'#35c4ee',luc:'#ffc93a'};cosas.forEach(c=>pt(c.m.position,CC[c.t],5));peones.forEach(q=>pt(q.o.position,'#fff',5));enes.forEach(e=>pt(e.o.position,'#ff3b52',e.t=='ele'?12:7));rg.fillStyle='#fff';rg.beginPath();rg.moveTo(86,76);rg.lineTo(93,95);rg.lineTo(79,95);rg.fill()};
let ant=performance.now(),lentos=0,cuadros=0;
const cuadro=t=>{requestAnimationFrame(cuadro);const real=(t-ant)/1000,dt=clamp(real,0,.05);ant=t;
  if(modo=='juego'){if(++cuadros>60&&real<.5){lentos=real>.03?lentos+1:max(0,lentos-.5);if(lentos>70&&calidad>.7){lentos=0;calidad=max(.7,calidad*.78);R.setPixelRatio(calidad);ajustar();if(calidad<1&&R.shadowMap.enabled){R.shadowMap.enabled=false;E.traverse(o=>{if(o.material)o.material.needsUpdate=true})}}}
    paso(dt)}
  const quieto=modo=='pausa'||modo=='mejora';if(!quieto)tiempo+=dt;
  uC.t.value=calma?0:tiempo;nAgua.offset.set(tiempo*.012,tiempo*.017);cA.set(destino[0]);uC.a.value.lerp(cA,dt*.8);cA.set(destino[1]);uC.b.value.lerp(cA,dt*.8);E.fog.color.copy(uC.b.value);cA.set(destino[2]);sol.color.lerp(cA,dt*.8);
  if(!quieto){
    for(const f of flot){f.m.position.y=f.y+sin(tiempo*.5+f.f)*1.200;f.m.rotation.y+=dt*.08}
    for(const l of lejos){l.a+=dt*.012;const x=sin(l.a)*l.r,z=cos(l.a)*l.r;l.o.position.set(x,alt(x,z)-1,z);l.o.rotation.y=l.a+PI/2;l.o.l.forEach((p,i)=>p.rotation.x=sin(tiempo*.8+(i==0||i==3?0:PI))*.14)}
    for(const p of puertas){p.ab=max(0,p.ab-dt);p.h.rotation.y+=((p.ab>0?-1.900:-.12)-p.h.rotation.y)*min(1,dt*6)}
    const pa=max(0,1-abs(tiempo%7-6.700)/.16),ab=.62*(1-pa)+.02;parA.rotation.x=-ab*.95;parB.rotation.x=ab*.7;ojo.lookAt(0,20,0);giraOjo.lookAt(J.p.x*2.500,J.p.y,J.p.z*2.500);
    dat.forEach((d,i)=>{if(d.t>0){d.t-=dt;d.v.y-=12*dt;d.p.addScaledVector(d.v,dt);O.position.copy(d.p);O.rotation.set(d.t*9,d.t*7,0);O.scale.setScalar(max(0,d.t/d.T)*1.300)}else O.scale.setScalar(0);O.updateMatrix();part.setMatrixAt(i,O.matrix)});part.instanceMatrix.needsUpdate=true;
    for(let i=fx.length;i--;){const f=fx[i];f.t+=dt;const k=f.t/f.T;f.m.material.opacity=max(0,1-k);if(f.tipo=='onda'){const r=max(.1,f.r*k);f.m.scale.set(r,r,f.dmg?12:5);if(f.dmg&&modo=='juego'&&abs(hypot(J.p.x-f.m.position.x,J.p.z-f.m.position.z)-r)<1.100&&J.p.y<alt(J.p.x,J.p.z)+1){hiere(f.dmg);f.dmg=0}}if(k>=1){E.remove(f.m);f.m.geometry.dispose();f.m.material.dispose();fx.splice(i,1)}}
    for(const c of cosas){c.m.rotation.y+=dt*2;c.m.position.y=alt(c.m.position.x,c.m.position.z)+1.200+sin(tiempo*3+c.f)*.2}
  }
  if(modo=='menu'||modo=='fin'){J.p.y=alt(J.p.x,J.p.z)+(modo=='menu'?.17:0)}
  if(modo!='juego'&&!quieto)vive(dt);
  soñ.position.copy(J.p);soñ.position.y+=J.mon?asiento()+(J.mon.e.tipo=='aire'?.1:-.55):0;soñ.rotation.y=J.mira;if(J.mon){const l=soñ.l;l[0].rotation.set(-.9,0,-.75);l[2].rotation.set(-.9,0,.75);l[1].rotation.x=l[3].rotation.x=J.apunta>0?-1.550:-.7}else if(J.pez){camina(soñ,tiempo*12,J.anda?.9:.06);soñ.l[1].rotation.x=soñ.l[3].rotation.x=-2.900}
  else if(modo=='juego'){if(!J.suelo){camina(soñ,1.200,.8)}else camina(soñ,tiempo*12,J.anda?.9:.06);if(J.apunta>0&&!J.pez&&!J.mon)soñ.l[3].rotation.x=-1.550}soñ.rotation.x=modo=='fin'?-1.300:0;
  /* cámara 360 */
  if(modo=='juego'){const g=(man.gi||tec.KeyQ?1:0)-(man.gd||tec.KeyE?1:0);yaw+=g*dt*2.300;const z=(man.zo||tec.Minus||tec.NumpadSubtract?1:0)-(man.zi||tec.Equal||tec.NumpadAdd?1:0);zoom=clamp(zoom*(1+z*dt*1.700),1,24)}
  let yw=yaw,pt=pit,zz=zoom;if(modo=='menu'){yw=.25+(calma?0:sin(tiempo*.12)*.5);pt=-.1;zz=8.500;soñ.rotation.y=yw+.35}
  zoomV+=(zz-zoomV)*min(1,dt*9);tmp.copy(J.p);tmp.y+=modo=='menu'?2.200:2.500+asiento();foco.lerp(tmp,min(1,dt*14));const c=cos(pt);
  soñ.visible=zoomV>1.900;const dd=zoomV<1.900?.05:zoomV;cam.position.set(foco.x+sin(yw)*c*dd,foco.y+sin(pt)*dd,foco.z+cos(yw)*c*dd);const gy=alt(cam.position.x,cam.position.z)+.6;if(cam.position.y<gy)cam.position.y=gy;
  cam.lookAt(foco.x-sin(yw)*c*6,foco.y-sin(pt)*6+(modo=='menu'?.6:0),foco.z-cos(yw)*c*6);
  if(sacude>0&&!quieto){sacude-=dt;if(!calma){cam.rotation.z+=sin(t*.08)*sacude*.06;cam.position.y+=sin(t*.11)*sacude*.35}}
  if(modo=='juego'&&J.luc<30&&!calma)cam.rotation.z+=sin(tiempo*1.300)*(30-J.luc)*.004;
  sol.position.set(J.p.x+30,55,J.p.z+28);sol.target.position.copy(J.p);
  daño=max(0,daño-dt*2.200);const ve=$('velo'),vc=daño>0?'#d9253d':lento>0?'#e9a857':'#3d1a66',vo=(modo!='juego'?0:daño>0?daño:lento>0?.7:J.luc<30?(30-J.luc)/30:0).toFixed(2);if(H.vo!==vo+vc){H.vo=vo+vc;ve.style.setProperty('--c',vc);ve.style.opacity=vo}
  if(modo=='juego'||quieto)hud();
  const vm=modo=='menu'?(innerWidth>innerHeight?1:2):0;if(H.vm!==vm+'x'+innerWidth+innerHeight){H.vm=vm+'x'+innerWidth+innerHeight;const w=innerWidth,h=innerHeight;vm?cam.setViewOffset(w,h,vm==1?-w*.2:w*.08,vm==1?0:h*.1,w,h):cam.clearViewOffset()}
  R.render(E,cam)};
menu();$('jugar').disabled=false;$('jugar').textContent='Empezar a soñar';requestAnimationFrame(cuadro);
/*prueba*/
};
try{await iniciar()}catch(e){console.error(e);falla('Este navegador no pudo iniciar los gráficos 3D (WebGL). Prueba con una versión reciente de Chrome, Safari o Firefox.')}