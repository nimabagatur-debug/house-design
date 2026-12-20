// @ts-nocheck
/* 2D plan rendering and interaction engine. Rendering is drawn into a Konva layer's canvas; geometry lives in the shared model. */
import type { Project } from './types';
import { D2R, centroid, clamp, distSeg, fmtLen, inPoly, opGeom as opGeomF, polyArea, snap05, toLocal, toWorldI, uid, wv, floorBounds } from './geometry';
import { fmtArea, setUnits } from './units';
import { exitSwing } from './doors';
import { drawMEP } from './mepDraw';
import { PROTO, ROOMCOL, shade, protoName } from './catalog';
import { opTags as opTagsP, isStair, stairPoly, railSegs, stairDims, stairInfo } from './project';
import { t } from './i18n';
import { useEditor, findSel } from '@/store/editor';

let state: Project = null;
let sel = null;
const F = () => state.floors[state.cur];
const getSel = () => (sel ? findSel(state, sel) : null);
const opGeom = (op) => opGeomF(F(), op);
const opTags = () => opTagsP(state);
const LIGHT = { paper: '#f7f8f5', grid1: '#eceee9', grid2: '#e8eae5', grid3: '#dcdfd8', wallEdge: '#1f2221', wallFill: '#4c524f', gap: '#fbfbf9', labelBg: 'rgba(255,255,255,.8)', ink: '#1d2321', muted: '#5b6461', sel: '#2f6fed' };
const DARK = { paper: '#12171c', grid1: '#1a2027', grid2: '#1c232a', grid3: '#26303a', wallEdge: '#05080a', wallFill: '#aab4be', gap: '#1b2229', labelBg: 'rgba(18,23,28,.82)', ink: '#e8edf1', muted: '#9aa6b1', sel: '#5b8ff5' };
let TH = LIGHT;

