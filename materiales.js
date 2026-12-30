// Materiales realistas: cada superficie proyecta una textura de detalle por los tres ejes
// (triplanar), así las piezas sin coordenadas UV también muestran pelo, plumas, piel, roca...
import * as T from 'three';
const {sin,cos,PI,random,floor,min,max,abs,hypot}=Math;
const N=512;
const lienzo=(w=N,h=N)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const aTextura=c=>{const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t};

// Ruido que se repite sin costuras cada `p` celdas
const tabla=Float32Array.from({length:65536},random);
const ruido=(x,y,p,s=0)=>{const i=floor(x),j=floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(a,b)=>tabla[(((a%p)+p)%p*131+((b%p)+p)%p*7919+s*977)&65535];
  return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v};
const pixeles=f=>{const c=lienzo(),g=c.getContext('2d'),d=g.createImageData(N,N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const v=max(0,min(255,f(x/N,y/N,x,y)*255)),k=(y*N+x)*4;d.data[k]=d.data[k+1]=d.data[k+2]=v;d.data[k+3]=255}g.putImageData(d,0,0);return c};
const repetido=(g,x,y,m,f)=>{for(const a of [0,x<m?N:x>N-m?-N:null])for(const b of [0,y<m?N:y>N-m?-N:null]){if(a===null||b===null)continue;g.save();g.translate(x+a,y+b);f();g.restore()}};

const GEN={
  pelo(){const c=lienzo(),g=c.getContext('2d');g.fillStyle='#5a5a5a';g.fillRect(0,0,N,N);g.lineCap='round';
    for(let i=0;i<17000;i++){const x=random()*N,y=random()*N,a=(ruido(x/64,y/64,8)-.5)*1.7+(random()-.5)*.35,l=10+random()*22,q=60+random()*175*(.35+i/17000*.65);
      repetido(g,x,y,34,()=>{g.rotate(a);g.strokeStyle=`rgba(${q},${q},${q},.6)`;g.lineWidth=.6+random()*1.1;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.12,l*.5,0,l);g.stroke()})}
    return c},
  pluma(){const c=lienzo(),g=c.getContext('2d');g.fillStyle='#555';g.fillRect(0,0,N,N);const w=64,h=42.667;
    for(let j=13;j>=-2;j--)for(let i=-1;i<10;i++){const x=(i+(j&1)*.5)*w,y=j*h,t=150+tabla[(((j+12)%12)*17+((i+8)%8))&65535]*60;
      g.save();g.translate(x,y);g.beginPath();g.moveTo(-w*.55,-8);g.bezierCurveTo(-w*.6,h*1.1,-w*.25,h*1.7,0,h*1.85);g.bezierCurveTo(w*.25,h*1.7,w*.6,h*1.1,w*.55,-8);g.closePath();
      const q=g.createLinearGradient(0,0,0,h*1.85);q.addColorStop(0,`rgb(${t*.45},${t*.45},${t*.45})`);q.addColorStop(.75,`rgb(${t},${t},${t})`);q.addColorStop(1,`rgb(${t*1.2},${t*1.2},${t*1.2})`);g.fillStyle=q;g.fill();g.strokeStyle='#2229';g.lineWidth=2;g.stroke();g.clip();
      g.lineWidth=.8;for(let k=-10;k<h*2;k+=2.6)for(const s of [-1,1]){g.strokeStyle=k%5<2.6?'#1116':'#fff4';g.beginPath();g.moveTo(0,k);g.quadraticCurveTo(s*w*.25,k+4,s*w*.55,k+17);g.stroke()}
      g.strokeStyle='#fffb';g.lineWidth=1.8;g.beginPath();g.moveTo(0,-8);g.lineTo(0,h*1.75);g.stroke();g.restore()}
    return c},
  arruga(){const p=16,pt=(i,j)=>[tabla[(((i+p)%p)*61+((j+p)%p)*997)&65535],tabla[(((i+p)%p)*353+((j+p)%p)*41+9)&65535]];
    return pixeles((u,v)=>{const x=u*p+ruido(u*8,v*8,8)*1.1,y=v*p+ruido(u*8,v*8,8,3)*1.1,i=floor(x),j=floor(y);let a=9,b=9;for(let m=-1;m<2;m++)for(let n=-1;n<2;n++){const q=pt(i+m,j+n),d=hypot(i+m+q[0]-x,j+n+q[1]-y);if(d<a){b=a;a=d}else if(d<b)b=d}
      return .22+min(1,(b-a)*3.4)*.38+ruido(u*32,v*32,32,1)*.16+ruido(u*128,v*128,128,2)*.14})},
  tela(){return pixeles((u,v,x,y)=>{const a=x%8,b=y%8,s=((x>>3)+(y>>3))&1,h=s?sin((a+.5)/8*PI):sin((b+.5)/8*PI);return .32+h*.38+ruido(u*128,v*128,128)*.16+ruido(u*8,v*8,8,4)*.12})},
  marmol(){return pixeles((u,v)=>{let n=0,a=.5,f=4;for(let i=0;i<5;i++){n+=ruido(u*f,v*f,f,i)*a;a*=.5;f*=2}let m=0;a=.6;f=2;for(let i=0;i<4;i++){m+=abs(ruido(u*f+n*1.5,v*f+n*1.5,f,i+7)-.5)*2*a;a*=.5;f*=2}return .5+min(1,m*2.6)*.36+n*.1})}
};
const cargador=new T.TextureLoader(),cache={};
export const textura=n=>cache[n]??=GEN[n]?aTextura(GEN[n]()):Object.assign(cargador.load(`texturas/${n}.jpg`),{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,anisotropy:8});

