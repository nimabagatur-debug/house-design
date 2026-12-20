// @ts-nocheck
/* Builds a THREE scene graph of the house from the shared model (ported builder). */
import * as T from 'three';
import type { Project } from './types';
import { TEX, floorTex, facadeTex } from './textures';
import { styleOf } from './styles';
import { roofRects } from './project';
import { D2R, centroid, inPoly, polyArea, toWorldI, wallBounds, wv } from './geometry';
import { shade } from './catalog';
import { computeMEP } from './mep';
import { buildFurniture } from './furniture3d';
import { baseOf as baseOfP, isStair, railSegs, stairInfo, stairPoly } from './project';

const mats = {};
const M = (c, o = {}) => { const k = c + JSON.stringify(o, (kk, v) => (kk === 'map' ? undefined : v)) + (o.map ? o.map.uuid : ''); return mats[k] || (mats[k] = new T.MeshStandardMaterial({ color: c, map: o.map || null, roughness: o.r ?? .78, metalness: o.m ?? 0, transparent: o.op != null, opacity: o.op ?? 1, emissive: o.e || '#000000', emissiveIntensity: o.e ? .6 : 0, depthWrite: o.op == null, side: o.ds ? T.DoubleSide : T.FrontSide, envMapIntensity: (o.m ?? 0) > .3 ? 1 : .3 })); };

export interface BuildOpts { wallsMode: 'full' | 'cut'; floorsMode: 'all' | 'upto'; real?: boolean }
export interface Built { group: T.Group; cen: { x: number; z: number; size: number; h: number } }