function rr(c,x,y,w,h,r){if(w<0){x+=w;w=-w}if(h<0){y+=h;h=-h}r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function sym(c,type,w,d,col,s){
 const W=w*s,Dp=d*s,x=-W/2,y=-Dp/2,dk=shade(col,-.22),lt=shade(col,.25);
 c.lineWidth=1;c.strokeStyle='rgba(35,30,25,.7)';c.setLineDash([]);
 const R=(x,y,w,h,r,f)=>{rr(c,x,y,w,h,r);if(f){c.fillStyle=f;c.fill()}c.stroke()};
 const E=(cx,cy,rx,ry,f)=>{c.beginPath();c.ellipse(cx,cy,Math.max(Math.abs(rx),.5),Math.max(Math.abs(ry),.5),0,0,Math.PI*2);if(f){c.fillStyle=f;c.fill()}c.stroke()};
 const L=(a,b,e,f)=>{c.beginPath();c.moveTo(a,b);c.lineTo(e,f);c.stroke()};
 switch(type){
 case'avdar':{R(x,y,W,Dp,2,col);c.strokeStyle='#f0c24b';c.lineWidth=1.4;R(x+W*.08,y+Dp*.15,W*.84,Dp*.7,2);E(0,0,W*.12,Dp*.18);c.lineWidth=1;break}
 case'altar':{R(x,y,W,Dp,2,col);c.strokeStyle='#f0c24b';R(x+W*.1,y+Dp*.2,W*.8,Dp*.6,2);L(0,y+Dp*.2,0,y+Dp*.8);break}
 case'low_table':{R(x,y,W,Dp,4,col);c.strokeStyle='#f0c24b';R(x+W*.1,y+Dp*.15,W*.8,Dp*.7,3);break}
 case'stool':E(0,0,W/2,Dp/2,col);break;
 case'ger_bed':{R(x,y,W,Dp,2,col);R(x+W*.08,y+Dp*.06,W*.84,Dp*.16,3,'#ffffff');R(x+W*.05,y+Dp*.28,W*.9,Dp*.68,2,'#e9d7b4');break}
 case'khoimor_rug':{R(x,y,W,Dp,2,col);c.strokeStyle='#f0c24b';R(x+W*.06,y+Dp*.08,W*.88,Dp*.84,2);E(0,0,W*.18,Dp*.18);break}
 case'ger_stove':{R(x,y,W,Dp,3,col);E(0,-Dp*.3,W*.16,W*.16,'#777');for(let i=-1;i<=1;i++)E(i*W*.22,Dp*.12,W*.09,W*.09);break}
 case'coal_boiler':{R(x,y,W,Dp,3,col);E(0,-Dp*.25,W*.15,W*.15,'#888');R(x+W*.15,y+Dp*.45,W*.7,Dp*.35,2,'#3a3a3a');break}
 case'radiator':case'elec_heater':case'heat_store':{R(x,y,W,Dp,2,col);const n=Math.max(3,Math.round(W/(4)));for(let i=1;i<n;i++)L(x+W*i/n,y,x+W*i/n,y+Dp);break}
 case'water_heater':E(0,0,W/2,Dp/2,col),E(0,0,W*.15,Dp*.15,'#c33');break;
 case'sauna_heater':{R(x,y,W,Dp,3,col);for(let i=0;i<6;i++)E(x+W*(.2+.3*(i%3)),y+Dp*(.3+.4*Math.floor(i/3)),W*.08,W*.08,'#888');break}
 case'bunk_bed':{R(x,y,W,Dp,3,'#f7f4ee');R(x+W*.08,y+Dp*.05,W*.84,Dp*.12,3,'#fff');R(x+W*.03,y+Dp*.22,W*.94,Dp*.74,2,col);L(x,y,x+W,y+Dp);L(x+W,y,x,y+Dp);break}
 case'crib':{R(x,y,W,Dp,3,col);const n=8;for(let i=1;i<n;i++)L(x+W*.08,y+Dp*i/n,x+W*.92,y+Dp*i/n);break}
 case'kids_desk':case'toy_box':case'shoe_cabinet':R(x,y,W,Dp,3,col);L(x,y+Dp*.5,x+W,y+Dp*.5);break;
 case'coat_rack':E(0,0,W/2,Dp/2,col);E(0,0,W*.12,Dp*.12,dk);break;
 case'piano':{R(x,y,W,Dp,2,col);R(x+W*.05,y+Dp*.6,W*.9,Dp*.32,1,'#f5f5f5');for(let i=1;i<14;i++)L(x+W*.05+W*.9*i/14,y+Dp*.6,x+W*.05+W*.9*i/14,y+Dp*.92);break}
 case'freezer':R(x,y,W,Dp,3,col);R(x+W*.06,y+Dp*.1,W*.88,Dp*.8,3);break;
 case'sofa_l':{R(x,y,W,Dp*.45,4,dk);R(x+W*.62,y,W*.38,Dp,4,dk);R(x+W*.04,y+Dp*.12,W*.6,Dp*.3,3,col);R(x+W*.66,y+Dp*.12,W*.3,Dp*.84,3,col);break}
 case'bed_double':case'bed_single':{R(x,y,W,Dp,3,'#f7f4ee');R(x,y,W,Dp*.06,2,dk);const n=type==='bed_double'?2:1,g=W*.06,pw=(W-g*(n+1))/n;for(let i=0;i<n;i++)R(x+g+i*(pw+g),y+Dp*.09,pw,Dp*.14,4,'#ffffff');R(x+W*.02,y+Dp*.3,W*.96,Dp*.68,3,col);L(x+W*.02,y+Dp*.39,x+W*.98,y+Dp*.39);break}
 case'sofa':case'armchair':{R(x,y,W,Dp,4,dk);const a=Math.min(W*.14,.18*s),b=Dp*.26;if(type==='sofa'){const n=Math.max(1,Math.round((W-2*a)/(.7*s))),cw=(W-2*a)/n;for(let i=0;i<n;i++)R(x+a+i*cw+1,y+b,cw-2,Dp-b-2,3,col)}else R(x+a+1,y+b,W-2*a-2,Dp-b-2,3,col);break}
 case'coffee_table':case'dining_table':case'desk':R(x,y,W,Dp,3,col);R(x+3,y+3,W-6,Dp-6,2,lt);break;
 case'round_table':E(0,0,W/2,Dp/2,col);E(0,0,W/2-3,Dp/2-3,lt);break;
 case'chair':R(x+W*.04,y+Dp*.1,W*.92,Dp*.88,3,lt);R(x,y,W,Dp*.16,2,col);break;
 case'office_chair':E(0,Dp*.06,W*.42,Dp*.38,col);R(x+W*.14,y,W*.72,Dp*.2,4,dk);break;
 case'nightstand':case'dresser':R(x,y,W,Dp,2,col);L(x+3,y+Dp-4,x+W-3,y+Dp-4);break;
 case'wardrobe':R(x,y,W,Dp,2,col);L(0,y,0,y+Dp);c.setLineDash([3,3]);L(x+4,0,x+W-4,0);c.setLineDash([]);break;
 case'bookshelf':{R(x,y,W,Dp,1,col);const cs=['#b0413e','#e0a458','#3f6e8c','#6b8f71','#d6c7a1','#7d5a8c'];let bx=x+2,i=0;while(bx<x+W-4){const bw=Math.min(3+((i*7)%5),x+W-2-bx);c.fillStyle=cs[i%6];c.fillRect(bx,y+2,bw,Dp*.7);bx+=bw+1;i++}break}
 case'tv_unit':R(x,y,W,Dp,2,col);R(x+W*.1,y+Dp*.12,W*.8,Math.max(2,Dp*.18),1,'#111');break;
 case'rug':c.globalAlpha=.85;R(x,y,W,Dp,2,col);c.globalAlpha=1;c.setLineDash([4,3]);R(x+5,y+5,W-10,Dp-10,2,null);c.setLineDash([]);break;
 case'plant':E(0,0,W*.32,Dp*.32,'#b56b45');for(let i=0;i<6;i++){const a=i*Math.PI/3;c.save();c.rotate(a);E(W*.22,0,W*.22,Dp*.1,i%2?col:shade(col,.15));c.restore()}break;
 case'lamp':E(0,0,W/2,Dp/2,col);E(0,0,W/8,Dp/8,dk);break;
 case'counter':R(x,y,W,Dp,1,col);L(x,y+Dp*.86,x+W,y+Dp*.86);break;
 case'kitchen_sink':R(x,y,W,Dp,1,col);R(x+W*.12,y+Dp*.22,W*.76,Dp*.58,6,'#cdd5d9');E(0,y+Dp*.12,2.5,2.5,'#888');break;
 case'stove':{R(x,y,W,Dp,1,'#2c2c2c');c.strokeStyle='#999';for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])E(a*W*.22,b*Dp*.22,W*.14,Dp*.14,'#3c3c3c');break}
 case'fridge':R(x,y,W,Dp,2,col);L(x+W*.15,y+Dp-4,x+W*.85,y+Dp-4);L(x+3,y+3,x+W-3,y+Dp-6);break;
 case'toilet':R(x+W*.04,y,W*.92,Dp*.3,3,col);E(0,y+Dp*.63,W*.42,Dp*.35,col);E(0,y+Dp*.65,W*.27,Dp*.23,'#e6eef1');break;
 case'bathtub':R(x,y,W,Dp,8,col);R(x+W*.1,y+Dp*.06,W*.8,Dp*.88,W*.3,'#dbe8ee');E(0,y+Dp*.85,2.5,2.5,'#999');break;
 case'shower':R(x,y,W,Dp,2,col);c.strokeStyle='rgba(35,30,25,.35)';L(x,y,x+W,y+Dp);L(x+W,y,x,y+Dp);E(0,0,3,3,'#999');break;
 case'basin':R(x,y,W,Dp,3,col);E(0,Dp*.08,W*.34,Dp*.3,'#dbe8ee');break;
 case'washer':R(x,y,W,Dp,3,col);E(0,Dp*.06,W*.3,Dp*.3,'#cdd5d9');break;
 case'stairs':{R(x,y,W,Dp,1,col);const n=Math.max(3,Math.round(d/.28));c.strokeStyle='rgba(35,30,25,.55)';for(let i=1;i<n;i++){const yy=y+Dp*i/n;L(x,yy,x+W,yy)}c.strokeStyle='#1d2321';c.lineWidth=1.4;L(0,y+Dp-14,0,y+6);L(0,y+6,-5,y+14);L(0,y+6,5,y+14);c.font='600 9px Manrope,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#1d2321';c.fillText('UP',0,y+Dp-7);break}
 case'stairs_l':{const fw=Math.min(s,W*.45,Dp*.45);c.beginPath();c.moveTo(x,y+Dp);c.lineTo(x+fw,y+Dp);c.lineTo(x+fw,y+fw);c.lineTo(x+W,y+fw);c.lineTo(x+W,y);c.lineTo(x,y);c.closePath();c.fillStyle=col;c.fill();c.stroke();const n1=Math.max(1,Math.round((Dp-fw)/(.28*s))),n2=Math.max(1,Math.round((W-fw)/(.28*s)));c.strokeStyle='rgba(35,30,25,.55)';for(let i=1;i<n1;i++){const yy=y+fw+(Dp-fw)*i/n1;L(x,yy,x+fw,yy)}L(x,y+fw,x+fw,y+fw);L(x+fw,y,x+fw,y+fw);for(let j=1;j<n2;j++){const xx=x+fw+(W-fw)*j/n2;L(xx,y,xx,y+fw)}c.strokeStyle='#1d2321';c.lineWidth=1.4;c.beginPath();c.moveTo(x+fw/2,y+Dp-14);c.lineTo(x+fw/2,y+fw/2);c.lineTo(x+W-6,y+fw/2);c.stroke();L(x+W-6,y+fw/2,x+W-13,y+fw/2-5);L(x+W-6,y+fw/2,x+W-13,y+fw/2+5);c.font='600 9px Manrope,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#1d2321';c.fillText('UP',x+fw/2,y+Dp-7);break}
 default:R(x,y,W,Dp,3,col);
 }
}

