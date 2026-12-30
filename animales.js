// Carga los modelos y prepara cada animal: suaviza la malla, le pone pelo o plumas y lo anima.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as clonar} from 'three/addons/utils/SkeletonUtils.js';
import {mat} from './materiales.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

// tipo: tierra | aire | mano.  L: largo en metros.  asiento: altura del jinete.  v: velocidad.
export const ESPECIES={
  caballo:   {n:'caballo',   tipo:'tierra',L:5.8, asiento:2.0,v:15,  daño:30,r:2.4,cd:.45,gasto:2.6,f:'caballo',sup:'pelo'},
  zorro:     {n:'zorro',     tipo:'tierra',L:5.6, asiento:1.6,v:13.5,daño:24,r:2.7,cd:.30,gasto:2.6,f:'zorro',sup:'pelo'},
  guacamaya: {n:'guacamaya', tipo:'aire',  L:5.0, asiento:.05, v:15,  daño:20,r:2.8,cd:.40,gasto:4,f:'guacamaya',sup:'pluma'},
  ciguena:   {n:'cigüeña',   tipo:'aire',  L:5.6, asiento:-.1, v:18,  daño:16,r:2.8,cd:.40,gasto:4,f:'ciguena',sup:'pluma'},
  flamenco:  {n:'flamenco',  tipo:'aire',  L:6.4, asiento:-.1, v:14,  daño:14,r:2.6,cd:.45,gasto:3.4,f:'flamenco',sup:'pluma',da:'luc'},
  barramundi:{n:'barramundi',tipo:'aire',  L:5.2, asiento:.15, v:14,  daño:28,r:2.8,cd:.50,gasto:3.4,f:'barramundi',da:'ener'},
  tiburon:   {n:'tiburón',   tipo:'aire',  L:7.5, asiento:.35, v:16,  daño:55,r:3.4,cd:.60,gasto:5,f:'tiburon'},
  payaso:    {n:'pez payaso',tipo:'mano',L:1.25,f:'peces',nodo:0},
  azul:      {n:'cirujano azul',tipo:'mano',L:1.25,f:'peces',nodo:1},
  amarillo:  {n:'cirujano amarillo',tipo:'mano',L:1.25,f:'peces',nodo:3},
  moro:      {n:'ídolo moro',tipo:'mano',L:1.25,f:'peces',nodo:2}
};

/* Subdivisión de Loop sobre todas las poses a la vez */
const subdivide=({n,idx,capas,col})=>{
  const ar=new Map(),vec=Array.from({length:n},()=>new Set()),bor=Array.from({length:n},()=>[]),id=(a,b,o)=>{const k=a<b?a*n+b:b*n+a;let e=ar.get(k);if(!e)ar.set(k,e={i:n+ar.size,a,b,o:[]});e.o.push(o);return e.i};
  const nue=[];for(let t=0;t<idx.length;t+=3){const a=idx[t],b=idx[t+1],c=idx[t+2],x=id(a,b,c),y=id(b,c,a),z=id(c,a,b);nue.push(a,x,z,x,b,y,z,y,c,x,y,z);vec[a].add(b).add(c);vec[b].add(a).add(c);vec[c].add(a).add(b)}
  for(const e of ar.values())if(e.o.length!=2){bor[e.a].push(e.b);bor[e.b].push(e.a)}
  const m=n+ar.size,W=new Array(m);
  for(let i=0;i<n;i++){const q=bor[i],v=[...vec[i]],k=v.length;if(q.length==2)W[i]=[i,.75,q[0],.125,q[1],.125];else if(q.length||k<3)W[i]=[i,1];else{const b=k==3?3/16:3/(8*k);W[i]=[i,1-k*b];for(const j of v)W[i].push(j,b)}}
  for(const e of ar.values())W[e.i]=e.o.length==2?[e.a,.375,e.b,.375,e.o[0],.125,e.o[1],.125]:[e.a,.5,e.b,.5];
  const pasa=c=>{const r=new Float32Array(m*3);for(let i=0;i<m;i++){const w=W[i];for(let j=0;j<w.length;j+=2){const s=w[j]*3,f=w[j+1];r[i*3]+=c[s]*f;r[i*3+1]+=c[s+1]*f;r[i*3+2]+=c[s+2]*f}}return r};
  const rc=new Float32Array(m*3);rc.set(col);for(const e of ar.values())for(let k=0;k<3;k++)rc[e.i*3+k]=(col[e.a*3+k]+col[e.b*3+k])/2;
  return {n:m,idx:nue,capas:capas.map(pasa),col:rc}};