//        textura, repeticiones por unidad, contraste (exponente), relieve, brillo medio, rugosidad
export const SUP={
  tela:   ['tela',   2.2, 1.0,.012,.62,.92],
  pelo:   ['pelo',   1.1, 1.3,.030,.52,.74],
  pluma:  ['pluma',  1.3, 1.1,.018,.58,.58],
  arruga: ['arruga', .42, 1.5,.080,.62,.86],
  marmol: ['marmol', .16, 3.0,.000,.86,.20],
  corteza:['corteza',.42, 1.2,.100,.42,.95],
  roca:   ['roca',   .30, 1.9,.070,.60,.95],
  arena:  ['arena',  .13, 1.9,.060,.63,1]
};
export const detalle=(m,sup,k=1)=>{const [t,e,f,b,med]=SUP[sup];
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uDet:{value:textura(t)},uE:{value:e*k},uF:{value:f},uB:{value:b/Math.sqrt(k)},uM:{value:med}});
    s.vertexShader='varying vec3 vPo;varying vec3 vNo;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPo=position;vNo=normal;');
    const plano=sup=='arena';
    s.fragmentShader=`varying vec3 vPo;varying vec3 vNo;uniform sampler2D uDet;uniform float uE,uF,uB,uM;
    float lee(vec2 p){return dot(texture2D(uDet,p).rgb,vec3(.33,.45,.22));}
    float capa(vec3 p,vec3 w){return ${plano?'lee(p.xz)*.6+lee(p.zx*.23+.37)*.4':'lee(p.zy)*w.x+lee(p.xz)*w.y+lee(p.xy)*w.z'};}\n`+s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
    vec3 pesos=pow(abs(vNo)+.001,vec3(4.));pesos/=pesos.x+pesos.y+pesos.z;vec3 pd=vPo*uE;float det=capa(pd,pesos);
    diffuseColor.rgb*=clamp(pow(det/uM,uF),.12,1.9);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if(uB>0.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);
    vec2 dh=vec2(capa(pd+dFdx(pd),pesos)-det,capa(pd+dFdy(pd),pesos)-det)*uB;vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2);normal=normalize(max(abs(dt),1e-7)*normal-gr);}`)};
  m.customProgramCacheKey=()=>'det'+(sup=='arena');return m};
export const mat=(o={},sup='tela',k=1)=>detalle(new T.MeshStandardMaterial({vertexColors:true,metalness:0,envMapIntensity:.6,roughness:SUP[sup][5],...o}),sup,k);