function wallPath(c,w,s){c.beginPath();c.moveTo(w.x1*s,w.y1*s);c.lineTo(w.x2*s,w.y2*s)}

function renderPlan(c,s,o={}){
 const showSel=!o.export;
 // rooms
 for(const r of F().rooms){c.beginPath();r.points.forEach(([x,y],i)=>i?c.lineTo(x*s,y*s):c.moveTo(x*s,y*s));c.closePath();c.fillStyle=r.floor;c.fill();
  if(showSel&&sel&&sel.kind==='room'&&sel.id===r.id){c.strokeStyle=TH.sel;c.lineWidth=2;c.setLineDash([6,4]);c.stroke();c.setLineDash([])}}
 const below=state.floors[state.cur-1];
 if(below&&!o.export){c.lineCap='square';for(const w of below.walls){wallPath(c,w,s);c.strokeStyle='rgba(110,118,114,.3)';c.lineWidth=w.thickness*s;c.stroke()}c.lineCap='butt'}
 if(below)for(const it of below.items)if(isStair(it)){const P=stairPoly(it),path=()=>{c.beginPath();P.forEach(([x,y],i)=>i?c.lineTo(x*s,y*s):c.moveTo(x*s,y*s));c.closePath()};path();c.fillStyle='#ffffff';c.fill();drawItem(c,it,s,false,true);c.setLineDash([6,4]);c.strokeStyle='#1d2321';c.lineWidth=1.2;path();c.stroke();c.setLineDash([]);c.strokeStyle='#5b4636';c.lineWidth=Math.max(3,.05*s);c.lineCap='round';for(const[a,b]of railSegs(it)){c.beginPath();c.moveTo(a[0]*s,a[1]*s);c.lineTo(b[0]*s,b[1]*s);c.stroke()}c.lineCap='butt';const fw0=Math.min(1,it.w*.45,it.d*.45),cc=it.type==='stairs_l'?toWorldI(it,fw0/2,-it.d/2+fw0/2):[it.x,it.y];c.font='600 10px Manrope,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#5b4636';c.fillText('STAIR OPENING',cc[0]*s,cc[1]*s)}
 const items=[...F().items].sort((a,b)=>(b.type==='rug')-(a.type==='rug'));
 for(const it of items)if(it.type==='rug')drawItem(c,it,s,showSel);
 // walls
 c.lineCap='square';c.lineJoin='miter';
 for(const w of F().walls){wallPath(c,w,s);c.strokeStyle=TH.wallEdge;c.lineWidth=w.thickness*s+2;c.stroke()}
 for(const w of F().walls){wallPath(c,w,s);c.strokeStyle=showSel&&sel&&sel.kind==='wall'&&sel.id===w.id?TH.sel:TH.wallFill;c.lineWidth=w.thickness*s;c.stroke()}
 c.lineCap='butt';
 for(const op of F().openings)drawOpening(c,op,s,showSel&&sel&&sel.kind==='opening'&&sel.id===op.id);
 for(const it of items)if(it.type!=='rug')drawItem(c,it,s,showSel);
 if(state.opts.tags){const tg=opTags();c.font='600 10px Manrope,system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';for(const op of F().openings){const g=opGeom(op);if(!g)continue;const side=op.type==='door'?-((op.flip&2)?-1:1):1;const off=(g.w.thickness/2)*s+13;const x=g.cx*s+g.nx*off*side,y=g.cy*s+g.ny*off*side;c.beginPath();if(op.type==='door')c.arc(x,y,10,0,Math.PI*2);else rr(c,x-12,y-8,24,16,3);c.fillStyle='#fff';c.fill();c.strokeStyle=op.type==='door'?'#a0522d':'#3a7fb5';c.lineWidth=1.2;c.stroke();c.fillStyle='#1d2321';c.fillText(tg.get(op.id)||'',x,y)}}
 // room labels
 c.textAlign='center';c.textBaseline='middle';
 for(const r of F().rooms){const[cx,cy]=centroid(r.points);const A=Math.abs(polyArea(r.points));if(Math.sqrt(A)*s<40)continue;
  c.font='600 12px Manrope,system-ui,sans-serif';const t1=r.name,t2=A.toFixed(1)+' m²';const tw=Math.max(c.measureText(t1).width,c.measureText(t2).width)+12;
  c.fillStyle=TH.labelBg;rr(c,cx*s-tw/2,cy*s-17,tw,34,6);c.fill();c.fillStyle=TH.ink;c.fillText(t1,cx*s,cy*s-7);c.font='11px Manrope,system-ui,sans-serif';c.fillStyle=TH.muted;c.fillText(t2,cx*s,cy*s+8)}
 // dimensions
 if(state.opts.dims&&s>=25){c.font='11px Manrope,system-ui,sans-serif';for(const w of F().walls){const v=wv(w);if(v.L*s<40)continue;const off=w.thickness*s/2+10;const mx=(w.x1+w.x2)/2*s+v.nx*-off,my=(w.y1+w.y2)/2*s+v.ny*-off;let a=Math.atan2(v.uy,v.ux);if(a>Math.PI/2+1e-3||a<-Math.PI/2+1e-3)a+=Math.PI;c.save();c.translate(mx,my);c.rotate(a);const t=fmtLen(v.L);c.lineWidth=3;c.strokeStyle=TH.paper;c.strokeText(t,0,0);c.fillStyle=TH.muted;c.fillText(t,0,0);c.restore()}}
 // wall handles
 if(showSel&&sel&&sel.kind==='wall'){const w=getSel();if(w)for(const[x,y]of[[w.x1,w.y1],[w.x2,w.y2]]){c.beginPath();c.arc(x*s,y*s,6,0,Math.PI*2);c.fillStyle='#fff';c.fill();c.lineWidth=2;c.strokeStyle=TH.sel;c.stroke()}}
}