/* Une vértices repetidos para poder suavizar */
const suelda=(capas,col,idx)=>{const mapa=new Map(),re=[],de=[],c=capas[0],d=capas[capas.length>>1],n=c.length/3;
  for(let i=0;i<n;i++){const k=[c[i*3],c[i*3+1],c[i*3+2],d[i*3],d[i*3+1],d[i*3+2]].map(v=>Math.round(v*50)).join();if(!mapa.has(k)){mapa.set(k,de.length);de.push([])}re[i]=mapa.get(k);de[re[i]].push(i)}
  const ap=(o,med)=>{const r=new Float32Array(de.length*3);de.forEach((l,j)=>{for(let k=0;k<3;k++){let s=0;for(const i of l)s+=o[i*3+k];r[j*3+k]=med?s/l.length:o[l[0]*3+k]}});return r};
  const ni=[];for(let t=0;t<idx.length;t+=3){const a=re[idx[t]],b=re[idx[t+1]],q=re[idx[t+2]];if(a!=b&&b!=q&&a!=q)ni.push(a,b,q)}
  return {n:de.length,idx:ni,capas:capas.map(x=>ap(x)),col:ap(col,true)}};

const colorDeImagen=(img,uv,idx,n)=>{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);const d=g.getImageData(0,0,c.width,c.height).data,r=new Float32Array(n*3),q=new T.Color();
  for(let t=0;t<idx.length;t+=3){let u=0,v=0;for(let k=0;k<3;k++){u+=uv.getX(idx[t+k])/3;v+=uv.getY(idx[t+k])/3}const p=((Math.min(.999,Math.max(0,v))*c.height|0)*c.width+(Math.min(.999,Math.max(0,u))*c.width|0))*4;q.setRGB(d[p]/255,d[p+1]/255,d[p+2]/255,T.SRGBColorSpace);for(let k=0;k<3;k++)q.toArray(r,idx[t+k]*3)}return r};

/* Convierte un modelo animado de pocas caras en una malla orgánica con poses */
const organico=(gltf,e)=>{let ma;gltf.scene.updateMatrixWorld(true);gltf.scene.traverse(o=>{if(o.isMesh)ma=o});const g=ma.geometry,P=g.attributes.position,n=P.count,idx=g.index?[...g.index.array]:Array.from({length:n},(_,i)=>i),v=V();let capas=[],col;
  if(ma.isSkinnedMesh){const mx=new T.AnimationMixer(gltf.scene),c=gltf.animations.find(a=>/run/i.test(a.name));mx.clipAction(c).play();const K=12;for(let f=0;f<K;f++){mx.setTime(f/K*c.duration);gltf.scene.updateMatrixWorld(true);const a=new Float32Array(n*3);for(let i=0;i<n;i++)ma.getVertexPosition(i,v).applyMatrix4(ma.matrixWorld).toArray(a,i*3);capas.push(a)}col=colorDeImagen(ma.material.map.image,g.attributes.uv,idx,n)}
  else{for(const m of g.morphAttributes.position){const a=new Float32Array(n*3);for(let i=0;i<n;i++){v.fromBufferAttribute(m,i);if(g.morphTargetsRelative)v.add(V().fromBufferAttribute(P,i));v.toArray(a,i*3)}capas.push(a)}const C=g.attributes.color;col=new Float32Array(n*3);for(let i=0;i<n;i++){col[i*3]=C.getX(i);col[i*3+1]=C.getY(i);col[i*3+2]=C.getZ(i)}}
  // centra y escala: largo L, patas en el suelo o cuerpo en el centro
  let s=suelda(capas,col,idx);const b=new T.Box3();for(const c of s.capas)for(let i=0;i<c.length;i+=3)b.expandByPoint(v.set(c[i],c[i+1],c[i+2]));
  const ej=b.getSize(V()),k=e.L/Math.max(ej.z,ej.x*.75),cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2;let cy=b.min.y;if(e.tipo!='tierra'){cy=0;for(const c of s.capas){let q=0,w=0;for(let i=0;i<c.length;i+=3)if(Math.abs(c[i]-cx)<ej.x*.07){q+=c[i+1];w++}cy+=q/w/s.capas.length}}
  for(const c of s.capas)for(let i=0;i<c.length;i+=3){c[i]=(c[i]-cx)*k;c[i+1]=(c[i+1]-cy)*k;c[i+2]=(c[i+2]-cz)*k}
  s=subdivide(subdivide(s));const h=new T.BufferGeometry(),q=new T.BufferGeometry();h.setIndex(s.idx);q.setIndex(s.idx);const nor=[];let quieta=0,men=1e9;
  s.capas.forEach((c,i)=>{q.setAttribute('position',new T.BufferAttribute(c,3));q.deleteAttribute('normal');q.computeVertexNormals();nor.push(q.attributes.normal.clone());let a=1e9,z=-1e9;for(let j=0;j<c.length;j+=3)if(c[j+1]<e.L*.2){a=Math.min(a,c[j+2]);z=Math.max(z,c[j+2])}if(z-a<men&&z>a){men=z-a;quieta=i}});
  h.setAttribute('position',new T.BufferAttribute(s.capas[0],3));h.setAttribute('normal',nor[0]);h.setAttribute('color',new T.BufferAttribute(s.col,3));
  h.morphAttributes.position=s.capas.map(c=>new T.BufferAttribute(c,3));h.morphAttributes.normal=nor;h.computeBoundingSphere();h.boundingSphere.radius*=1.5;
  const m=mat({side:T.DoubleSide},e.sup);
  return ()=>{const o=new T.Mesh(h,m);o.castShadow=o.receiveShadow=true;const K=s.capas.length;let f=Math.random()*K;return {o,anima(dt,vel){if(e.tipo=='tierra'&&vel<.05)f=quieta;else f=(f+dt*K*(e.tipo=='tierra'?.45+vel*1.15:.75+vel*.5))%K;const i=f|0,w=f-i,I=o.morphTargetInfluences;I.fill(0);I[i]=1-w;I[(i+1)%K]+=w}}}};