export function buildHouse(state: Project, opts: BuildOpts): Built {
  const group = new T.Group();
  const wallsMode = opts.wallsMode, floorsMode = opts.floorsMode;
  const baseOf = (i) => baseOfP(state, i);
  const fBounds = wallBounds;
  let cen = { x: 0, z: 0, size: 10, h: 3 };
  const real = !!opts.real, sty = styleOf(state.style), intCol = sty ? sty.int : '#f6f4ef';
  // UVs in metres so textures keep their real size on every box
  const uvBox = (g, w, h, d, u0 = 0, v0 = 0) => { const uv = g.attributes.uv, S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < uv.count; i++) { const f = Math.floor(i / 4), [a, b] = S[f]; uv.setXY(i, uv.getX(i) * a + (f >= 4 ? u0 : 0), uv.getY(i) * b + (f >= 4 ? v0 : 0)); } uv.needsUpdate = true; };

 // +1 if the wall normal (v.nx,v.ny) points outdoors at this point, else -1
 const isOut=(f,x,y,v,t)=>{const d=t/2+.25,a=f.rooms.some(r=>inPoly(x+v.nx*d,y+v.ny*d,r.points)),b=f.rooms.some(r=>inPoly(x-v.nx*d,y-v.ny*d,r.points));return a&&!b?-1:!a&&b?1:a?0:1};
 const roomAt=(f,x,y)=>f.rooms.find(r=>inPoly(x,y,r.points));
 const boxAt=(par,w,h,d,mat,x,y,z,ang,cast=true)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.rotation.y=ang;m.castShadow=cast;m.receiveShadow=true;par.add(m);return m};
 /** Facade details for the realistic view: base course, window trims and sills, entrance landing and canopy */
 function extDetails(fg,f,fi){
  const trim=M(sty&&sty.trim||'#ffffff',{r:.6}),plinth=M('#8c857b',{r:.95,map:TEX.stone()}),slab=M('#bdb7ad',{r:.9,map:TEX.concrete()}),canopy=M(state.roof.color||'#555',{r:.6,m:.2});
  for(const w of f.walls){if(w.thickness<.2||w.height<1.5)continue;const v=wv(w),t=w.thickness,ang=-Math.atan2(v.uy,v.ux),mid=v.L/2,sg=isOut(f,w.x1+v.ux*mid,w.y1+v.uy*mid,v,t);if(!sg)continue;
   const at=(s,o)=>[w.x1+v.ux*s+v.nx*sg*o,w.y1+v.uy*s+v.ny*sg*o];
   const ops=f.openings.filter(o=>o.wallId===w.id);
   if(fi===0){// base course 0.45 m, stopped at doors
    const cuts=ops.filter(o=>o.type==='door').map(o=>[o.t*v.L-o.width/2,o.t*v.L+o.width/2]).sort((a,b)=>a[0]-b[0]);let s0=-t/2-.04;
    for(const[a,b]of[...cuts,[v.L+t/2+.04,v.L+t/2+.04]]){if(a-s0>.02){const[x,z]=at((s0+a)/2,t/2+.025);boxAt(fg,a-s0,.5,.05,plinth,x,.2,z,ang)}s0=b}}
   for(const o of ops){const c=o.t*v.L;
    if(o.type==='window'){const top=o.sill+o.height,tw=.08;
     for(const k of[-1,1]){const[x,z]=at(c+k*(o.width/2+tw/2),t/2+.015);boxAt(fg,tw,o.height+tw*2,.03,trim,x,o.sill+o.height/2,z,ang,false)}
     {const[x,z]=at(c,t/2+.015);boxAt(fg,o.width+tw*2,tw,.03,trim,x,top+tw/2,z,ang,false)}
     {const[x,z]=at(c,t/2+.06);boxAt(fg,o.width+.2,.04,.12,M('#d7d3cc',{r:.4,m:.3}),x,o.sill-.02,z,ang)}}
    else if(o.width<2&&fi===0){const[ox,oz]=at(c,t/2+.6);if(roomAt(f,ox,oz))continue;// door onto a veranda: no landing
     {const[x,z]=at(c,t/2+.55);boxAt(fg,o.width+.9,.16,1.1,slab,x,.08-.0,z,ang)}
     {const[x,z]=at(c,t/2+.45);boxAt(fg,o.width+1.0,.08,.95,canopy,x,o.height+.3,z,ang)}
     for(const k of[-1,1]){const[x,z]=at(c+k*(o.width/2+.35),t/2+.3);const br=boxAt(fg,.05,.45,.05,M('#3d3d3d',{m:.6,r:.4}),x,o.height+.1,z,ang);br.rotation.x=0}}
   }}
 }
 function buildFloor(fg,f,cut,i){const below=state.floors[i-1],holes=[];if(below)for(const it of below.items)if(isStair(it)){holes.push(stairPoly(it));const rm=M('#5b4636',{r:.6});for(const[a,b]of railSegs(it)){const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),ang=-Math.atan2(dy,dx);if(L<.05)continue;const top=new T.Mesh(new T.BoxGeometry(L,.05,.05),rm);top.position.set((a[0]+b[0])/2,.9,(a[1]+b[1])/2);top.rotation.y=ang;top.castShadow=true;fg.add(top);const n=Math.max(2,Math.ceil(L/1)+1);for(let k=0;k<n;k++){const f=k/(n-1),p=new T.Mesh(new T.BoxGeometry(.04,.9,.04),rm);p.position.set(a[0]+dx*f,.45,a[1]+dy*f);p.castShadow=true;fg.add(p)}}}
  const mkShape=(pts,hs)=>{const sh=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,-y)));for(const h of hs)sh.holes.push(new T.Path(h.map(([x,y])=>new T.Vector2(x,-y))));return sh};
  if(i>0){const b=fBounds(f);const polys=f.rooms.length?f.rooms.map(r=>r.points):b?[[[b.x0,b.y0],[b.x1,b.y0],[b.x1,b.y1],[b.x0,b.y1]]]:[];const sl=Math.max(.1,state.tech.slab);for(const pts of polys){const hs=holes.filter(h=>inPoly(h.reduce((a,p)=>a+p[0],0)/h.length,h.reduce((a,p)=>a+p[1],0)/h.length,pts));const g=new T.ExtrudeGeometry(mkShape(pts,hs),{depth:sl,bevelEnabled:false});g.rotateX(-Math.PI/2);const m=new T.Mesh(g,M('#d8d4cc',{r:.9}));m.position.y=-sl;m.castShadow=m.receiveShadow=true;fg.add(m)}}
  for(const r of f.rooms){const hs=holes.filter(h=>inPoly(h.reduce((a,p)=>a+p[0],0)/h.length,h.reduce((a,p)=>a+p[1],0)/h.length,r.points));const g=new T.ShapeGeometry(mkShape(r.points,hs));g.rotateX(-Math.PI/2);const m=new T.Mesh(g,real?M(r.floor,{r:.7,map:floorTex(r.floor)}):M(r.floor,{r:.6}));m.position.y=.004;m.receiveShadow=true;fg.add(m)}
  const fbb=fBounds(f),fcx=fbb?fbb.x0+fbb.w/2:0,fcy=fbb?fbb.y0+fbb.h/2:0;for(const w of f.walls){const v=wv(w),t=w.thickness,H=cut?Math.min(1.1,w.height):w.height,ang=-Math.atan2(v.uy,v.ux);let wm=M(w.color||'#f4f1ea',{r:.9});if(real&&w.height>1.5){const ext=t>=.2,out=(-v.uy*((w.x1+w.x2)/2-fcx)+v.ux*((w.y1+w.y2)/2-fcy))>0,mi=M(ext?intCol:(w.color||intCol),{r:.92,map:TEX.plaster()}),me=ext?M(w.color||'#f4f1ea',{r:.85,map:facadeTex(sty&&sty.facade)}):mi;wm=[mi,mi,mi,mi,out?me:mi,out?mi:me]}
   const piece=(a,b,y0,y1,dep,mat,cast=true)=>{if(b-a<.002||y1-y0<.002)return;const bg=new T.BoxGeometry(b-a,y1-y0,dep);if(real)uvBox(bg,b-a,y1-y0,dep,a,y0);const m=new T.Mesh(bg,mat);const s=(a+b)/2;m.position.set(w.x1+v.ux*s,(y0+y1)/2,w.y1+v.uy*s);m.rotation.y=ang;m.castShadow=cast;m.receiveShadow=true;fg.add(m);return m};
   const ops=f.openings.filter(o=>o.wallId===w.id).map(o=>({o,a:o.t*v.L-o.width/2,b:o.t*v.L+o.width/2})).sort((p,q)=>p.a-q.a);
   let cur=-t/2;
   for(const{o,a,b}of ops){piece(cur,a,0,H,t,wm);const sill=o.type==='door'?0:o.sill,top=sill+o.height;piece(a,b,0,Math.min(sill,H),t,wm);if(top<H)piece(a,b,top,H,t,wm);
    if(o.type==='window'){const gt=Math.min(top,H);if(gt>sill){piece(a,b,sill,gt,.02,(real?M('#7f9fb2',{op:.62,r:.06,m:.35}):M('#a8d0e3',{op:.35,r:.1})),false);const fm=M('#ffffff',{r:.5});piece(a,a+.05,sill,gt,t*.5,fm);piece(b-.05,b,sill,gt,t*.5,fm);piece(a,b,sill,sill+.05,t+.06,fm);if(top<=H)piece(a,b,gt-.05,gt,t*.5,fm);piece((a+b)/2-.025,(a+b)/2+.025,sill,gt,t*.4,fm)}}
    else if(o.width>=2){const tp=Math.min(o.height,H);piece(a,b,0,tp,.05,M('#e4e4e0',{r:.6,m:.2}));for(let k=1;k<5;k++)piece(a,b,tp*k/5-.01,tp*k/5+.01,.07,M('#c8c8c3',{r:.6}),false)}
    else if(t>=.2){// outside door: shown closed, set in the outer part of the wall, with a handle
     const c0=o.t*v.L,cx=w.x1+v.ux*c0,cy=w.y1+v.uy*c0,sgn=isOut(f,cx,cy,v,t),lh=Math.min(o.height,H)-.01,dep=.05,off=sgn*(t/2-dep/2-.04);
     const leaf=new T.Mesh(new T.BoxGeometry(o.width-.04,lh,dep),M(real?'#6e4b33':'#a57a52',{r:.5}));leaf.position.set(cx+v.nx*off,lh/2+.005,cy+v.ny*off);leaf.rotation.y=ang;leaf.castShadow=leaf.receiveShadow=true;fg.add(leaf);
     for(const k of [-1,1]){const pn=new T.Mesh(new T.BoxGeometry(o.width*.62,lh*.36,.012),M('#5a3c28',{r:.5}));const y=lh*(k>0?.72:.3);pn.position.set(cx+v.nx*(off+sgn*.03),y,cy+v.ny*(off+sgn*.03));pn.rotation.y=ang;fg.add(pn)}
     const hs=(o.flip&1)?-1:1,hd=new T.Mesh(new T.BoxGeometry(.14,.03,.06),M('#c9c3b8',{m:.8,r:.3}));hd.position.set(cx+v.ux*hs*(o.width/2-.12)+v.nx*(off+sgn*.05),1.0,cy+v.uy*hs*(o.width/2-.12)+v.ny*(off+sgn*.05));hd.rotation.y=ang;fg.add(hd)}
    else{const hs=(o.flip&1)?1:-1,sw=(o.flip&2)?-1:1,hw=o.width/2,cx=w.x1+v.ux*(o.t*v.L),cy=w.y1+v.uy*(o.t*v.L);const hx=cx+v.ux*hs*hw+v.nx*sw*t/2,hy=cy+v.uy*hs*hw+v.ny*sw*t/2;const ux=-v.ux*hs,uy=-v.uy*hs,nx=v.nx*sw,ny=v.ny*sw,c=Math.cos(70*D2R),s=Math.sin(70*D2R);const dx=ux*c+nx*s,dy=uy*c+ny*s;const lh=Math.min(o.height,H)-.01;
     const leaf=new T.Mesh(new T.BoxGeometry(o.width-.02,lh,.04),M('#a57a52',{r:.6}));leaf.position.set(hx+dx*hw,lh/2+.005,hy+dy*hw);leaf.rotation.y=-Math.atan2(dy,dx);leaf.castShadow=leaf.receiveShadow=true;fg.add(leaf)}
    cur=b}
   piece(cur,v.L+t/2,0,H,t,wm)}
  if(real&&!cut)extDetails(fg,f,i);
  for(const it of f.items)fg.add(buildItem(it))}
 
 function buildRoof(yTop,f,rb){const ro=state.roof,b=rb||fBounds(f);if(!b)return;const ec=(f.walls.find(w=>w.thickness>=.2)||{}).color||'#f4f1ea',wmat=real?M(ec,{r:.85,ds:1,map:facadeTex(sty&&sty.facade)}):M('#f4f1ea',{r:.9,ds:1});
  if(ro.type==='flat'){const sl=new T.Mesh(new T.BoxGeometry(b.w,.25,b.h),M('#9a958e',{r:.9}));sl.position.set(b.x0+b.w/2,yTop+.125,b.y0+b.h/2);sl.castShadow=sl.receiveShadow=true;group.add(sl);const pt=.2,ph=.5;for(const[x,z,w,d]of[[b.x0+b.w/2,b.y0+pt/2,b.w,pt],[b.x0+b.w/2,b.y1-pt/2,b.w,pt],[b.x0+pt/2,b.y0+b.h/2,pt,b.h],[b.x1-pt/2,b.y0+b.h/2,pt,b.h]]){const m=new T.Mesh(new T.BoxGeometry(w,ph,d),wmat);m.position.set(x,yTop+.25+ph/2,z);m.castShadow=true;group.add(m)}return}
  // ridge direction: towards a neighbouring higher (or equal) block on the same level if there is one, else along the long side
  const oth0=(R_ALL||[]).filter(r=>r!==rb&&r.level===(rb?rb.level:-1)),inR0=(r,x,z)=>x>r.x0&&x<r.x1&&z>r.y0&&z<r.y1;
  const joinsAx=(axX)=>{const half=(axX?b.h:b.w)/2,cm=axX?(b.y0+b.y1)/2:(b.x0+b.x1)/2;let n=0;for(const e of[0,1]){const aw=e?(axX?b.x1:b.y1):(axX?b.x0:b.y0),q=aw+(e?.3:-.3),[x,z]=axX?[q,cm]:[cm,q];if(oth0.some(r=>inR0(r,x,z)&&Math.min(r.x1-r.x0,r.y1-r.y0)/2>=half-.05))n++}return n};
  const jx=joinsAx(true),jz=joinsAx(false);
  const o=ro.overhang,t=Math.tan(ro.pitch*D2R),ax=jx!==jz?jx>jz:b.w>=b.h;
  const a0=(ax?b.x0:b.y0)-o,a1=(ax?b.x1:b.y1)+o,c0=(ax?b.y0:b.x0)-o,c1=(ax?b.y1:b.x1)+o,cc=(c0+c1)/2,ca=(a0+a1)/2,half=(c1-c0)/2,ye=yTop-o*t,yr=ye+half*t;
  const P=(a,c,y)=>ax?[a,y,c]:[c,y,a],tri=[],Tr=(p,q,r)=>tri.push(...p,...q,...r),Q=(p,q,r,u)=>{Tr(p,q,r);Tr(p,r,u)};
  const mesh=(arr,mat,vert)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));if(real){const uv=[];for(let i=0;i<arr.length;i+=3)vert?uv.push(ax?arr[i+2]:arr[i],arr[i+1]):uv.push(ax?arr[i]:arr[i+2],ax?arr[i+2]:arr[i]);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))}g.computeVertexNormals();const m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;group.add(m)};
  // ends that run into another roof block on the same level are extended into it (no hip, no gable wall there), so the two roofs meet in a valley
  const others=(R_ALL||[]).filter(r=>r!==rb&&r.level===(rb?rb.level:-1)),inR=(r,x,z,m=0)=>x>r.x0-m&&x<r.x1+m&&z>r.y0-m&&z<r.y1+m,XZ=(a,c)=>ax?[a,c]:[c,a];
  const join=(e)=>{const aw=e?(ax?b.x1:b.y1):(ax?b.x0:b.y0),dir=e?1:-1,[x,z]=XZ(aw+dir*.3,cc),r=others.find(r=>inR(r,x,z)&&Math.min(r.x1-r.x0,r.y1-r.y0)/2>=half-.05);if(!r)return null;const mid=ax?(r.x0+r.x1)/2:(r.y0+r.y1)/2;return (mid-aw)*dir>.2?mid:aw+dir*o};
  const J0=join(0),J1=join(1),A0=J0!=null?J0:a0,A1=J1!=null?J1:a1;
  let rs,re;if(ro.type==='gable'){rs=A0;re=A1}else{rs=J0!=null?A0:a0+half;re=J1!=null?A1:a1-half;if(rs>re){const m=(rs+re)/2;rs=re=m}}
  Q(P(A0,c0,ye),P(A1,c0,ye),P(re,cc,yr),P(rs,cc,yr));Q(P(A0,c1,ye),P(A1,c1,ye),P(re,cc,yr),P(rs,cc,yr));
  if(ro.type==='gable'){const gw=[],w0=ax?b.y0:b.x0,w1=ax?b.y1:b.x1,ywr=yTop+((w1-w0)/2)*t,wa=[];if(J0==null)wa.push(ax?b.x0:b.y0);if(J1==null)wa.push(ax?b.x1:b.y1);for(const a of wa)gw.push(...P(a,w0,yTop),...P(a,w1,yTop),...P(a,(w0+w1)/2,ywr));if(gw.length)mesh(gw,wmat,1)}
  else{if(J0==null)Tr(P(a0,c0,ye),P(a0,c1,ye),P(rs,cc,yr));if(J1==null)Tr(P(a1,c0,ye),P(a1,c1,ye),P(re,cc,yr))}
  mesh(tri,real?M(ro.color,{r:.55,m:.15,ds:1,map:(sty&&(sty.key==='classic'||sty.key==='stone'))?TEX.tilesRoof():TEX.metalRoof()}):M(ro.color,{r:.7,ds:1}));
  const cs=new T.Mesh(new T.BoxGeometry(b.w-.02,.15,b.h-.02),M('#d8d4cc',{r:.9}));cs.position.set(b.x0+b.w/2,yTop-.075,b.y0+b.h/2);cs.receiveShadow=true;group.add(cs);
  if(real)roofTrim({ax,a0,a1,c0,c1,cc,ca,ye,yr,o,b,yTop,hip:ro.type!=='gable',t,A0,A1,J0,J1,others,inR,XZ})}
 /** Eaves boards, soffits, gutters and downpipes, verge boards on gables, and a chimney for a solid-fuel boiler */
 function roofTrim(R){const{ax,a0,a1,c0,c1,cc,ye,yr,o,b,hip}=R,P3=(a,y,c)=>ax?[a,y,c]:[c,y,a],XZp=(a,c)=>ax?[a,c]:[c,a];
  const fas=M(sty&&sty.trim||'#ffffff',{r:.55}),gut=M('#9aa0a6',{m:.6,r:.35}),sof=M('#f1eee8',{r:.9,ds:1});
  const bar=(pA,pB,th,dp,mat)=>{const[x1,y1,z1]=pA,[x2,y2,z2]=pB,L=Math.hypot(x2-x1,y2-y1,z2-z1);if(L<.05)return;const m=new T.Mesh(new T.BoxGeometry(L,th,dp),mat);m.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);const dir=new T.Vector3(x2-x1,y2-y1,z2-z1).normalize();m.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),dir);m.castShadow=true;m.receiveShadow=true;group.add(m);return m};
  const pipe=(pA,pB,r)=>{const[x1,y1,z1]=pA,[x2,y2,z2]=pB,L=Math.hypot(x2-x1,y2-y1,z2-z1);if(L<.02)return;const m=new T.Mesh(new T.CylinderGeometry(r,r,L,10),gut);m.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(x2-x1,y2-y1,z2-z1).normalize());m.castShadow=true;group.add(m)};
  // eaves lines: [start, end, outward sign along c or a]
  const{A0,A1,J0,J1,others,inR}=R,cover=(x,z,m)=>others.some(r=>inR(r,x,z,m));
  const eaves=[[P3(A0,ye,c0),P3(A1,ye,c0),'c',-1],[P3(A0,ye,c1),P3(A1,ye,c1),'c',1]];
  if(hip){if(J0==null)eaves.push([P3(a0,ye,c0),P3(a0,ye,c1),'a',-1]);if(J1==null)eaves.push([P3(a1,ye,c0),P3(a1,ye,c1),'a',1])}
  // split a straight line into the parts not under another roof block
  const runs=(pA,pB)=>{const L=Math.hypot(pB[0]-pA[0],pB[2]-pA[2]),n=Math.max(2,Math.ceil(L/.05)),out=[];let st=null;for(let i=0;i<=n;i++){const f=i/n,x=pA[0]+(pB[0]-pA[0])*f,z=pA[2]+(pB[2]-pA[2])*f,ok=!cover(x,z,o+.05);if(ok&&st==null)st=f;if((!ok||i===n)&&st!=null){const f2=ok?f:(i-1)/n;if(f2-st>1e-3)out.push([st,f2]);st=null}}return out.map(([f1,f2])=>[[pA[0]+(pB[0]-pA[0])*f1,pA[1],pA[2]+(pB[2]-pA[2])*f1],[pA[0]+(pB[0]-pA[0])*f2,pA[1],pA[2]+(pB[2]-pA[2])*f2]])};
  const wa0=a0+o,wa1=a1-o,wc0=c0+o,wc1=c1-o;
  for(const[eA,eB,k,sg]of eaves)for(const[pA,pB]of runs(eA,eB)){const off=(x,y,z,d)=>{const q=ax?(k==='c'?[0,0,1]:[1,0,0]):(k==='c'?[1,0,0]:[0,0,1]);return[x+q[0]*sg*d,y,z+q[2]*sg*d]};
   bar(off(...pA,.015),off(...pB,.015),.2,.03,fas);
   pipe(off(pA[0],pA[1]-.13,pA[2],.09),off(pB[0],pB[1]-.13,pB[2],.09),.055);
   // soffit under the overhang
   const s1=off(pA[0],pA[1]-.02,pA[2],-o/2),s2=off(pB[0],pB[1]-.02,pB[2],-o/2);const sb=bar(s1,s2,.02,o,sof);if(sb)sb.castShadow=false;
   // downpipes at the two wall corners of a long eaves line
   if(k==='c'&&o>.15)for(const aw of[wa0+.12,wa1-.12]){const cw=sg<0?wc0:wc1,[px,pz]=XZp(aw,cw);if(cover(px,pz,.3)||Math.abs(aw-(ax?pA[0]:pA[2]))>.2&&Math.abs(aw-(ax?pB[0]:pB[2]))>.2&&false)continue;const top=P3(aw,ye-.16,cw+sg*(o+.09)),wall=P3(aw,ye-.45,cw+sg*.1),gr=P3(aw,.12,cw+sg*.1);pipe(top,wall,.04);pipe(wall,gr,.045);const sh=P3(aw,.06,cw+sg*.22);pipe(gr,sh,.045)}}
  if(!hip)for(const a of[J0==null?a0:null,J1==null?a1:null].filter(v=>v!=null)){bar(P3(a,ye,c0),P3(a,yr,cc),.2,.04,fas);bar(P3(a,ye,c1),P3(a,yr,cc),.2,.04,fas)}
  // chimney above a coal / wood boiler (the house heating fuel), only once
  const fuel=state.heat?.fuel||'coal';
  if(!chimDone&&(fuel==='coal'||fuel==='wood')&&chimPt&&chimPt[0]>b.x0+.3&&chimPt[0]<b.x1-.3&&chimPt[1]>b.y0+.3&&chimPt[1]<b.y1-.3){chimDone=true;
   const[x,z]=chimPt,dist=Math.abs((ax?z:x)-cc),slopeT=R.t,roofY=yr-dist*slopeT,cHi=dist<1.5?yr+.5:Math.max(roofY+.6,yr-dist*Math.tan(10*Math.PI/180)),ch=new T.Mesh(new T.BoxGeometry(.55,cHi-R.yTop+.2,.55),M('#9c5a46',{r:.9,map:TEX.brick()}));ch.position.set(x,R.yTop-.2+(cHi-R.yTop+.2)/2,z);ch.castShadow=true;group.add(ch);
   const cap=new T.Mesh(new T.BoxGeometry(.7,.08,.7),M('#6b6b6b',{r:.7}));cap.position.set(x,cHi+.04,z);cap.castShadow=true;group.add(cap)}}
 
 function buildItem(it){if(!isStair(it)){const fg=buildFurniture(it,M,real);if(fg){fg.position.set(it.x,it.elev||0,it.y);fg.rotation.y=-it.rot*D2R;return fg}}const g=new T.Group(),w=it.w,d=it.d,h=Math.max(it.h,.01),col=it.color,dk=shade(col,-.25),lt=shade(col,.25);
  const B=(bw,bh,bd,c,x=0,y=0,z=0,o)=>{const m=new T.Mesh(new T.BoxGeometry(Math.max(bw,.005),Math.max(bh,.005),Math.max(bd,.005)),M(c,o));m.position.set(x,y+bh/2,z);m.castShadow=m.receiveShadow=true;g.add(m);return m};
  const C=(rt,rb,ch,c,x=0,y=0,z=0,o,seg=28)=>{const m=new T.Mesh(new T.CylinderGeometry(rt,rb,ch,seg),M(c,o));m.position.set(x,y+ch/2,z);m.castShadow=m.receiveShadow=true;g.add(m);return m};
  const Sp=(r,c,x,y,z,sy=1)=>{const m=new T.Mesh(new T.SphereGeometry(r,20,14),M(c));m.position.set(x,y,z);m.scale.y=sy;m.castShadow=true;g.add(m);return m};
  const legs=(lh,lw,c,ix=.06,iz=.06)=>{for(const sx of[-1,1])for(const sz of[-1,1])B(lw,lh,lw,c,sx*(w/2-ix),0,sz*(d/2-iz))};
  switch(it.type){
  case'ger_stove':{B(w,h*.75,d,col,0,0,0,{m:.4,r:.5});B(w*.9,.03,d*.9,'#222',0,h*.75);C(.07,.07,2.2,'#555',0,h*.75,-d*.3,{m:.6});break}
  case'coal_boiler':{B(w,h,d,col,0,0,0,{m:.3,r:.5});B(w*.5,h*.25,.02,'#222',0,h*.15,d/2);C(.08,.08,1.2,'#777',0,h,-d*.2,{m:.6});break}
  case'radiator':case'elec_heater':case'heat_store':{const n=Math.max(4,Math.round(w/.08));for(let i=0;i<n;i++)B(w/n*.7,h,d,col,-w/2+w/n*(i+.5),.1,0,{r:.4});break}
  case'water_heater':C(w/2,w/2,h,col,0,.6,0,{r:.3});break;
  case'sauna_heater':{B(w,h*.6,d,'#333',0,0,0,{m:.4});for(let i=0;i<8;i++)C(.06,.06,.08,'#7a7a7a',(i%3-1)*.13,h*.6,(Math.floor(i/3)-1)*.13);break}
  case'avdar':case'altar':{B(w,h,d,col,0,0,0,{r:.5});B(w*.84,h*.7,.012,'#f0c24b',0,h*.15,d/2,{m:.5,r:.4});B(w*.76,h*.6,.014,col,0,h*.2,d/2+.006);break}
  case'low_table':{B(w,.05,d,col,0,h-.05,0,{r:.5});legs(h-.05,.05,shade(col,-.25));B(w*.8,.006,d*.7,'#f0c24b',0,h,0,{m:.4});break}
  case'stool':C(w/2,w/2*.9,h,col);break;
  case'ger_bed':{B(w,.35,d,col);B(w,.9,.06,col,0,0,-d/2+.03);B(w*.96,h-.35,d*.9,'#efe4cc',0,.35,d*.04);break}
  case'khoimor_rug':{const m=B(w,.012,d,col,0,0,0,{r:1});m.castShadow=false;B(w*.86,.004,d*.8,'#f0c24b',0,.012,0,{r:1});break}
  case'bunk_bed':{for(const y0 of[.25,1.2]){B(w,.15,d,shade(col,-.2),0,y0);B(w*.96,.14,d*.94,'#f6f2ea',0,y0+.15)}for(const sx of[-1,1])for(const sz of[-1,1])B(.06,h,.06,shade(col,-.3),sx*(w/2-.03),0,sz*(d/2-.03));break}
  case'crib':{B(w,.05,d,col,0,.35);for(const sz of[-1,1])B(w,h,.03,col,0,0,sz*(d/2-.015));for(let i=0;i<=8;i++)for(const sx of[-1,1])B(.02,h-.35,.02,col,sx*(w/2-.01),.35,-d/2+d*i/8);break}
  case'piano':{B(w,h,d*.55,col,0,0,-d*.22,{r:.25});B(w,.05,d*.45,col,0,.72,d*.22,{r:.25});B(w*.9,.02,d*.3,'#f6f6f6',0,.77,d*.22);break}
  case'sofa_l':{B(w,.42,d*.45,col,0,0,-d*.275);B(w*.38,.42,d,col,w*.31,0,0);B(w,.4,.2,shade(col,-.15),0,.42,-d/2+.1);B(.2,.4,d,shade(col,-.15),w/2-.1,.42,0);break}
  case'bed_double':case'bed_single':{const fh=Math.min(.28,h*.55);B(w,fh,d,'#7d6450');B(w*.97,h-fh,d*.93,'#f6f2ea',0,fh,d*.035);B(w,Math.max(h+.45,.9),.07,'#6f5644',0,0,-d/2+.035);const n=it.type==='bed_double'?2:1,gp=w*.06,pw=(w-gp*(n+1))/n;for(let i=0;i<n;i++)B(pw,.12,.32,'#ffffff',-w/2+gp+pw/2+i*(pw+gp),h,-d/2+.3);B(w*.99,.05,d*.64,col,0,h-.02,d*.17);break}
  case'sofa':case'armchair':{const sh=.42*Math.min(1,h/.85),a=Math.min(.18,w*.15);B(w,sh*.55,d,dk);B(w-2*a,sh*.45,d-.22,col,0,sh*.55,.11);B(w,h-sh*.55,.22,col,0,sh*.55,-d/2+.11);for(const s of[-1,1])B(a,sh*.45+.18,d,col,s*(w/2-a/2),sh*.55);break}
  case'coffee_table':case'dining_table':case'desk':{B(w,.04,d,col,0,h-.04);legs(h-.04,.05,dk);if(it.type==='desk')B(.4,h*.35,d-.08,col,w/2-.25,h*.65-.04,0);break}
  case'round_table':C(w/2,w/2,.04,col,0,h-.04);C(.05,.05,h-.04,dk);C(.22,.26,.03,dk);break;
  case'chair':{const sy=.45;B(w,.05,d*.9,col,0,sy-.05,d*.05);for(const sx of[-1,1])for(const sz of[-1,1])B(.035,sy-.05,.035,dk,sx*(w/2-.04),0,sz*(d/2-.05));B(w,h-sy,.04,col,0,sy,-d/2+.02);break}
  case'office_chair':C(.27,.3,.04,'#2b2b2b');C(.03,.03,.38,'#555',0,.04);B(w*.8,.08,d*.75,col,0,.42,.03);B(w*.72,h-.6,.06,col,0,.6,-d/2+.08);break;
  case'nightstand':case'dresser':B(w,h,d,col);B(w*.9,h*.36,.012,lt,0,h*.08,d/2);B(w*.9,h*.36,.012,lt,0,h*.52,d/2);break;
  case'wardrobe':B(w,h,d,col);B(.008,h*.96,.012,dk,0,h*.02,d/2);for(const s of[-1,1])B(.02,.28,.03,'#8a8a8a',s*.05,h*.45,d/2+.012);break;
  case'bookshelf':{for(const s of[-1,1])B(.02,h,d,col,s*(w/2-.01));B(w,h,.01,dk,0,0,-d/2+.005);const n=5,gap=(h-.02)/n,cs=['#b0413e','#e0a458','#3f6e8c','#6b8f71','#d6c7a1','#7d5a8c','#c96f4a'];let k=1;for(let i=0;i<=n;i++)B(w-.04,.02,d,col,0,i*gap);
   for(let i=0;i<n;i++){let x=-w/2+.03;while(x<w/2-.06){k=(k*9301+49297)%233280;const r=k/233280,bw=.02+r*.03,bh=Math.min(gap-.05,.16+r*.12);B(bw,bh,d*.75,cs[Math.floor(r*7)],x+bw/2,i*gap+.02,.02);x+=bw+.004}}break}
  case'tv_unit':{B(w,h,d,col);const tw=Math.min(w*.85,1.45),th=tw*.57;B(.3,.02,.2,'#222',0,h,-.02);B(.05,.1,.04,'#222',0,h+.02,-.02);B(tw,th,.04,'#111',0,h+.1,-.02);B(tw*.96,th*.93,.004,'#1e2a38',0,h+.1+th*.035,.002,{r:.2,m:.3});break}
  case'rug':{const m=B(w,.012,d,col,0,0,0,{r:1});m.castShadow=false;break}
  case'plant':{C(w*.32,w*.24,h*.3,'#b56b45');const r=w*.5;Sp(r,col,0,h*.3+h*.36,0,(h*.66)/(2*r));Sp(r*.6,shade(col,.12),r*.35,h*.3+h*.25,r*.2,(h*.4)/(2*r*.6));break}
  case'lamp':C(.15,.17,.03,'#333');C(.012,.012,h-.33,'#333',0,.03);C(.13,.19,.3,col,0,h-.32,0,{e:'#ffe9b0'});break;
  case'counter':case'kitchen_sink':{B(w,.1,d-.07,'#555',0,0,-.03);B(w,h-.14,d-.02,col,0,.1,-.01);B(w,.04,d,'#b8b2a8',0,h-.04,0,{r:.4});const n=Math.max(1,Math.round(w/.6));for(let i=1;i<n;i++)B(.006,h-.2,.006,dk,-w/2+i*w/n,.12,d/2-.01);
   if(it.type==='kitchen_sink'){B(w*.68,.012,d*.58,'#8e989d',0,h,.03,{m:.6,r:.3});C(.015,.015,.26,'#aaa',0,h,-d/2+.08,{m:.8,r:.3});B(.02,.02,.16,'#aaa',0,h+.24,-d/2+.15,{m:.8,r:.3})}break}
  case'stove':{B(w,h-.03,d,col,0,0,0,{m:.3,r:.4});B(w,.03,d,'#1b1b1b',0,h-.03);for(const a of[-1,1])for(const b of[-1,1])C(.075,.075,.01,'#444',a*w*.22,h,b*d*.22);B(w*.85,h*.45,.01,'#222',0,h*.15,d/2);break}
  case'fridge':B(w,h,d,col,0,0,0,{r:.35,m:.2});B(w*.98,.01,.012,'#b5b5b5',0,h*.62,d/2);B(.025,.32,.03,'#999',w/2-.08,h*.68,d/2+.015);B(.025,.45,.03,'#999',w/2-.08,h*.15,d/2+.015);break;
  case'toilet':{B(w*.95,.36,.18,col,0,.4,-d/2+.09,{r:.2});const b=C(.18,.14,.4,col,0,0,.06,{r:.2});b.scale.z=1.3;const s=C(.19,.19,.03,'#f6f6f6',0,.4,.06,{r:.2});s.scale.z=1.3;break}
  case'bathtub':B(w,.12,d,col,0,0,0,{r:.2});for(const s of[-1,1]){B(w,h,.06,col,0,0,s*(d/2-.03),{r:.2});B(.06,h,d,col,s*(w/2-.03),0,0,{r:.2})}B(w-.12,.01,d-.12,'#dce9ee',0,.12);break;
  case'shower':{B(w,.06,d,'#f4f4f4');const gm={op:.28,r:.1};const m1=B(w,h-.06,.01,'#bfe0ee',0,.06,d/2-.005,gm);const m2=B(.01,h-.06,d,'#bfe0ee',w/2-.005,.06,0,gm);m1.castShadow=m2.castShadow=false;C(.012,.012,h-.3,'#aaa',-w/2+.08,.3,-d/2+.06,{m:.8});C(.08,.08,.02,'#aaa',-w/2+.2,h-.15,-d/2+.2,{m:.8});break}
  case'basin':B(w,h-.12,d*.95,'#b08a62',0,0,-d*.025);B(w,.12,d,col,0,h-.12,0,{r:.2});B(w*.6,.01,d*.5,'#dbe8ee',0,h,.03);C(.015,.015,.18,'#aaa',0,h,-d/2+.06,{m:.8});break;
  case'washer':{B(w,h,d,col,0,0,0,{r:.3});const m=C(w*.3,w*.3,.03,'#8fa3ad',0,0,0,{r:.1,m:.3});m.rotation.x=Math.PI/2;m.position.set(0,h*.45,d/2+.015);B(w,.12,.01,'#d9d9d9',0,h-.13,d/2);break}
  case'stairs_l':{const{n}=stairInfo(h),rise=h/n,fw=Math.min(1,w*.45,d*.45),n1=Math.max(1,Math.floor((n-2)/2)),n2=Math.max(1,n-2-n1),r1=(d-fw)/n1,r2=(w-fw)/n2;for(let i=0;i<n1;i++)B(fw,rise*(i+1),r1,i%2?col:shade(col,.08),-w/2+fw/2,0,d/2-r1*(i+.5));B(fw,rise*(n1+1),fw,shade(col,-.06),-w/2+fw/2,0,-d/2+fw/2);for(let j=0;j<n2;j++)B(r2,rise*(n1+2+j),fw,j%2?col:shade(col,.08),-w/2+fw+r2*(j+.5),0,-d/2+fw/2);break}
  case'stairs':{const{n}=stairInfo(h),rise=h/n,run=d/n;for(let i=0;i<n;i++)B(w,rise*(i+1),run,i%2?col:shade(col,.08),0,0,d/2-run*(i+.5));break}
  default:B(w,h,d,col);
  }
  g.position.set(it.x,it.elev||0,it.y);g.rotation.y=-it.rot*D2R;return g}

 

  let R_ALL = null, chimDone = false, chimPt = null; if (real && state.meta?.kind !== 'apartment') { try { const bo = computeMEP(state).floors[0]?.boiler; if (bo) chimPt = [bo.x, bo.y]; } catch (e) {} }
  const cut = wallsMode === 'cut', upto = floorsMode === 'upto' ? state.cur : state.floors.length - 1; let ab = null;
  for (let i = 0; i <= upto; i++) { const f = state.floors[i], fg = new T.Group(); fg.position.y = baseOf(i); group.add(fg); buildFloor(fg, f, cut && i === upto, i); const b = fBounds(f); if (b) ab = ab ? { x0: Math.min(ab.x0, b.x0), y0: Math.min(ab.y0, b.y0), x1: Math.max(ab.x1, b.x1), y1: Math.max(ab.y1, b.y1) } : { ...b }; }
  const top = state.floors[upto], H = Math.max(0, ...top.walls.map((w) => w.height));
  const last = state.floors.length - 1;
  R_ALL = roofRects(state);
  if (state.roof.show && !cut) for (const rr of R_ALL) {
    if (!(rr.level < upto || (rr.level === upto && upto === last))) continue;
    const fl = state.floors[rr.level]; if (!fl || !fl.walls.length) continue;
    buildRoof(baseOf(rr.level) + Math.max(0, ...fl.walls.filter((w) => w.height > 1.5).map((w) => w.height)), fl, rr);
  }
  if (ab) cen = { x: (ab.x0 + ab.x1) / 2, z: (ab.y0 + ab.y1) / 2, size: Math.max(ab.x1 - ab.x0, ab.y1 - ab.y0, 4), h: baseOf(upto) + H };
  return { group, cen };
}