function drawItem(c,it,s,showSel,ghost){c.save();c.translate(it.x*s,it.y*s);c.rotate(it.rot*D2R);if(ghost)c.globalAlpha=.6;sym(c,it.type,it.w,it.d,it.color,s);
 if(showSel&&sel&&sel.kind==='item'&&sel.id===it.id){const W=it.w*s,Dp=it.d*s;c.globalAlpha=1;c.strokeStyle=TH.sel;c.lineWidth=1.5;c.setLineDash([5,3]);c.strokeRect(-W/2-3,-Dp/2-3,W+6,Dp+6);c.setLineDash([]);
  c.beginPath();c.moveTo(0,-Dp/2-3);c.lineTo(0,-Dp/2-22);c.stroke();c.beginPath();c.arc(0,-Dp/2-26,6,0,Math.PI*2);c.fillStyle='#fff';c.fill();c.stroke();
  c.fillStyle=TH.sel;c.fillRect(W/2-2,Dp/2-2,9,9)}
 c.restore()}

function drawOpening(c,op,s,isSel,preview){const g=opGeom(op);if(!g)return;const W=op.width*s,T=g.w.thickness*s;
 c.save();c.translate(g.cx*s,g.cy*s);c.rotate(Math.atan2(g.uy,g.ux));
 c.fillStyle=preview?'rgba(47,111,237,.25)':TH.gap;c.fillRect(-W/2,-T/2-1,W,T+2);
 c.strokeStyle=isSel?TH.sel:TH.wallEdge;c.lineWidth=1.2;
 const L=(a,b,e,f)=>{c.beginPath();c.moveTo(a,b);c.lineTo(e,f);c.stroke()};
 L(-W/2,-T/2,-W/2,T/2);L(W/2,-T/2,W/2,T/2);
 if(op.type==='window'){L(-W/2,-T/2,W/2,-T/2);L(-W/2,T/2,W/2,T/2);c.strokeStyle=isSel?TH.sel:'#4b93c9';c.lineWidth=2;L(-W/2,0,W/2,0)}
 else if(op.width>=2){c.lineWidth=1.6;L(-W/2,0,W/2,0);c.lineWidth=1;c.setLineDash([5,4]);c.strokeRect(-W/2,-T/2-.05*s-W*.0,W,T+.1*s);c.setLineDash([])}
 else{const hs=(op.flip&1)?1:-1,sw=(op.flip&2)?-1:1,hx=hs*W/2,hy=sw*T/2;c.lineWidth=2;L(hx,hy,hx,hy+sw*W);
  const a1=Math.atan2(sw*W,0),a2=Math.atan2(0,-2*hx);let d=a2-a1;d=((d+3*Math.PI)%(2*Math.PI))-Math.PI;c.lineWidth=1;c.setLineDash([4,3]);c.beginPath();c.arc(hx,hy,W,a1,a2,d<0);c.stroke();c.setLineDash([])}
 if(isSel){c.strokeStyle=TH.sel;c.lineWidth=1.5;c.strokeRect(-W/2-3,-T/2-4,W+6,T+8)}
 c.restore()}


function label(c, txt, x, y) { c.font = '600 12px Manrope,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(txt).width + 12; c.fillStyle = '#202932'; rr(c, x - w / 2, y - 10, w, 20, 5); c.fill(); c.fillStyle = '#fff'; c.fillText(txt, x, y); }

export interface View2D { s: number; ox: number; oy: number }

/** Interaction + drawing engine for the 2D plan. One instance per mounted plan view. */
/** Half width/depth of an item along the plan axes, for its rotation */
function halfExt(it) { const a = (it.rot || 0) * D2R, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a)); return [(it.w * c + it.d * sn) / 2, (it.w * sn + it.d * c) / 2]; }

export class PlanEngine {
  view: View2D = { s: 60, ox: 0, oy: 0 };
  W = 0; H = 0;
  mouse = { sx: 0, sy: 0, wx: 0, wy: 0, in: false, snap: null };
  snapMark = null; drawing = null; drag = null; hoverOp = null; spaceDown = false;
  ptrs = new Map();
  redraw: () => void = () => {};
  onCoords: (x: number, y: number) => void = () => {};
  onCursor: (c: string) => void = () => {};

  get st() { return useEditor.getState(); }
  sync() { state = this.st.project; sel = this.st.sel; TH = this.st.theme === 'dark' ? DARK : LIGHT; }
  g05(v) { return state.opts.snap ? Math.round(v * 20) / 20 : v; }
  toW(sx, sy) { return [(sx - this.view.ox) / this.view.s, (sy - this.view.oy) / this.view.s]; }

  resize(w, h) { const first = !this.W; this.W = w; this.H = h; if (first) this.fit(); this.redraw(); }
  fit() {
    this.sync(); if (!state) return;
    const b = floorBounds(F());
    if (!b) { this.view = { s: 60, ox: this.W / 2, oy: this.H / 2 }; this.redraw(); return; }
    const pad = 60;
    this.view.s = clamp(Math.min((this.W - pad * 2) / Math.max(b.w, 1), (this.H - pad * 2) / Math.max(b.h, 1)), 10, 300);
    this.view.ox = this.W / 2 - (b.x0 + b.w / 2) * this.view.s; this.view.oy = this.H / 2 - (b.y0 + b.h / 2) * this.view.s;
    this.redraw();
  }
  zoomAt(sx, sy, f) { const v = this.view, ns = clamp(v.s * f, 8, 400), k = ns / v.s; v.ox = sx - (sx - v.ox) * k; v.oy = sy - (sy - v.oy) * k; v.s = ns; this.redraw(); }
  zoom(f) { this.zoomAt(this.W / 2, this.H / 2, f); }