/* Modelos con esqueleto (tiburón) o estáticos que ondulan en el shader (barramundi y peces de arrecife) */
const detallado=(gltf,e)=>{const uT={value:0},largo=e.f=='peces'?'1.':'.64';gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;o.material.side=T.DoubleSide;
    if(!o.isSkinnedMesh)o.material.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
float cola=clamp(.5-position.z/${largo},0.,1.);transformed.x+=sin(uT*7.-cola*4.)*${largo}*.12*cola*cola;`)}}});
  return ()=>{const o=clonar(gltf.scene),ms=[];o.traverse(x=>{if(x.isMesh)ms.push(x)});if(e.nodo!=null)ms.forEach((x,i)=>x.visible=i==e.nodo);
    let mx=null;if(gltf.animations[0]){mx=new T.AnimationMixer(o);mx.clipAction(gltf.animations[0]).play();mx.setTime(Math.random()*5+.01)}
    // mide la malla ya deformada y la centra mirando hacia +Z
    o.updateMatrixWorld(true);const b=new T.Box3(),v=V(),me=ms[e.nodo??0];const P=me.geometry.attributes.position;for(let i=0;i<P.count;i+=3)b.expandByPoint(me.getVertexPosition(i,v).applyMatrix4(me.matrixWorld));
    const t=b.getSize(V()),c=b.getCenter(V()),dz=t.z>=t.x,k=e.L/Math.max(t.z,t.x),g=new T.Group(),h=new T.Group();o.position.sub(c);h.add(o);h.scale.setScalar(k);h.rotation.y=dz?0:-Math.PI/2;g.add(h);h.userData.eje=[t.x,t.y,t.z];
    return {o:g,anima(dt,vel){mx?.update(dt*(.6+vel*1.6));uT.value+=dt*(.5+vel)*.6}}}};

export const cargar=async avance=>{const L=new GLTFLoader(),hojas={},archivos=[...new Set(Object.values(ESPECIES).map(e=>e.f))];let listos=0;
  await Promise.all(archivos.map(async f=>{try{hojas[f]=await L.loadAsync(`modelos/${f}.glb`)}catch(e){console.warn('No cargó',f,e)}avance(++listos/archivos.length)}));
  const fab={};for(const [k,e] of Object.entries(ESPECIES)){const g=hojas[e.f];if(!g)continue;fab[k]=e.sup?organico(g,e):detallado(g,e);await new Promise(r=>setTimeout(r))}
  return fab};