export function disposeGroup(g: T.Object3D) { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }

/** Plot: fence with a gate gap and simple outbuildings (ger, toilet, sauna, garage, trees…) */
export function buildSite(state: Project): T.Group | null {
  const S = state.site; if (!S) return null;
  const g = new T.Group(), Mm = (c, o = {}) => M(c, o);
  const box = (w, h, d, c, x, y, z, rot = 0, o = {}) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), Mm(c, o)); m.position.set(x, y + h / 2, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const cyl = (rt, rb, h, c, x, y, z, seg = 24, o = {}) => { const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), Mm(c, o)); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // fence 2 m, wooden boards; a 3.5 m gap where the gate is
  const gate = S.items.find((i) => i.type === 'gate'), fh = 2, ft = .06, col = '#8a6446';
  const edges = [[S.x0, S.y0, S.x0 + S.w, S.y0], [S.x0 + S.w, S.y0, S.x0 + S.w, S.y0 + S.d], [S.x0 + S.w, S.y0 + S.d, S.x0, S.y0 + S.d], [S.x0, S.y0 + S.d, S.x0, S.y0]];
  for (const [x1, y1, x2, y2] of edges) {
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, ang = -Math.atan2(uy, ux);
    let cuts = [];
    if (gate) { const t = (gate.x - x1) * ux + (gate.y - y1) * uy, off = Math.abs(-(gate.x - x1) * uy + (gate.y - y1) * ux); if (off < 1 && t > 0 && t < L) cuts.push([t - gate.w / 2, t + gate.w / 2]); }
    let s0 = 0; for (const [a, b] of [...cuts, [L, L]]) { if (a > s0) { const m = (s0 + a) / 2; box(a - s0, fh, ft, col, x1 + ux * m, 0, y1 + uy * m, ang, { r: .9 }); } s0 = b; }
    for (let s = 0; s <= L; s += 2.5) { if (cuts.some(([a, b]) => s > a && s < b)) continue; box(.1, fh + .1, .1, '#5c4a3a', x1 + ux * s, 0, y1 + uy * s); }
  }
  for (const it of S.items) {
    const r = -(it.rot || 0) * D2R, w = it.w, d = it.d, x = it.x, z = it.y;
    switch (it.type) {
      case 'ger': { const R = w / 2; cyl(R, R, 1.6, '#f4f1ea', x, 0, z, 40, { r: .95 }); const roof = cyl(.45, R + .1, 1.1, '#efe9dc', x, 1.6, z, 40, { r: .95 }); roof.castShadow = true; cyl(.5, .5, .08, '#c4572e', x, 2.7, z, 24); box(.9, 1.5, .1, '#c4572e', x, 0, z + R, 0); cyl(.08, .08, 1.2, '#555', x, 2.6, z - .3, 12, { m: .5 }); break; }
      case 'toilet': box(w, 2.2, d, '#8a6446', x, 0, z, r, { r: .9 }); box(w + .2, .08, d + .2, '#5c4a3a', x, 2.2, z, r); break;
      case 'well': cyl(w / 2, w / 2, 1.2, '#3a7fb5', x, 0, z, 24, { r: .5 }); break;
      case 'sauna': case 'shed': case 'coal': case 'garage': { const h = it.type === 'garage' ? 2.8 : it.type === 'coal' ? 1.8 : 2.5, c = it.type === 'garage' ? '#d6d6d2' : it.type === 'coal' ? '#4b4f52' : '#a47b55'; box(w, h, d, c, x, 0, z, r, { r: .85 }); box(w + .4, .12, d + .4, '#3d3f42', x, h, z, r); break; }
      case 'greenhouse': box(w, 2.2, d, '#cfe8d8', x, 0, z, r, { op: .45, r: .1 }); break;
      case 'garden': { const m = box(w, .15, d, '#6b4f3a', x, 0, z, r, { r: 1 }); m.castShadow = false; for (let k = -d / 2 + .5; k < d / 2; k += .8) box(w * .9, .25, .25, '#6f9a45', x + Math.sin(-r) * k, .1, z + Math.cos(r) * k, r, { r: 1 }); break; }
      case 'tree': cyl(.15, .2, 1.6, '#6b4f3a', x, 0, z, 10); { const m = new T.Mesh(new T.SphereGeometry(w / 2, 16, 12), Mm('#5d8a4e', { r: 1 })); m.position.set(x, 1.6 + w * .4, z); m.castShadow = true; g.add(m); } break;
      case 'play': { const m = box(w, .05, d, '#f0b84d', x, 0, z, r, { r: 1 }); m.castShadow = false; box(.1, 2, .1, '#c4572e', x - w / 3, 0, z); box(.1, 2, .1, '#c4572e', x + w / 3, 0, z); box(w * .7, .1, .1, '#c4572e', x, 2, z); break; }
      case 'car': { const m = box(w, .03, d, '#bdbdb8', x, 0, z, r, { r: 1 }); m.castShadow = false; box(1.75, .8, 4.2, '#2f6fed', x, .25, z, r, { m: .4, r: .35 }); box(1.5, .55, 2.2, '#1d3f8a', x, 1.05, z, r, { m: .3, r: .2 }); break; }
      case 'gate': box(w, 1.9, .08, '#5c4a3a', x, 0, z, r, { r: .8 }); break;
      default: box(w, 1, d, '#999', x, 0, z, r);
    }
  }
  return g;
}