  // ---------- drawing ----------
  draw(ctx) {
    this.sync(); if (!state) return;
    setUnits(state.opts.units);
    const c = ctx;
    c.fillStyle = TH.paper; c.fillRect(0, 0, this.W, this.H);
    if (state.opts.grid) this.drawGrid(c);
    c.save(); c.translate(this.view.ox, this.view.oy);
    renderPlan(c, this.view.s);
    if (state.opts.mep) drawMEP(c, state, state.cur, this.view.s, state.opts.mep);
    this.drawOverlay(c);
    c.restore();
  }
  drawGrid(c) {
    const s = this.view.s, [wx0, wy0] = this.toW(0, 0), [wx1, wy1] = this.toW(this.W, this.H);
    const lines = (step, col) => { c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); for (let x = Math.floor(wx0 / step) * step; x <= wx1; x += step) { const sx = Math.round(x * s + this.view.ox) + .5; c.moveTo(sx, 0); c.lineTo(sx, this.H); } for (let y = Math.floor(wy0 / step) * step; y <= wy1; y += step) { const sy = Math.round(y * s + this.view.oy) + .5; c.moveTo(0, sy); c.lineTo(this.W, sy); } c.stroke(); };
    if (s >= 90) lines(.1, TH.grid1); else if (s >= 30) lines(.5, TH.grid2);
    lines(1, TH.grid3);
  }
  drawOverlay(c) {
    const s = this.view.s, d = this.drag, st = this.st;
    if (this.drawing && this.mouse.snap) {
      const [a, b] = this.drawing.start, [x, y] = this.mouse.snap;
      c.lineCap = 'square'; c.strokeStyle = 'rgba(47,111,237,.55)'; c.lineWidth = state.defaults.wallT * s; c.beginPath(); c.moveTo(a * s, b * s); c.lineTo(x * s, y * s); c.stroke(); c.lineCap = 'butt';
      const L = Math.hypot(x - a, y - b); if (L > .01) label(c, fmtLen(L), (a + x) / 2 * s, (b + y) / 2 * s - 18);
    }
    if (d && d.type === 'room') {
      const x0 = Math.min(d.x0, d.x1), y0 = Math.min(d.y0, d.y1), w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
      c.fillStyle = 'rgba(47,111,237,.12)'; c.fillRect(x0 * s, y0 * s, w * s, h * s); c.strokeStyle = '#2f6fed'; c.lineWidth = state.defaults.wallT * s; c.globalAlpha = .6; c.strokeRect(x0 * s, y0 * s, w * s, h * s); c.globalAlpha = 1;
      if (w > .05) label(c, fmtLen(w), (x0 + w / 2) * s, y0 * s - 18); if (h > .05) label(c, fmtLen(h), (x0 + w) * s + 34, (y0 + h / 2) * s); if (w > .3 && h > .3) label(c, fmtArea(w * h), (x0 + w / 2) * s, (y0 + h / 2) * s);
    }
    if (this.drag || st.tool === 'wall' || st.tool === 'room') this.drawGuides(c);
    if (this.hoverOp) drawOpening(c, this.hoverOp, s, false, true);
    const pl = st.placing;
    if (pl && this.mouse.in) { const p = PROTO[pl.type]; let w = p.w, dd = p.d; if (isStair({ type: pl.type })) { const sd = stairDims(pl.type, F().height); w = sd.w; dd = sd.d; } drawItem(c, { ...p, w, d: dd, x: pl.x, y: pl.y, rot: pl.rot }, s, false, true); }
    if (this.snapMark) { c.beginPath(); c.arc(this.snapMark[0] * s, this.snapMark[1] * s, 7, 0, Math.PI * 2); c.strokeStyle = '#e0613b'; c.lineWidth = 2; c.stroke(); }
    if ((st.tool === 'wall' || st.tool === 'room') && this.mouse.snap && this.mouse.in && !this.snapMark) { c.beginPath(); c.arc(this.mouse.snap[0] * s, this.mouse.snap[1] * s, 3.5, 0, Math.PI * 2); c.fillStyle = '#2f6fed'; c.fill(); }
  }

  // ---------- alignment guides ----------
  /** x and y lines worth lining up with: wall ends, room corners, other items' centres and edges */
  alignTargets(skipId) {
    const xs = [], ys = [], f = F();
    for (const w of f.walls) { xs.push(w.x1, w.x2); ys.push(w.y1, w.y2); }
    for (const r of f.rooms) for (const [x, y] of r.points) { xs.push(x); ys.push(y); }
    for (const it of f.items) { if (it.id === skipId) continue; const [hx, hy] = halfExt(it); xs.push(it.x, it.x - hx, it.x + hx); ys.push(it.y, it.y - hy, it.y + hy); }
    return { xs, ys };
  }
  /** Snap a moving item so its centre or an edge lines up with something nearby; remembers the guide lines to draw */
  alignItem(it, x, y) {
    const tol = 8 / this.view.s, { xs, ys } = this.alignTargets(it.id), [hx, hy] = halfExt(it); this.guides = [];
    const pick = (v, offs, list) => { let best = null; for (const o of offs) for (const tv of list) { const d = Math.abs(v + o - tv); if (d < tol && (!best || d < best.d)) best = { d, v: tv - o, line: tv }; } return best; };
    const bx = pick(x, [0, -hx, hx], xs), by = pick(y, [0, -hy, hy], ys);
    if (bx) { x = bx.v; this.guides.push({ x: bx.line }); }
    if (by) { y = by.v; this.guides.push({ y: by.line }); }
    return [x, y];
  }
  drawGuides(c) {
    if (!this.guides || !this.guides.length) return;
    const s = this.view.s, [wx0, wy0] = this.toW(0, 0), [wx1, wy1] = this.toW(this.W, this.H);
    c.save(); c.strokeStyle = '#e0457b'; c.lineWidth = 1; c.setLineDash([6, 4]); c.beginPath();
    for (const g of this.guides) { if (g.x != null) { c.moveTo(g.x * s, wy0 * s); c.lineTo(g.x * s, wy1 * s); } else { c.moveTo(wx0 * s, g.y * s); c.lineTo(wx1 * s, g.y * s); } }
    c.stroke(); c.restore();
  }

  // ---------- geometry helpers ----------
  snapPt(wx, wy, o: any = {}) {
    this.snapMark = null; this.guides = []; const tol = 12 / this.view.s; let best = null, bd = tol;
    for (const w of F().walls) { if (o.skip && o.skip.has(w.id)) continue; for (const [x, y] of [[w.x1, w.y1], [w.x2, w.y2]]) { const d = Math.hypot(x - wx, y - wy); if (d < bd) { bd = d; best = [x, y]; } } }
    if (!best) for (const r of F().rooms) for (const [x, y] of r.points) { const d = Math.hypot(x - wx, y - wy); if (d < bd) { bd = d; best = [x, y]; } }
    if (best) { this.snapMark = best; return [...best]; }
    let x = this.g05(wx), y = this.g05(wy);
    this.guides = [];
    { const ax = this.alignTargets(null); let bx = null, by = null; for (const v of ax.xs) { const d = Math.abs(v - wx); if (d < tol && (!bx || d < bx.d)) bx = { d, v }; } for (const v of ax.ys) { const d = Math.abs(v - wy); if (d < tol && (!by || d < by.d)) by = { d, v }; } if (bx) { x = bx.v; this.guides.push({ x: bx.v }); } if (by) { y = by.v; this.guides.push({ y: by.v }); } }
    if (o.from) {
      const [fx, fy] = o.from, dx = x - fx, dy = y - fy, L = Math.hypot(dx, dy);
      if (L > 1e-6) {
        let a = Math.atan2(dy, dx);
        if (o.shift) { a = Math.round(a / (Math.PI / 4)) * (Math.PI / 4); const l = this.g05(L); x = fx + Math.cos(a) * l; y = fy + Math.sin(a) * l; }
        else { if (Math.abs(dy) / L < Math.sin(5 * D2R)) y = fy; else if (Math.abs(dx) / L < Math.sin(5 * D2R)) x = fx; }
      }
    }
    return [x, y];
  }
  hitTest(wx, wy) {
    const tol = 6 / this.view.s, f = F();
    for (let i = f.openings.length - 1; i >= 0; i--) { const op = f.openings[i], g = opGeom(op); if (!g) continue; const px = wx - g.cx, py = wy - g.cy, al = px * g.ux + py * g.uy, pe = px * g.nx + py * g.ny; if (Math.abs(al) <= op.width / 2 && Math.abs(pe) <= g.w.thickness / 2 + tol) return { kind: 'opening', id: op.id }; }
    const its = [...f.items].sort((a, b) => (b.type === 'rug') - (a.type === 'rug')).reverse();
    for (const it of its) { const [lx, ly] = toLocal(it, wx, wy); if (Math.abs(lx) <= it.w / 2 + tol && Math.abs(ly) <= it.d / 2 + tol) return { kind: 'item', id: it.id }; }
    for (let i = f.openings.length - 1; i >= 0; i--) { const op = f.openings[i]; if (op.type !== 'door') continue; const g = opGeom(op); if (!g) continue; const px = wx - g.cx, py = wy - g.cy, al = px * g.ux + py * g.uy, pe = (px * g.nx + py * g.ny) * ((op.flip & 2) ? -1 : 1); if (Math.abs(al) <= op.width / 2 && pe > 0 && pe <= op.width + g.w.thickness / 2) return { kind: 'opening', id: op.id }; }
    for (let i = f.walls.length - 1; i >= 0; i--) { const w = f.walls[i]; if (distSeg(wx, wy, w.x1, w.y1, w.x2, w.y2).d <= w.thickness / 2 + tol) return { kind: 'wall', id: w.id }; }
    for (let i = f.rooms.length - 1; i >= 0; i--) if (inPoly(wx, wy, f.rooms[i].points)) return { kind: 'room', id: f.rooms[i].id };
    return null;
  }
  nearestWall(wx, wy, max) { let best = null; for (const w of F().walls) { const r = distSeg(wx, wy, w.x1, w.y1, w.x2, w.y2); if (r.d <= max && (!best || r.d < best.d)) best = { w, t: r.t, d: r.d }; } return best; }
  refsAt(x, y) { const out = [], e = 1e-4; for (const w of F().walls) { if (Math.hypot(w.x1 - x, w.y1 - y) < e) out.push({ id: w.id, kind: 'w', k: 1 }); if (Math.hypot(w.x2 - x, w.y2 - y) < e) out.push({ id: w.id, kind: 'w', k: 2 }); } for (const r of F().rooms) r.points.forEach((p, i) => { if (Math.hypot(p[0] - x, p[1] - y) < e) out.push({ id: r.id, kind: 'r', k: i }); }); return out.map((r) => ({ ...r, x0: x, y0: y })); }
  moveRefs(f, refs, dx, dy, abs?) {
    for (const r of refs) {
      const nx = abs ? abs[0] : r.x0 + dx, ny = abs ? abs[1] : r.y0 + dy;
      if (r.kind === 'w') { const w = f.walls.find((q) => q.id === r.id); if (w) { w['x' + r.k] = nx; w['y' + r.k] = ny; } }
      else { const rm = f.rooms.find((q) => q.id === r.id); if (rm) rm.points[r.k] = [nx, ny]; }
    }
  }
  covered(a, b) { return F().walls.some((w) => distSeg(a[0], a[1], w.x1, w.y1, w.x2, w.y2).d < .01 && distSeg(b[0], b[1], w.x1, w.y1, w.x2, w.y2).d < .01); }

  // ---------- actions ----------
  addItem(type, x, y, rot = 0) {
    const p = PROTO[type]; const stair = /^stairs/.test(type); let id;
    this.st.mutate((P, f) => { const it = { id: uid(), type, x: this.g05(x), y: this.g05(y), rot, w: p.w, d: p.d, h: stair ? f.height : p.h, color: p.color, elev: 0 }; if (stair) Object.assign(it, stairDims(type, it.h)); f.items.push(it); id = it.id; });
    this.st.setSel({ kind: 'item', id });
  }
  placeOpening(wx, wy) {
    const tool = this.st.tool, nw = this.nearestWall(wx, wy, .5);
    if (!nw) { this.st.showToast(t('clickWall')); return; }
    const L = wv(nw.w).L, d = tool === 'door' ? { width: .9, height: 2.1, sill: 0 } : { width: 1.2, height: 1.3, sill: .9 }, width = Math.min(d.width, L - .1);
    if (width < .3) { this.st.showToast(t('wallShort')); return; }
    const tt = clamp(nw.t, width / 2 / L, 1 - width / 2 / L); let id;
    this.st.mutate((P, f) => { const op = { id: uid(), type: tool, wallId: nw.w.id, t: tt, ...d, width, flip: 0 }; f.openings.push(op); id = op.id; if (tool === 'door') { const want = exitSwing(P, P.cur, op); if (want != null) op.flip = want; } });
    this.hoverOp = null; this.st.setSel({ kind: 'opening', id });
  }
  finishWall() { this.drawing = null; this.snapMark = null; this.redraw(); }
  cancel() { if (this.drawing) this.finishWall(); else if (this.st.placing) { this.st.setPlacing(null); this.redraw(); } else { this.st.setSel(null); this.redraw(); } }

  // ---------- pointer ----------
  down(e, sx, sy) {
    this.sync(); if (!state) return;
    this.ptrs.set(e.pointerId, [sx, sy]);
    if (this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; this.cancelDrag(); this.drag = { type: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]), s0: this.view.s, m0: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ox0: this.view.ox, oy0: this.view.oy }; return; }
    const [wx, wy] = this.toW(sx, sy), st = this.st, tool = st.tool;
    if (e.button === 1 || (e.button === 0 && (this.spaceDown || tool === 'pan'))) { this.drag = { type: 'pan', sx, sy, ox: this.view.ox, oy: this.view.oy }; this.onCursor('grabbing'); return; }
    if (e.button === 2) { this.cancel(); return; }
    if (st.placing) { const { type, rot } = st.placing; this.addItem(type, wx, wy, rot); if (!e.shiftKey) { st.setPlacing(null); st.setTool('select'); } return; }
    if (tool === 'wall') {
      const p = this.snapPt(wx, wy, { from: this.drawing && this.drawing.start, shift: e.shiftKey });
      if (!this.drawing) { this.drawing = { start: p, first: p }; this.redraw(); return; }
      if (Math.hypot(p[0] - this.drawing.start[0], p[1] - this.drawing.start[1]) < .05) { this.finishWall(); return; }
      const s0 = this.drawing.start;
      st.mutate((P, f) => { f.walls.push({ id: uid(), x1: s0[0], y1: s0[1], x2: p[0], y2: p[1], thickness: P.defaults.wallT, height: P.defaults.wallH, color: '#f4f1ea' }); });
      if (Math.hypot(p[0] - this.drawing.first[0], p[1] - this.drawing.first[1]) < 1e-3) this.finishWall(); else this.drawing.start = p;
      return;
    }
    if (tool === 'room') { const p = this.snapPt(wx, wy); this.drag = { type: 'room', x0: p[0], y0: p[1], x1: p[0], y1: p[1] }; return; }
    if (tool === 'door' || tool === 'window') { this.placeOpening(wx, wy); return; }
    // select tool
    const px = 1 / this.view.s, o = getSel();
    if (o && sel.kind === 'item') {
      const Dp = o.d * this.view.s, [rx, ry] = toWorldI(o, 0, -(Dp / 2 + 26) / this.view.s);
      if (Math.hypot(wx - rx, wy - ry) < 10 * px) { st.begin(); this.drag = { type: 'rotate', id: o.id }; return; }
      const [qx, qy] = toWorldI(o, o.w / 2 + 2 * px, o.d / 2 + 2 * px);
      if (Math.hypot(wx - qx, wy - qy) < 10 * px) { st.begin(); this.drag = { type: 'resize', id: o.id }; return; }
    }
    if (o && sel.kind === 'wall') for (const k of [1, 2]) if (Math.hypot(wx - o['x' + k], wy - o['y' + k]) < 10 * px) { const refs = this.refsAt(o['x' + k], o['y' + k]); st.begin(); this.drag = { type: 'wallEnd', refs, skip: new Set(refs.filter((r) => r.kind === 'w').map((r) => r.id)) }; return; }
    const hit = this.hitTest(wx, wy); st.setSel(hit); this.sync();
    if (hit) {
      const ob = getSel(); st.begin();
      if (hit.kind === 'item') this.drag = { type: 'move', id: ob.id, dx: wx - ob.x, dy: wy - ob.y };
      else if (hit.kind === 'opening') this.drag = { type: 'op', id: ob.id };
      else if (hit.kind === 'wall') this.drag = { type: 'wall', sx0: wx, sy0: wy, r1: this.refsAt(ob.x1, ob.y1), r2: this.refsAt(ob.x2, ob.y2) };
      else { st.end(false); this.drag = { type: 'pan', sx, sy, ox: this.view.ox, oy: this.view.oy }; }
    } else this.drag = { type: 'pan', sx, sy, ox: this.view.ox, oy: this.view.oy };
    this.redraw();
  }
  cancelDrag() { const d = this.drag; if (d && ['move', 'rotate', 'resize', 'op', 'wall', 'wallEnd'].includes(d.type)) this.st.end(!!d.moved); this.drag = null; }
  move(e, sx, sy) {
    this.sync(); if (!state) return;
    if (this.ptrs.has(e.pointerId)) this.ptrs.set(e.pointerId, [sx, sy]);
    const [wx, wy] = this.toW(sx, sy); this.mouse = { ...this.mouse, sx, sy, wx, wy, in: true };
    this.onCoords(wx, wy);
    const d = this.drag, st = this.st;
    if (d) {
      d.moved = true;
      const live = (fn) => st.mutate((P, f) => fn(f), false);
      switch (d.type) {
        case 'pinch': { if (this.ptrs.size < 2) break; const [a, b] = [...this.ptrs.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ns = clamp(d.s0 * dd / d.d0, 8, 400), wx0 = (d.m0[0] - d.ox0) / d.s0, wy0 = (d.m0[1] - d.oy0) / d.s0; this.view.s = ns; this.view.ox = m[0] - wx0 * ns; this.view.oy = m[1] - wy0 * ns; break; }
        case 'pan': this.view.ox = d.ox + sx - d.sx; this.view.oy = d.oy + sy - d.sy; break;
        case 'room': { const p = this.snapPt(wx, wy); d.x1 = p[0]; d.y1 = p[1]; break; }
        case 'move': live((f) => { const it = f.items.find((q) => q.id === d.id); if (!it) return; let x = this.g05(wx - d.dx), y = this.g05(wy - d.dy); this.guides = []; if (!e.altKey) { const [ax, ay] = this.alignItem(it, wx - d.dx, wy - d.dy); if (this.guides.some((g) => g.x != null)) x = ax; if (this.guides.some((g) => g.y != null)) y = ay; } it.x = x; it.y = y; }); break;
        case 'rotate': live((f) => { const it = f.items.find((q) => q.id === d.id); if (!it) return; let a = Math.atan2(wy - it.y, wx - it.x) / D2R + 90; if (!e.shiftKey) a = Math.round(a / 15) * 15; it.rot = ((a % 360) + 360) % 360; }); break;
        case 'resize': live((f) => { const it = f.items.find((q) => q.id === d.id); if (!it) return; const [lx, ly] = toLocal(it, wx, wy); it.w = Math.max(.1, this.g05(Math.abs(lx) * 2)); it.d = Math.max(.05, this.g05(Math.abs(ly) * 2)); }); break;
        case 'op': live((f) => { const op = f.openings.find((q) => q.id === d.id); if (!op) return; const g = opGeomF(f, op); if (!g) return; const s = (wx - g.w.x1) * g.ux + (wy - g.w.y1) * g.uy, hw = op.width / 2; op.t = clamp(this.g05(s), hw, g.L - hw) / g.L; }); break;
        case 'wallEnd': { const p = this.snapPt(wx, wy, { skip: d.skip }); live((f) => this.moveRefs(f, d.refs, 0, 0, p)); break; }
        case 'wall': { const dx = this.g05(wx - d.sx0), dy = this.g05(wy - d.sy0); live((f) => { this.moveRefs(f, d.r1, dx, dy); this.moveRefs(f, d.r2, dx, dy); }); break; }
      }
      this.redraw(); return;
    }
    this.hoverOp = null; const tool = st.tool;
    if (st.placing) st.setPlacing({ ...st.placing, x: this.g05(wx), y: this.g05(wy) });
    else if (tool === 'wall') this.mouse.snap = this.snapPt(wx, wy, { from: this.drawing && this.drawing.start, shift: e.shiftKey });
    else if (tool === 'room') this.mouse.snap = this.snapPt(wx, wy);
    else if (tool === 'door' || tool === 'window') { const nw = this.nearestWall(wx, wy, .5); if (nw) { const L = wv(nw.w).L, width = Math.min(tool === 'door' ? .9 : 1.2, L - .1); this.hoverOp = { wallId: nw.w.id, type: tool, t: clamp(nw.t, width / 2 / L, 1 - width / 2 / L), width, flip: 0 }; } }
    else if (tool === 'select') { const h = this.hitTest(wx, wy); this.onCursor(h ? (h.kind === 'room' ? 'default' : 'move') : 'default'); }
    this.redraw();
  }
  up(e) {
    this.ptrs.delete(e.pointerId);
    const d = this.drag; if (!d) return;
    if (d.type === 'pinch') { if (this.ptrs.size < 2) this.drag = null; return; }
    this.drag = null; this.snapMark = null; this.guides = []; const st = this.st;
    if (d.type === 'pan') { this.onCursor(st.tool === 'pan' ? 'grab' : 'default'); return; }
    if (d.type === 'room') {
      const x0 = Math.min(d.x0, d.x1), y0 = Math.min(d.y0, d.y1), x1 = Math.max(d.x0, d.x1), y1 = Math.max(d.y0, d.y1);
      if (x1 - x0 >= .5 && y1 - y0 >= .5) {
        const P4 = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; let id;
        const missing = []; for (let i = 0; i < 4; i++) { const a = P4[i], b = P4[(i + 1) % 4]; if (!this.covered(a, b)) missing.push([a, b]); }
        st.mutate((P, f) => {
          for (const [a, b] of missing) f.walls.push({ id: uid(), x1: a[0], y1: a[1], x2: b[0], y2: b[1], thickness: P.defaults.wallT, height: P.defaults.wallH, color: '#f4f1ea' });
          const r = { id: uid(), name: t('room') + ' ' + (f.rooms.length + 1), floor: ROOMCOL[f.rooms.length % ROOMCOL.length], points: P4 }; f.rooms.push(r); id = r.id;
        });
        st.setSel({ kind: 'room', id });
      }
      this.redraw(); return;
    }
    st.end(!!d.moved); this.redraw();
  }
  leave() { this.mouse.in = false; if (!this.drag) { this.hoverOp = null; this.redraw(); } }
  dbl() { if (this.drawing) this.finishWall(); }
  drop(type, sx, sy) { const [wx, wy] = this.toW(sx, sy); this.st.setPlacing(null); this.addItem(type, wx, wy); this.st.setTool('select'); }

  // ---------- keyboard (returns true if handled) ----------
  key(e) {
    const st = this.st, k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); return true; }
    if (mod && k === 'y') { e.preventDefault(); st.redo(); return true; }
    if (mod && k === 'd') { e.preventDefault(); actions.duplicate(); return true; }
    if (k === ' ') { this.spaceDown = true; this.onCursor('grab'); e.preventDefault(); return true; }
    if (k === 'escape') { this.cancel(); return true; }
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); actions.remove(); return true; }
    if (k === 'f' && !mod) { actions.flip(e.shiftKey ? 1 : 2); return true; }
    if (k === 'q') { actions.rotate(e.shiftKey ? -90 : -15); return true; }
    if (k === 'e') { actions.rotate(e.shiftKey ? 90 : 15); return true; }
    if (st.sel && st.sel.kind === 'item' && e.key.startsWith('Arrow')) {
      e.preventDefault(); const s = e.shiftKey ? .5 : .05;
      st.mutate((P, f) => { const it = f.items.find((q) => q.id === st.sel.id); if (!it) return; if (e.key === 'ArrowLeft') it.x -= s; if (e.key === 'ArrowRight') it.x += s; if (e.key === 'ArrowUp') it.y -= s; if (e.key === 'ArrowDown') it.y += s; });
      return true;
    }
    const map = { v: 'select', w: 'wall', r: 'room', d: 'door', n: 'window', h: 'pan' };
    if (map[k] && !mod) { st.setTool(map[k]); this.drawing = null; this.redraw(); return true; }
    return false;
  }
  keyUp(e) { if (e.key === ' ') { this.spaceDown = false; this.onCursor('default'); } }

  /** PNG of the current floor at a fixed scale */
  exportPng(): string | null {
    this.sync(); const b = floorBounds(F()); if (!b) return null;
    const s = Math.min(90, 3600 / (b.w + 2), 3600 / (b.h + 2)), c = document.createElement('canvas');
    c.width = Math.round((b.w + 2) * s); c.height = Math.round((b.h + 2) * s + 40);
    const x = c.getContext('2d'); const keep = TH; TH = LIGHT;
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#202932'; x.font = '700 18px Manrope,system-ui,sans-serif'; x.fillText(`${state.name} · ${F().name}`, s * .5, 28);
    x.translate((1 - b.x0) * s, (1 - b.y0) * s + 40); renderPlan(x, s, { export: true }); TH = keep;
    return c.toDataURL('image/png');
  }
}

/** Selection actions shared by keyboard, floating bar and properties panel */
export const actions = {
  remove() { const st = useEditor.getState(), s = st.sel; if (!s) return; st.mutate((P, f) => { if (s.kind === 'wall') f.openings = f.openings.filter((o) => o.wallId !== s.id); const key = { item: 'items', wall: 'walls', opening: 'openings', room: 'rooms' }[s.kind]; f[key] = f[key].filter((o) => o.id !== s.id); }); st.setSel(null); },
  duplicate() { const st = useEditor.getState(), s = st.sel; if (!s || s.kind !== 'item') return; let id; st.mutate((P, f) => { const o = f.items.find((q) => q.id === s.id); if (!o) return; const c = { ...o, id: uid(), x: o.x + .3, y: o.y + .3 }; f.items.push(c); id = c.id; }); if (id) st.setSel({ kind: 'item', id }); },
  rotate(deg) { const st = useEditor.getState(); if (st.placing) { st.setPlacing({ ...st.placing, rot: (st.placing.rot + deg + 360) % 360 }); return; } const s = st.sel; if (!s || s.kind !== 'item') return; st.mutate((P, f) => { const o = f.items.find((q) => q.id === s.id); if (o) o.rot = ((o.rot + deg) % 360 + 360) % 360; }); },
  flip(bit) { const st = useEditor.getState(), s = st.sel; if (!s || s.kind !== 'opening') return; st.mutate((P, f) => { const o = f.openings.find((q) => q.id === s.id); if (o && o.type === 'door') o.flip ^= bit; }); },
};
export { sym as drawSymbol };
