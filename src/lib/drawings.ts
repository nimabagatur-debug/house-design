// @ts-nocheck
/* Technical drawing sheets (SVG), ported from the single-file planner. Pure functions of the project. */
import type { Project } from './types';
import { D2R, lvS, wallBounds, polyArea, centroid, toWorldI, opGeom, wv, inPoly } from './geometry';
import { baseOf as baseOfP, opTypes as opTypesP, opTags, stairInfo, stairShape, roofRects } from './project';
import { getLang, t, L } from './i18n';
import { regionOf, wallSysOf } from './specs';
import { computeMEP } from './mep';

/** Sheet keys: cover, plan0..planN, elev1, elev2, sect, found, wall, roof, roofd, open */
export type SheetKey = string;
export function sheetList(P?: Project): [SheetKey, string, string][] {
  const apt = P?.meta?.kind === 'apartment', FL = P ? P.floors : [];
  return [
    ['cover', L('Нүүр хуудас', 'Cover sheet'), 'A-00'],
    ...FL.map((f, i) => ['plan' + i, L('План · ', 'Plan · ') + f.name, 'A-1' + i] as [string, string, string]),
    ['elev1', L('Урд ба ар фасад', 'Front & rear elevations'), 'A-20'], ['elev2', L('Хажуу фасадууд', 'Side elevations'), 'A-21'],
    ['sect', L('Барилгын зүсэлт 1–1', 'Building section 1–1'), 'A-30'],
    ...(apt ? [] : [['found', t('sheetFound'), 'A-40']] as [string, string, string][]),
    ['wall', t('sheetWall'), 'A-41'],
    ...(apt ? [] : [['roof', t('sheetRoof'), 'A-50'], ['roofd', t('sheetRoofD'), 'A-51']] as [string, string, string][]),
    ['open', t('sheetOpen'), 'A-60'],
    ...FL.map((f, i) => ['elec' + i, L('Цахилгаан · ', 'Electrical · ') + f.name, 'E-1' + i] as [string, string, string]),
    ...FL.map((f, i) => ['heat' + i, L('Халаалт · ', 'Heating · ') + f.name, 'H-1' + i] as [string, string, string]),
    ...FL.map((f, i) => ['vent' + i, L('Агааржуулалт · ', 'Ventilation · ') + f.name, 'V-1' + i] as [string, string, string]),
  ];
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MN = {
 'Foundation plan':'Суурийн төлөвлөгөө','Foundation wall':'Суурийн хана','Strip footing (below)':'Туузан суурь (доор)','1 — section shown on the right':'1 — зүсэлтийг баруун талд үзүүлэв',
 'Draw walls on the ground floor to generate the foundation plan.':'Суурийн төлөвлөгөө гаргахын тулд 1-р давхарт хана зурна уу.','Section 1–1 · strip footing':'1–1 зүсэлт · туузан суурь','Basement':'Подвал',
 'Basement slab 150':'Подвалын шал 150','Ground floor slab 200':'1-р давхрын хучилт 200','Ground floor slab 150':'1-р давхрын шал 150','Gravel bed 150':'Хайрган дэвсгэр 150','Compacted backfill':'Нягтруулсан дүүргэлт',
 'Frost depth — check for site':'Хөлдөлтийн гүн — газар дээр нь тодорхойлно','Strip footing C20/25':'Туузан суурь C20/25','Foundation wall C20/25':'Суурийн хана C20/25','XPS insulation 100':'XPS дулаалга 100',
 'Waterproofing (bitumen)':'Ус тусгаарлалт (битум)','Gravel bed 100':'Хайрган дэвсгэр 100','Exterior wall':'Гадна хана','Damp-proof course':'Чийг тусгаарлах давхарга',
 'Wall build-up · horizontal section':'Хананы бүтэц · хэвтээ зүсэлт','Wall build-up':'Хананы бүтэц','INSIDE':'ДОТОР','OUTSIDE':'ГАДНА','Add wall layers on the left.':'Зүүн талд хананы үе нэмнэ үү.',
 'Building section':'Барилгын зүсэлт','Building section · across the short side':'Барилгын зүсэлт · богино талаар','Draw walls first.':'Эхлээд хана зурна уу.','hip roof':'дөрвөн налуу дээвэр','stairs':'шат','Roof framing':'Дээврийн хийц',
 'ridge':'нуруу','drain':'ус зайлуулагч','slope 2%':'налуу 2%','parapet 250':'парапет 250','Blue lines: gutters along the eaves · blue circles: downpipes':'Цэнхэр шугам: борооны суваг · цэнхэр тойрог: ус зайлуулах хоолой',
 'Roof section · edge detail':'Дээврийн зүсэлт · ирмэгийн зангилаа','Ridge beam':'Нурууны дам','Ridge + hip rafters':'Нуруу + өнцгийн дам','Wall plate 150×150':'Мауэрлат 150×150','Elevations':'Фасадууд',
 'Long side':'Урт тал','Gable end':'Хоёр налуугийн төгсгөл','Short side':'Богино тал','Eave detail':'Дээврийн ирмэгийн зангилаа','Ridge detail':'Нурууны зангилаа','Ridge / hip detail':'Нуруу / өнцгийн зангилаа',
 'Parapet detail':'Парапетын зангилаа','Roof drain detail':'Ус зайлуулагчийн зангилаа','Roof materials':'Дээврийн материал','Quantities from the plan, before waste':'Зургаас тооцсон тоо, хаягдал ороогүй',
 'Roof area (sloped)':'Дээврийн талбай (налуугаар)','Plan area incl. overhang':'Төлөвлөгөөний талбай (цухуйлттай)','Pitch / overhang':'Налуу / цухуйлт','Ridge length':'Нурууны урт','Hip rafters (4)':'Өнцгийн дам (4)',
 'Wall plates 150×150':'Мауэрлат 150×150','Battens 50×50':'Рейк 50×50','Breathable membrane (+10%)':'Салхины мембран (+10%)','Mineral wool 200':'Чулуун хөвөн 200','Gutters':'Борооны суваг','Downpipes':'Ус зайлуулах хоолой',
 'Fascia board':'Фасадны хавтан','Roof area':'Дээврийн талбай','Bitumen membrane (2 layers +10%)':'Битум мембран (2 давхар +10%)','EPS insulation 200':'EPS дулаалга 200','Screed to falls':'Налуутай цутгалга','Parapet length':'Парапетын урт',
 'Roof drains + downpipes':'Ус зайлуулагч + хоолой','Roof covering (metal sheet)':'Дээврийн бүрээс (төмөр хуудас)','Battens / counter-battens':'Рейк / эсрэг рейк','Breathable membrane':'Салхины мембран','Gutter':'Борооны суваг',
 'Vapour barrier + gypsum board':'Уурын хаалт + гипсэн хавтан','Wall insulation (EPS)':'Хананы дулаалга (EPS)','Masonry wall':'Тоосгон хана','Ridge cap flashing':'Нурууны таг','Ventilated ridge strip':'Агааржуулалттай нурууны тууз',
 'Roof covering':'Дээврийн бүрээс','Battens':'Рейк','Ridge beam 100×250':'Нурууны дам 100×250','Vapour barrier + ceiling':'Уурын хаалт + тааз','Parapet coping':'Парапетын таг','Membrane upstand 300':'Мембраны босоо хэсэг 300',
 'Bitumen membrane, 2 layers':'Битум мембран, 2 давхар','Screed to falls 2%':'Налуутай цутгалга 2%','Vapour barrier':'Уурын хаалт','Concrete roof slab':'Бетон дээврийн хавтан','Wall insulation':'Хананы дулаалга','Masonry parapet':'Тоосгон парапет',
 'Drain outlet with leaf guard':'Шүүртэй ус зайлуулагч','Membrane dressed into outlet':'Ус зайлуулагч руу оруулсан мембран','Insulation':'Дулаалга','Roof slab':'Дээврийн хавтан','downpipe Ø110':'ус зайлуулах хоолой Ø110',
 'Door and window schedule':'Хаалга, цонхны хүснэгт','No doors or windows in the plan yet.':'Зурагт хаалга, цонх алга байна.','Tag':'Тэмдэг','Type':'Төрөл','Width':'Өргөн','Height':'Өндөр','Sill':'Тавцан','Count':'Тоо','Floors':'Давхар',
 'Door':'Хаалга','Window':'Цонх','Elevations · viewed from inside':'Фасад · дотроос харсан','SHEET':'ХУУДАС','DRAWN WITH':'ЗУРСАН',
 'Indicative details from the plan — check with a licensed engineer before permits or construction. mm unless noted, levels in m.':'Зургаас гаргасан жишиг зангилаа — зөвшөөрөл, барилгын өмнө мэргэжлийн инженерээр хянуулна. Хэмжээ мм, түвшин м.',
};
const RX = [
 [/^Scale 1:(\d+)$/, 'Масштаб 1:$1'], [/^Roof plan · (gable|hip|flat)$/, (m, a) => 'Дээврийн төлөвлөгөө · ' + t(a)], [/^Roof framing plan · (\w+)$/, (m, a) => 'Дээврийн хийцийн төлөвлөгөө · ' + t(a)],
 [/^Roof joist plan · (\w+)$/, (m, a) => 'Дээврийн дамын төлөвлөгөө · ' + t(a)], [/^Roof section · (\d+)° (\w+)$/, (m, a, b) => `Дээврийн зүсэлт · ${a}° ${t(b)}`],
 [/^Rafters (.*)$/, 'Дам нуруу $1'], [/^Joists (.*)$/, 'Дам нуруу $1'], [/^Mineral wool between rafters (.*)$/, 'Дам хооронд чулуун хөвөн $1'], [/^Roof sheets (\d+) wide$/, 'Дээврийн хуудас, өргөн $1'],
 [/^(.*) eave$/, '$1 ирмэг'], [/^(.*) ridge$/, '$1 нуруу'], [/^(.*) parapet$/, '$1 парапет'], [/^Door (.*)$/, 'Хаалга $1'], [/^Window (.*)$/, 'Цонх $1'],
 [/^\+ (\d+) more types not shown$/, '+ $1 төрөл харуулаагүй'], [/^(\d+) more types are listed in the schedule only\.$/, '$1 төрөл зөвхөн хүснэгтэд'],
 [/^Total (\d+) mm\. Exterior wall drawn in the plan: (\d+) mm\.$/, 'Нийт $1 мм. Зурагт буй гадна хана: $2 мм.'], [/^Overhang (\d+) mm on all sides\. Dashed lines: walls of (.*)\.$/, 'Бүх талдаа $1 мм цухуйлттай. Тасархай шугам: $2-ын хана.'],
 [/^A3 · scales as noted · (.*)$/, 'A3 · масштаб тус бүр · $1'], [/^part (\d+)$/, 'хэсэг $1'],
];
function tr(s) { if (getLang() !== 'mn') return s; if (MN[s]) return MN[s]; for (const [r, v] of RX) if (r.test(s)) return s.replace(r, v); return s; }

export function buildSheet(P: Project, key: SheetKey): string {
  const state = P;
  const baseOf = (i) => baseOfP(P, i);
  const fBounds = wallBounds;
  const opTypes = () => opTypesP(P);
/* ---------- technical drawings ---------- */
let sheetIdx=1;const SHEETS=sheetList(P),sheetListP=sheetList;
const inPolyD=inPoly,roofRectsD=()=>roofRects(P),polyAreaD=polyArea,centroidD=centroid,toWorldID=toWorldI,stairShapeD=stairShape,stairInfoD=stairInfo,opTagsD=()=>opTags(P),REG=k=>regionOf(k),WS=k=>k?wallSysOf(k):null;
const MATS=[['plaster','Plaster'],['brick','Brick'],['block','Block'],['conc','Concrete'],['ins','Insulation'],['wood','Timber']];
const MATC={conc:'#e9e9e6',earth:'#f3ede2',grav:'#f3f3f0',ins:'#fbeedb',brick:'#f6e3df',block:'#eeeeee',wood:'#f4e8da',plaster:'#f7f7f5'};
const f2=n=>Math.round(n*100)/100,mmS=m=>String(Math.round(m*1000)),uPer=sc=>1000/(sc*.3);
function pickScale(list,wM,hM,wU,hU){for(const sc of list)if(wM*uPer(sc)<=wU&&hM*uPer(sc)<=hU)return sc;return list[list.length-1]}
function svgDefs(){return `<defs>
<pattern id="h_conc" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="12" stroke="#666" stroke-width=".7"/><circle cx="6" cy="6" r=".9" fill="#666"/></pattern>
<pattern id="h_earth" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 16 16 0M2 13h5M9 5h5" stroke="#8a7a62" stroke-width=".7" fill="none"/></pattern>
<pattern id="h_grav" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.6" fill="none" stroke="#666" stroke-width=".7"/><circle cx="8" cy="7.5" r="1.2" fill="none" stroke="#666" stroke-width=".7"/></pattern>
<pattern id="h_ins" width="14" height="10" patternUnits="userSpaceOnUse"><path d="M0 5Q3.5 0 7 5T14 5" fill="none" stroke="#c07a2c" stroke-width=".9"/></pattern>
<pattern id="h_brick" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#a0413a" stroke-width=".9"/></pattern>
<pattern id="h_block" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" stroke="#777" stroke-width=".8"/><line x1="5" y1="0" x2="5" y2="10" stroke="#999" stroke-width=".4"/></pattern>
<pattern id="h_wood" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 10 10 0M0 0 10 10" stroke="#9b6f4a" stroke-width=".6" fill="none"/></pattern>
<pattern id="h_plaster" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".6" fill="#888"/><circle cx="5" cy="4.5" r=".5" fill="#888"/></pattern>
<marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#111"/></marker></defs>`}
function box(x,y,w,h,mat,sw=1.2){if(w<0){x+=w;w=-w}if(h<0){y+=h;h=-h}const a=`x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}"`;return `<rect ${a} fill="${MATC[mat]||'#fff'}"/>${MATC[mat]?`<rect ${a} fill="url(#h_${mat})"/>`:''}<rect ${a} fill="none" stroke="#111" stroke-width="${sw}"/>`}
function poly(pts,mat,sw=1.2){const p=pts.map(q=>f2(q[0])+','+f2(q[1])).join(' ');return `<polygon points="${p}" fill="${MATC[mat]||mat||'#fff'}"/>${MATC[mat]?`<polygon points="${p}" fill="url(#h_${mat})"/>`:''}<polygon points="${p}" fill="none" stroke="#111" stroke-width="${sw}"/>`}
const ln=(x1,y1,x2,y2,w=1,ex='',col='#111')=>`<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" stroke="${col}" stroke-width="${w}" ${ex}/>`;
const tx=(x,y,t,sz=12,anc='start',ex='')=>`<text x="${f2(x)}" y="${f2(y)}" font-size="${sz}" text-anchor="${anc}" ${ex}>${esc(tr(String(t)))}</text>`;
const arrow=(x1,y1,x2,y2)=>`<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" stroke="#111" stroke-width="1.2" marker-end="url(#arr)"/>`;
function dimH(x1,x2,y,t){return ln(x1,y-7,x1,y+7,.8)+ln(x2,y-7,x2,y+7,.8)+ln(x1,y,x2,y,.8)+ln(x1-4,y+4,x1+4,y-4,1.4)+ln(x2-4,y+4,x2+4,y-4,1.4)+tx((x1+x2)/2,y-5,t,11,'middle')}
function dimV(y1,y2,x,t){const m=(y1+y2)/2;return ln(x-7,y1,x+7,y1,.8)+ln(x-7,y2,x+7,y2,.8)+ln(x,y1,x,y2,.8)+ln(x-4,y1+4,x+4,y1-4,1.4)+ln(x-4,y2+4,x+4,y2-4,1.4)+`<text x="${f2(x-5)}" y="${f2(m)}" font-size="11" text-anchor="middle" transform="rotate(-90 ${f2(x-5)} ${f2(m)})">${esc(t)}</text>`}
function lvl(x,y,t){return `<path d="M${f2(x-6)} ${f2(y-9)}h12l-6 9z" fill="#111"/>`+ln(x-12,y,x+62,y,.8)+tx(x+9,y-4,t,11)}
function labels(items,xL){items.sort((a,b)=>a.p[1]-b.p[1]);let last=-1e9,out='';for(const it of items){const ty=Math.max(it.p[1],last+21);last=ty;out+=`<circle cx="${f2(it.p[0])}" cy="${f2(it.p[1])}" r="2.2" fill="#111"/><polyline points="${f2(it.p[0])},${f2(it.p[1])} ${f2(xL-10)},${f2(ty)} ${f2(xL-3)},${f2(ty)}" fill="none" stroke="#111" stroke-width=".7"/>`+tx(xL,ty+4,it.t,11)}return out}
function ptitle(x,y,t,sc){return tx(x,y,t,17,'start','font-weight="700"')+ln(x,y+7,x+Math.max(170,t.length*9.2),y+7,1.5)+(sc?tx(x,y+24,sc,11,'start','fill="#555"'):'')}
function frame(no,title,body){const d=new Date(),ds=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 990" width="1400" height="990" font-family="Inter,Arial,Helvetica,sans-serif" fill="#111">${svgDefs()}<rect width="1400" height="990" fill="#fff"/><rect x="20" y="20" width="1360" height="950" fill="none" stroke="#111" stroke-width="2"/>${body}<g transform="translate(940,860)"><rect width="440" height="110" fill="#fff" stroke="#111" stroke-width="1.5"/>${ln(0,40,440,40)}${ln(0,75,440,75)}${ln(300,40,300,110)}${tx(12,27,state.name,18,'start','font-weight="700"')}${tx(12,63,title,15,'start','font-weight="600"')}${tx(312,54,'SHEET',10,'start','fill="#666"')}${tx(312,69,no,15,'start','font-weight="700"')}${tx(428,69,sheetIdx+' / '+SHEETS.length,10,'end','fill="#666"')}${state.meta&&state.meta.partner?tx(228,98,state.meta.partner,10,'end','fill="#666"'):''}${tx(12,98,'A3 · scales as noted · '+ds,11)}${tx(312,89,'DRAWN WITH',10,'start','fill="#666"')}${tx(312,103,'GerPrint',12,'start','font-weight="600"')}</g>${tx(40,955,'Indicative details from the plan — check with a licensed engineer before permits or construction. mm unless noted, levels in m.',11,'start','fill="#555"')}</svg>`}

function shFound(){const T=state.tech,g=state.floors[0],b=fBounds(g);let s='';
 if(b){const sc=pickScale([50,100,200,500],b.w+2,b.h+2,680,600),u=uPer(sc),ox=60+(720-b.w*u)/2-b.x0*u,oy=140+(620-b.h*u)/2-b.y0*u,X=x=>ox+x*u,Y=y=>oy+y*u;
  const ws=g.walls.map(w=>{const ext=w.thickness>=.2;return{w,fw:(ext?T.footW:T.footW*.7)*u,tw:(ext?Math.max(T.fwall,w.thickness):Math.max(.25,w.thickness))*u}});
  const L=(w,wd,col)=>`<line x1="${f2(X(w.x1))}" y1="${f2(Y(w.y1))}" x2="${f2(X(w.x2))}" y2="${f2(Y(w.y2))}" stroke="${col}" stroke-width="${f2(wd)}" stroke-linecap="square"/>`;
  s+=ws.map(o=>L(o.w,o.fw+2,'#111')).join('')+ws.map(o=>L(o.w,o.fw,'#fff')).join('')+ws.map(o=>L(o.w,o.tw+2,'#111')).join('')+ws.map(o=>L(o.w,o.tw,'#c9c9c4')).join('');
  s+=dimH(X(b.x0),X(b.x1),Y(b.y1)+44,mmS(b.w))+dimV(Y(b.y0),Y(b.y1),X(b.x1)+44,mmS(b.h));
  const cy=Y((b.y0+b.y1)/2);s+=ln(X(b.x0)-40,cy,X(b.x0)+70,cy,1.6,'stroke-dasharray="10 4 2 4"')+`<circle cx="${f2(X(b.x0)-52)}" cy="${f2(cy)}" r="11" fill="#fff" stroke="#111"/>`+tx(X(b.x0)-52,cy+4,'1',12,'middle','font-weight="700"');
  s+=`<rect x="60" y="800" width="26" height="12" fill="#c9c9c4" stroke="#111"/>`+tx(94,811,'Foundation wall',11)+`<rect x="220" y="800" width="26" height="12" fill="#fff" stroke="#111"/>`+tx(254,811,'Strip footing (below)',11)+tx(420,811,'1 — section shown on the right',11,'start','fill="#555"');
  s+=ptitle(60,70,'Foundation plan','Scale 1:'+sc)}
 else s+=ptitle(60,70,'Foundation plan','')+tx(60,140,'Draw walls on the ground floor to generate the foundation plan.',13,'start','fill="#555"');
 // section 1-1
 const base=T.basement,D=base?Math.max(T.depth,T.baseH-T.plinth+.25+T.footH):T.depth,ft=T.fwall,fw=T.footW,fh=T.footH,te=Math.max(.2,...g.walls.map(w=>w.thickness));
 const totW=.6+ft+1.0,totH=.9+T.plinth+D+.45,sc=pickScale([10,20,25,50,100],totW,totH,285,640),u=uPer(sc);
 const X0=840,Y0=135+.9*u,xe=X0+.6*u,xi=xe+ft*u,xR=X0+totW*u,yg=Y0+T.plinth*u,yb=yg+D*u,yft=yb-fh*u,cx=xe+ft*u/2,lab=[];
 s+=ptitle(840,70,'Section 1–1 · strip footing','Scale 1:'+sc);
 s+=box(X0,yg,xe-.1*u-X0,yb+.1*u-yg,'earth',.5)+box(X0,yb+.1*u,xR-X0,.3*u,'earth',.5);
 if(base){const yfl=Y0+T.baseH*u;s+=box(xi,yfl+.25*u,xR-xi,yb+.1*u-(yfl+.25*u),'earth',.5)+box(xi,yfl+.15*u,xR-xi,.1*u,'grav')+box(xi,yfl,xR-xi,.15*u,'conc')+box(xi,Y0,xR-xi,.2*u,'conc')+tx((xi+xR)/2,(Y0+yfl)/2+4,'Basement',13,'middle','fill="#555"');lab.push({p:[xi+.5*u,yfl+.07*u],t:'Basement slab 150'},{p:[xi+.6*u,Y0+.1*u],t:'Ground floor slab 200'});s+=lvl(xR+16,yfl,lvS(-T.baseH))}
 else{s+=box(xi,Y0+.3*u,xR-xi,yb+.1*u-(Y0+.3*u),'earth',.5)+box(xi,Y0+.15*u,xR-xi,.15*u,'grav')+box(xi,Y0,xR-xi,.15*u,'conc');lab.push({p:[xi+.6*u,Y0+.07*u],t:'Ground floor slab 150'},{p:[xi+.4*u,Y0+.22*u],t:'Gravel bed 150'},{p:[xi+.5*u,(Y0+yb)/2],t:'Compacted backfill'})}
 s+=box(cx-fw/2*u-.1*u,yb,fw*u+.2*u,.1*u,'grav')+box(cx-fw/2*u,yft,fw*u,fh*u,'conc',1.6)+box(xe,Y0,ft*u,yft-Y0,'conc',1.6)+box(xe-.1*u,Y0-.9*u,.1*u,yft-(Y0-.9*u),'ins')+box(xe,Y0-.9*u,te*u,.9*u,'brick',1.6);
 s+=ln(xe,Y0+.03*u,xe,yft,3.2)+ln(xe,Y0,xe+te*u,Y0,3)+ln(X0,yg,xe-.1*u,yg,2);
 const bx=xe-.1*u,bw=(.1+te)*u;s+=`<path d="M${f2(bx-8)} ${f2(Y0-.9*u)}h${f2(bw/2)}l5 -9l6 18l5 -9h${f2(bw/2)}" fill="none" stroke="#111" stroke-width="1"/>`;
 const yf=yg+T.frost*u;s+=ln(X0,yf,xR,yf,1.2,'stroke-dasharray="8 5"','#1f5fbf')+tx(X0+4,yf-5,'Frost depth — check for site',10,'start','fill="#1f5fbf"');
 lab.push({p:[cx+fw/4*u,yft+fh*u/2],t:'Strip footing C20/25'},{p:[xe+ft*u/2,(Y0+yft)/2],t:'Foundation wall C20/25'},{p:[xe-.05*u,(yg+yft)/2+20],t:'XPS insulation 100'},{p:[xe,(yg+yft)/2-20],t:'Waterproofing (bitumen)'},{p:[cx,yb+.05*u],t:'Gravel bed 100'},{p:[xe+te*u/2,Y0-.45*u],t:'Exterior wall'},{p:[xe+te*u*.8,Y0],t:'Damp-proof course'});
 s+=labels(lab,xR+100);
 s+=lvl(xR+16,Y0,'±0.000')+lvl(xR+16,yg,lvS(-T.plinth))+lvl(xR+16,yb,lvS(-(T.plinth+D)));
 s+=dimH(cx-fw/2*u,cx+fw/2*u,yb+.4*u+22,mmS(fw))+dimV(yft,yb,cx+fw/2*u+16,mmS(fh))+dimV(yg,yb,X0+14,mmS(D))+dimH(xe,xe+ft*u,Y0-.9*u-16,mmS(ft));
 return s}

function shWall(){const T=state.tech;let s='';
 const Ls=T.layers.filter(l=>+l[1]>0),tot=Ls.reduce((a,l)=>a+ +l[1],0)/1000;
 if(Ls.length){const sc=pickScale([5,10,20,25],tot,0,420,1),u=uPer(sc),y0=160,h=380;let x=60+(560-tot*u)/2;s+=ptitle(60,70,'Wall build-up · horizontal section','Scale 1:'+sc);const x0=x;
  s+=tx(x-14,y0+h/2,'INSIDE',12,'end','font-weight="600"');
  Ls.forEach((l,i)=>{const w=l[1]/1000*u;s+=box(x,y0,w,h,l[2]);const cxl=x+w/2,cy=y0+h+20+(i%2)*26;s+=ln(cxl,y0+h,cxl,cy-10,.7)+`<circle cx="${f2(cxl)}" cy="${f2(cy)}" r="10" fill="#fff" stroke="#111"/>`+tx(cxl,cy+4,String(i+1),11,'middle','font-weight="700"');x+=w});
  s+=tx(x+14,y0+h/2,'OUTSIDE',12,'start','font-weight="600"')+dimH(x0,x,y0-18,mmS(tot)+' mm');
  let ly=y0+h+90;Ls.forEach((l,i)=>{s+=`<circle cx="74" cy="${ly-4}" r="10" fill="#fff" stroke="#111"/>`+tx(74,ly,String(i+1),11,'middle','font-weight="700"')+tx(94,ly,`${l[0]} — ${l[1]} mm`,13);ly+=26});
  const pe=Math.max(0,...state.floors[0].walls.map(w=>w.thickness));s+=tx(60,ly+12,`Total ${mmS(tot)} mm. Exterior wall drawn in the plan: ${Math.round(pe*1000)} mm.`,12,'start','fill="#555"')}
 else s+=ptitle(60,70,'Wall build-up','')+tx(60,140,'Add wall layers on the left.',13);
 // building section
 const g0=state.floors[0],b0=fBounds(g0);if(!b0)return s+ptitle(700,70,'Building section','')+tx(700,140,'Draw walls first.',13);
 const sp=Math.min(b0.w,b0.h),ro=state.roof,t=Math.tan(ro.pitch*D2R),o=ro.type==='flat'?0:ro.overhang,FL=state.floors;
 const Hs=FL.map(f=>Math.max(2.2,...f.walls.map(w=>w.height))),Bs=FL.map((_,i)=>baseOf(i)),topY=Bs[Bs.length-1]+Hs[Hs.length-1],rh=ro.type==='flat'?.9:.2+(sp/2)*t;
 const D=T.basement?Math.max(T.depth,T.baseH-T.plinth+.25+T.footH):T.depth,fd=T.plinth+D,totH=fd+.3+topY+rh+.2,totW=sp+2*o+.8;
 const sc=pickScale([50,100,200,500],totW,totH,500,650),u=uPer(sc),X=m=>700+(520-sp*u)/2+m*u,Yv=m=>150+(topY+rh+.2)*u-m*u;
 s+=ptitle(700,70,'Building section · across the short side','Scale 1:'+sc);
 const ft=T.fwall,fw=T.footW;
 s+=box(X(-o-.4),Yv(-T.plinth),(sp+2*o+.8)*u,(D+.3)*u,'earth',.5);
 if(T.basement){s+=`<rect x="${f2(X(ft))}" y="${f2(Yv(0))}" width="${f2((sp-2*ft)*u)}" height="${f2(T.baseH*u)}" fill="#fff"/>`+box(X(ft),Yv(-T.baseH),(sp-2*ft)*u,.15*u,'conc')+tx(X(sp/2),Yv(-T.baseH/2)+4,'Basement',12,'middle','fill="#555"')}
 else s+=`<rect x="${f2(X(ft))}" y="${f2(Yv(0))}" width="${f2((sp-2*ft)*u)}" height="${f2(T.plinth*u)}" fill="#fff"/>`;
 for(const x0 of[0,sp-ft]){s+=box(X(x0),Yv(0),ft*u,(fd-T.footH)*u,'conc')+box(X(x0+ft/2-fw/2),Yv(-fd+T.footH),fw*u,T.footH*u,'conc')}
 s+=box(X(ft),Yv(0),(sp-2*ft)*u,.15*u,'conc')+ln(X(-o-.4),Yv(-T.plinth),X(sp+o+.4),Yv(-T.plinth),1.8);
 FL.forEach((f,i)=>{const H=Hs[i],bs=Bs[i],te=Math.max(.2,...f.walls.map(w=>w.thickness));s+=box(X(0),Yv(bs+H),te*u,H*u,'brick')+box(X(sp-te),Yv(bs+H),te*u,H*u,'brick');
  if(i<FL.length-1){const nb=Bs[i+1];s+=box(X(0),Yv(nb),sp*u,Math.max(.12,nb-(bs+H))*u,'conc')}
  s+=tx(X(sp*.68),Yv(bs+H/2)+4,f.name,13,'middle','fill="#555"');
  if(i<FL.length-1){const Fh=Bs[i+1]-bs,n=stairInfo(Fh).n,run=Math.min(.28,(sp*.5)/n),x0s=te+.3;let d=`M${f2(X(x0s))} ${f2(Yv(bs))}`;for(let k=0;k<n;k++)d+=` V${f2(Yv(bs+Fh*(k+1)/n))} H${f2(X(x0s+run*(k+1)))}`;s+=`<path d="${d}" fill="none" stroke="#111" stroke-width="1.2"/>`+ln(X(x0s),Yv(bs),X(x0s+run*n),Yv(bs+Fh),.7)+tx(X(x0s+run*n*.55)+8,Yv(bs+Fh*.45),'stairs',10,'start','fill="#555"')}});
 if(ro.type==='flat'){s+=box(X(0),Yv(topY+.25),sp*u,.25*u,'conc')+box(X(.25),Yv(topY+.45),(sp-.5)*u,.2*u,'ins')+box(X(0),Yv(topY+.85),.25*u,.6*u,'brick')+box(X(sp-.25),Yv(topY+.85),.25*u,.6*u,'brick')}
 else{const yE=topY+.2,k=.3/Math.cos(ro.pitch*D2R);s+=box(X(0),Yv(yE),sp*u,.2*u,'conc');const pts=[[-o,yE-o*t],[sp/2,yE+sp/2*t],[sp+o,yE-o*t],[sp+o,yE-o*t-k],[sp/2,yE+sp/2*t-k],[-o,yE-o*t-k]];if(ro.type==='hip')s+=tx(X(sp/2),Yv(yE+sp/4*t)+4,'hip roof',11,'middle','fill="#555"');s+=poly(pts.map(([a,b])=>[X(a),Yv(b)]),'wood')}
 const lx=X(sp+o+.4)+14;s+=lvl(lx,Yv(0),'±0.000');FL.forEach((f,i)=>{if(i)s+=lvl(lx,Yv(Bs[i]),lvS(Bs[i]))});s+=lvl(lx,Yv(topY),lvS(topY));if(ro.type!=='flat')s+=lvl(lx,Yv(topY+.2+sp/2*t),lvS(topY+.2+sp/2*t)+' ridge');s+=lvl(lx,Yv(-T.plinth),lvS(-T.plinth))+lvl(lx,Yv(-fd),lvS(-fd));
 const dx=X(-o-.4)-14;FL.forEach((f,i)=>{const a=Bs[i],b=i<FL.length-1?Bs[i+1]:topY;s+=dimV(Yv(b),Yv(a),dx,mmS(b-a))});
 s+=dimH(X(0),X(sp),Yv(-fd)+30,mmS(sp));return s}

function shRoof(){const top=state.floors[state.floors.length-1],b=fBounds(top),ro=state.roof,T=state.tech;let s='';
 if(!b)return ptitle(60,70,'Roof plan','')+tx(60,140,'Draw walls first.',13);
 const o=ro.type==='flat'?0:ro.overhang,rx0=b.x0-o,ry0=b.y0-o,rw=b.w+2*o,rh=b.h+2*o,t=Math.tan(ro.pitch*D2R);
 const sc=pickScale([50,100,200,500],rw+1.5,rh+1.5,680,600),u=uPer(sc),ox=60+(720-rw*u)/2-rx0*u,oy=140+(620-rh*u)/2-ry0*u,X=x=>ox+x*u,Y=y=>oy+y*u,cx=rx0+rw/2,cy=ry0+rh/2;
 s+=ptitle(60,70,'Roof plan · '+ro.type,'Scale 1:'+sc);
 s+=top.walls.map(w=>ln(X(w.x1),Y(w.y1),X(w.x2),Y(w.y2),1,'stroke-dasharray="6 4"','#777')).join('');
 s+=`<rect x="${f2(X(rx0))}" y="${f2(Y(ry0))}" width="${f2(rw*u)}" height="${f2(rh*u)}" fill="${ro.color}" fill-opacity=".12" stroke="#111" stroke-width="2"/>`;
 const ax=rw>=rh,pt=ro.pitch+'°';
 if(ro.type==='gable'){if(ax){s+=ln(X(rx0),Y(cy),X(rx0+rw),Y(cy),2.4)+arrow(X(cx),Y(cy-rh*.1),X(cx),Y(cy-rh*.36))+arrow(X(cx),Y(cy+rh*.1),X(cx),Y(cy+rh*.36))+tx(X(cx)+8,Y(cy-rh*.24),pt,12)+tx(X(cx)+8,Y(cy+rh*.26),pt,12)+tx(X(rx0)+6,Y(cy)-6,'ridge',10,'start','fill="#555"')}
  else{s+=ln(X(cx),Y(ry0),X(cx),Y(ry0+rh),2.4)+arrow(X(cx-rw*.1),Y(cy),X(cx-rw*.36),Y(cy))+arrow(X(cx+rw*.1),Y(cy),X(cx+rw*.36),Y(cy))+tx(X(cx-rw*.24),Y(cy)-8,pt,12,'middle')+tx(X(cx+rw*.24),Y(cy)-8,pt,12,'middle')}}
 else if(ro.type==='hip'){const hf=Math.min(rw,rh)/2;let r1,r2;if(ax){r1=[rx0+hf,cy];r2=[rx0+rw-hf,cy]}else{r1=[cx,ry0+hf];r2=[cx,ry0+rh-hf]}
  s+=ln(X(r1[0]),Y(r1[1]),X(r2[0]),Y(r2[1]),2.4);const near=(c)=>Math.hypot(c[0]-r1[0],c[1]-r1[1])<Math.hypot(c[0]-r2[0],c[1]-r2[1])?r1:r2;for(const c of[[rx0,ry0],[rx0+rw,ry0],[rx0+rw,ry0+rh],[rx0,ry0+rh]]){const r=near(c);s+=ln(X(r[0]),Y(r[1]),X(c[0]),Y(c[1]),1.6)}
  const d=Math.min(rw,rh)*.22;s+=arrow(X(cx),Y(cy-d*.3),X(cx),Y(cy-d*1.4))+arrow(X(cx),Y(cy+d*.3),X(cx),Y(cy+d*1.4))+arrow(X(rx0+hf*.6),Y(cy),X(rx0+hf*.15),Y(cy))+arrow(X(rx0+rw-hf*.6),Y(cy),X(rx0+rw-hf*.15),Y(cy))+tx(X(cx)+8,Y(cy-d),pt,12)}
 else{const p=.25;s+=`<rect x="${f2(X(rx0+p))}" y="${f2(Y(ry0+p))}" width="${f2((rw-2*p)*u)}" height="${f2((rh-2*p)*u)}" fill="none" stroke="#111"/>`;const dx=rx0+rw-.8,dy=ry0+rh-.8;s+=`<circle cx="${f2(X(dx))}" cy="${f2(Y(dy))}" r="8" fill="#fff" stroke="#111"/>`+tx(X(dx)-12,Y(dy)+4,'drain',10,'end')+arrow(X(cx),Y(cy),X(dx-.6),Y(dy-.4))+arrow(X(rx0+1),Y(ry0+1),X(dx-.8),Y(dy-.6))+tx(X(cx)+6,Y(cy)-8,'slope 2%',12)+tx(X(rx0+p)+6,Y(ry0+p)+16,'parapet 250',10,'start','fill="#555"')}
 if(ro.type!=='flat'){const g=.12,tp=[[rx0,ry0-g],[rx0+rw,ry0-g]],bt=[[rx0,ry0+rh+g],[rx0+rw,ry0+rh+g]],lf=[[rx0-g,ry0],[rx0-g,ry0+rh]],rt=[[rx0+rw+g,ry0],[rx0+rw+g,ry0+rh]],E=ro.type==='hip'?[tp,bt,lf,rt]:ax?[tp,bt]:[lf,rt];for(const[a,b2]of E)s+=ln(X(a[0]),Y(a[1]),X(b2[0]),Y(b2[1]),2.4,'','#1f5fbf');
  const dps=ro.type==='hip'?[[rx0-g,ry0-g],[rx0+rw+g,ry0-g],[rx0+rw+g,ry0+rh+g],[rx0-g,ry0+rh+g]]:ax?[[rx0+.25,ry0-g],[rx0+rw-.25,ry0-g],[rx0+.25,ry0+rh+g],[rx0+rw-.25,ry0+rh+g]]:[[rx0-g,ry0+.25],[rx0-g,ry0+rh-.25],[rx0+rw+g,ry0+.25],[rx0+rw+g,ry0+rh-.25]];for(const[a,b2]of dps)s+=`<circle cx="${f2(X(a))}" cy="${f2(Y(b2))}" r="6" fill="#fff" stroke="#1f5fbf" stroke-width="2"/>`;s+=tx(60,832,'Blue lines: gutters along the eaves · blue circles: downpipes',11,'start','fill="#1f5fbf"')}
 s+=dimH(X(rx0),X(rx0+rw),Y(ry0+rh)+40,mmS(rw))+dimV(Y(ry0),Y(ry0+rh),X(rx0+rw)+40,mmS(rh));
 if(o)s+=tx(60,812,`Overhang ${mmS(o)} mm on all sides. Dashed lines: walls of ${top.name}.`,11,'start','fill="#555"');
 // roof section
 const sp=Math.min(b.w,b.h),te=Math.max(.2,...top.walls.map(w=>w.thickness)),lab=[];
 if(ro.type==='flat'){const sc2=pickScale([20,25,50,100,200],sp*.5+1,2.2,300,520),u2=uPer(sc2),X2=m=>840+m*u2,Y2=m=>300-m*u2,w2=Math.min(sp,1.8);
  s+=ptitle(830,70,'Roof section · edge detail','Scale 1:'+sc2);
  s+=box(X2(0),Y2(0),te*u2,1*u2,'brick')+box(X2(0),Y2(.2),w2*u2,.2*u2,'conc')+box(X2(te),Y2(.42),(w2-te)*u2,.2*u2,'ins')+box(X2(te),Y2(.5),(w2-te)*u2,.08*u2,'conc')+ln(X2(te),Y2(.5),X2(w2),Y2(.5),3)+box(X2(0),Y2(.2+.6+.3),.25*u2,.9*u2,'brick');
  const L=T.flatLayers,zs=[.5,.46,.32,.21,.1,0];L.forEach((t,i)=>lab.push({p:[X2(te+.3+i*.12),Y2(zs[Math.min(i,zs.length-1)]+.01)],t}));s+=labels(lab,1160)+dimH(X2(0),X2(w2),Y2(-1)+24,'part '+mmS(w2))}
 else{const span=sp+2*o,sc2=pickScale([20,25,50,100,200],span+.4,(sp/2)*t+1.6,310,520),u2=uPer(sc2),X2=m=>835+(310-span*u2)/2+(m+o)*u2,Hr=.2+(sp/2)*t,Y2=m=>140+(Hr+.5)*u2-m*u2;
  s+=ptitle(830,70,'Roof section · '+ro.pitch+'° '+ro.type,'Scale 1:'+sc2);
  s+=box(X2(0),Y2(0),te*u2,1*u2,'brick')+box(X2(sp-te),Y2(0),te*u2,1*u2,'brick')+box(X2(0),Y2(.2),sp*u2,.2*u2,'conc');
  const yE=.2,c=Math.cos(ro.pitch*D2R),band=(a,b2,mat)=>poly([[-o,yE-o*t-a/c],[sp/2,yE+sp/2*t-a/c],[sp+o,yE-o*t-a/c],[sp+o,yE-o*t-b2/c],[sp/2,yE+sp/2*t-b2/c],[-o,yE-o*t-b2/c]].map(([p,q])=>[X2(p),Y2(q)]),mat,.8);
  s+=band(.08,.28,'ins')+band(.03,.08,'wood')+band(.28,.3,'plaster')+band(0,.03,'#333');
  const L=T.roofLayers,n=L.length;L.forEach((tt,i)=>{const d=(i+.5)/n*.3,xx=sp*.18+i*.04;lab.push({p:[X2(xx),Y2(yE+xx*t-d/c)],t:tt})});s+=labels(lab,1165);
  s+=ln(X2(-o),Y2(yE-o*t),X2(-o+1),Y2(yE-o*t),.8,'stroke-dasharray="4 3"')+tx(X2(-o+.65),Y2(yE-o*t)-4,ro.pitch+'°',12)+dimV(Y2(yE+sp/2*t),Y2(yE),X2(-o)-16,mmS(sp/2*t))+dimH(X2(0),X2(sp),Y2(-1)+24,mmS(sp))}
 return s}

function shOpen(){const types=opTypes();let s=ptitle(60,70,'Door and window schedule','');
 if(!types.length)return s+tx(60,140,'No doors or windows in the plan yet.',13,'start','fill="#555"');
 const cols=[[60,'Tag'],[150,'Type'],[260,'Width'],[360,'Height'],[460,'Sill'],[560,'Count'],[650,'Floors']],rows=types.slice(0,10);let y=110;
 s+=`<rect x="50" y="${y}" width="1300" height="26" fill="#f1f1ee"/>`+cols.map(([x,t])=>tx(x,y+18,t,12,'start','font-weight="700"')).join('');y+=26;
 const tag=(x,y2,t,type)=>(type==='door'?`<circle cx="${f2(x)}" cy="${f2(y2)}" r="11" fill="#fff" stroke="#a0522d" stroke-width="1.4"/>`:`<rect x="${f2(x-13)}" y="${f2(y2-9)}" width="26" height="18" rx="3" fill="#fff" stroke="#3a7fb5" stroke-width="1.4"/>`)+tx(x,y2+4,t,10.5,'middle','font-weight="700"');
 for(const t of rows){const fl=[...new Set(t.list.map(l=>l.floor.name))].join(', ');s+=tag(74,y+13,t.tag,t.type)+tx(150,y+18,t.type==='door'?'Door':'Window',12)+tx(260,y+18,mmS(t.w),12)+tx(360,y+18,mmS(t.h),12)+tx(460,y+18,t.type==='door'?'—':mmS(t.sill),12)+tx(560,y+18,String(t.list.length),12)+tx(650,y+18,fl,12)+ln(50,y+26,1350,y+26,.5,'','#bbb');y+=26}
 if(types.length>10)s+=tx(60,y+18,`+ ${types.length-10} more types not shown`,11,'start','fill="#555"'),y+=26;
 const y0=y+46,cw=256,per=5,av=840-y0,need=Math.ceil(types.length/per),ch=Math.max(220,Math.min(330,av/need)),fit=Math.max(1,Math.floor(av/ch))*per,shown=types.slice(0,fit);
 const mw=Math.max(...shown.map(t=>t.w)),mh=Math.max(...shown.map(t=>t.sill+t.h)),sc=pickScale([20,25,50,100],mw,mh,170,ch-120),u=uPer(sc);
 s+=ptitle(60,y0-8,'Elevations · viewed from inside','Scale 1:'+sc);
 shown.forEach((t,k)=>{const cx0=60+(k%per)*cw,cy0=y0+30+Math.floor(k/per)*ch,fy=cy0+ch-70,w=t.w*u,h=t.h*u,x=cx0+(cw-40-w)/2,top=fy-t.sill*u-h;
  s+=tag(cx0+14,cy0+4,t.tag,t.type)+tx(cx0+32,cy0+8,`${t.type==='door'?'Door':'Window'} ${mmS(t.w)} × ${mmS(t.h)}`,12,'start','font-weight="600"');
  s+=ln(x-24,fy,x+w+24,fy,1.4);
  if(t.type==='door'){const i=.05*u;s+=`<rect x="${f2(x)}" y="${f2(top)}" width="${f2(w)}" height="${f2(h)}" fill="#f4e8da" stroke="#111" stroke-width="2"/><rect x="${f2(x+i)}" y="${f2(top+i)}" width="${f2(w-2*i)}" height="${f2(h-i)}" fill="none" stroke="#111"/>`+`<circle cx="${f2(x+w-i-.08*u)}" cy="${f2(fy-1*u)}" r="3" fill="#111"/>`+ln(x+w-i,top+i,x+i,top+h/2,.7,'stroke-dasharray="5 4"')+ln(x+w-i,fy,x+i,top+h/2,.7,'stroke-dasharray="5 4"')}
  else{const i=.06*u,two=t.w>1.0;s+=`<rect x="${f2(x)}" y="${f2(top)}" width="${f2(w)}" height="${f2(h)}" fill="#fff" stroke="#111" stroke-width="2"/><rect x="${f2(x+i)}" y="${f2(top+i)}" width="${f2(w-2*i)}" height="${f2(h-2*i)}" fill="#e3f1f8" stroke="#111"/>`;const sw=two?(w-2*i)/2:w-2*i;if(two)s+=ln(x+i+sw,top+i,x+i+sw,top+h-i,2);s+=ln(x+i+sw,top+i,x+i,top+h/2,.7,'stroke-dasharray="5 4"')+ln(x+i+sw,top+h-i,x+i,top+h/2,.7,'stroke-dasharray="5 4"');if(t.sill>0)s+=dimV(fy-t.sill*u,fy,x-14,mmS(t.sill))}
  s+=dimH(x,x+w,fy+22,mmS(t.w))+dimV(top,top+h,x+w+16,mmS(t.h))+tx(cx0+(cw-40)/2,fy+50,`× ${t.list.length}`,12,'middle','fill="#555"')});
 if(types.length>shown.length)s+=tx(60,840,`${types.length-shown.length} more types are listed in the schedule only.`,11,'start','fill="#555"');
 return s}

function buildSheetInner(k){const ent=SHEETS.find(x=>x[0]===k)||SHEETS[0];k=ent[0];const[, n,no]=ent;sheetIdx=SHEETS.indexOf(ent)+1;const body=k==='cover'?shCover():/^plan\d+$/.test(k)?shPlan(+k.slice(4)):k==='elev1'?elevSheet(['S','N']):k==='elev2'?elevSheet(['W','E']):k==='sect'?shSection():k==='found'?shFound():k==='wall'?shWall():k==='roof'?shRoof():k==='roofd'?shRoofD():/^(elec|heat|vent)\d+$/.test(k)?shMep(k.slice(0,4),+k.slice(4)):shOpen();return frame(no,n,body)}

/* ---------- roof quantities + framing/details sheet ---------- */
function roofQ(){const top=state.floors[state.floors.length-1],b=fBounds(top),ro=state.roof,T=state.tech;if(!b)return null;
 const flat=ro.type==='flat',o=flat?0:ro.overhang,c=Math.cos(ro.pitch*D2R),t=Math.tan(ro.pitch*D2R),Lw=Math.max(b.w,b.h),Sw=Math.min(b.w,b.h),L=Lw+2*o,Sp=Sw+2*o,sp=T.rafSp||.6;
 const plan=L*Sp,area=flat?Lw*Sw:plan/c,raf=flat?Sw:(Sp/2)/c,nPer=Math.ceil(L/sp)+1;
 return{flat,b,top,o,c,t,Lw,Sw,L,Sp,sp,plan,area,raf,nRaf:flat?Math.ceil(Lw/sp)+1:2*nPer,ridge:ro.type==='gable'?L:ro.type==='hip'?Math.max(0,L-Sp):0,
  hip:ro.type==='hip'?4*Math.sqrt(2*((Sp/2)**2)+((Sp/2)*t)**2):0,gut:flat?0:ro.type==='hip'?2*(L+Sp):2*L,dp:flat?Math.max(1,Math.ceil(Lw*Sw/80)):4,
  sheets:flat?0:Math.ceil(area/((T.sheetW||1.1)*Math.max(raf,.5))*1.05),batt:flat?0:area/.35,plate:ro.type==='hip'||flat?2*(Lw+Sw):2*Lw,ridgeH:flat?0:(Sw/2)*t}}
const tag=(x,y,n)=>`<circle cx="${f2(x)}" cy="${f2(y)}" r="9" fill="#fff" stroke="#111"/>`+tx(x,y+3.5,String(n),10,'middle','font-weight="700"');
function tagL(px,py,x,y,n){return ln(px,py,x,y,.6)+`<circle cx="${f2(px)}" cy="${f2(py)}" r="1.8" fill="#111"/>`+tag(x,y,n)}
function legend(x,y,items,colW=200){let s='';items.forEach((t,i)=>{const cx=x+(i%2)*colW,cy=y+Math.floor(i/2)*19;s+=tag(cx+9,cy-4,i+1)+tx(cx+24,cy,t,10.5)});return s}

function shRoofD(){const q=roofQ(),ro=state.roof,T=state.tech;if(!q)return ptitle(60,70,'Roof framing','')+tx(60,140,'Draw walls first.',13);
 let s='';const{b,o,L,Sp,Lw,Sw,t,sp}=q,ax=b.w>=b.h,rx0=b.x0-o,ry0=b.y0-o,raf=T.rafter||'50×200';
 // A. framing plan
 {const sc=pickScale([50,100,200,500],(ax?L:Sp)+1.2,(ax?Sp:L)+1.2,400,330),u=uPer(sc),W=(ax?L:Sp)*u,H=(ax?Sp:L)*u,ox=60+(420-W)/2-rx0*u,oy=118+(345-H)/2-ry0*u,X=x=>ox+x*u,Y=y=>oy+y*u;
  const P=(a,c)=>ax?[rx0+a,ry0+c]:[rx0+c,ry0+a],Ln=(a1,c1,a2,c2,w,ex='',col)=>{const p=P(a1,c1),r=P(a2,c2);return ln(X(p[0]),Y(p[1]),X(r[0]),Y(r[1]),w,ex,col)};
  s+=ptitle(60,70,(q.flat?'Roof joist plan':'Roof framing plan')+' · '+ro.type,'Scale 1:'+sc);
  s+=`<rect x="${f2(X(rx0))}" y="${f2(Y(ry0))}" width="${f2(W)}" height="${f2(H)}" fill="none" stroke="#111" stroke-width="1.4"/>`;
  for(const w of q.top.walls)if(w.thickness>=.2)s+=ln(X(w.x1),Y(w.y1),X(w.x2),Y(w.y2),Math.max(2,.15*u),'stroke-linecap="square"','#c9b79c');
  const half=Sp/2;let first=null,second=null;
  for(let a=0;a<=L+1e-6;a+=sp){const aa=Math.min(a,L);if(first==null)first=aa;else if(second==null)second=aa;
   if(q.flat){s+=Ln(aa,o,aa,Sp-o,1)}else if(ro.type==='gable')s+=Ln(aa,0,aa,Sp,1);else{const jl=Math.min(Math.min(aa,L-aa),half);s+=Ln(aa,0,aa,jl,1)+Ln(aa,Sp,aa,Sp-jl,1)}}
  if(ro.type==='hip'){for(let c=sp;c<Sp-1e-6;c+=sp){const jl=Math.min(c,Sp-c,half);s+=Ln(0,c,jl,c,1)+Ln(L,c,L-jl,c,1)}s+=Ln(0,0,half,half,2.2)+Ln(0,Sp,half,half,2.2)+Ln(L,0,L-half,half,2.2)+Ln(L,Sp,L-half,half,2.2)+Ln(half,half,L-half,half,3)}
  if(ro.type==='gable')s+=Ln(0,half,L,half,3);
  if(second!=null){const p1=P(first,0),p2=P(second,0);s+=ax?dimH(X(p1[0]),X(p2[0]),Y(ry0)-14,String(Math.round(sp*1000))):dimV(Y(p1[1]),Y(p2[1]),X(rx0)-14,String(Math.round(sp*1000)))}
  const lab=[];const pr=P(L*.3,Sp*.25);lab.push({p:[X(pr[0]),Y(pr[1])],t:(q.flat?'Joists ':'Rafters ')+raf+' @ '+Math.round(sp*1000)});
  if(!q.flat){const pg=P(L*.62,half);lab.push({p:[X(pg[0]),Y(pg[1])],t:ro.type==='hip'?'Ridge + hip rafters':'Ridge beam'})}
  const pw=q.top.walls.find(w=>w.thickness>=.2);if(pw)lab.push({p:[X((pw.x1+pw.x2)/2),Y((pw.y1+pw.y2)/2)],t:'Wall plate 150×150'});
  s+=labels(lab,510)+(ax?dimH(X(rx0),X(rx0)+W,Y(ry0)+H+22,mmS(L)):dimV(Y(ry0),Y(ry0)+H,X(rx0)-30,mmS(L)))}
 // B. elevations
 {const FL=state.floors,Hs=FL.map(f=>Math.max(2.2,...f.walls.map(w=>w.height))),Bs=FL.map((_,i)=>baseOf(i)),topY=Bs[Bs.length-1]+Hs[Hs.length-1],yE=q.flat?topY:topY+.2,yR=q.flat?topY+.85:yE+(Sw/2)*t,pl=T.plinth;
  const sc=pickScale([50,100,200,500],Lw+Sw+2*o+2.5,yR+pl+.6,600,290),u=uPer(sc),base=440,Yv=m=>base-(m+pl)*u;
  s+=ptitle(720,70,'Elevations','Scale 1:'+sc);
  const elev=(x0,len,side,title)=>{let e='';const X=m=>x0+m*u;
   e+=ln(X(-o-.4),Yv(-pl),X(len+o+.4),Yv(-pl),2)+`<rect x="${f2(X(0))}" y="${f2(Yv(topY))}" width="${f2(len*u)}" height="${f2((topY+pl)*u)}" fill="#f7f4ee" stroke="#111" stroke-width="1.4"/>`;
   FL.forEach((f,i)=>{if(i)e+=ln(X(0),Yv(Bs[i]),X(len),Yv(Bs[i]),.6,'stroke-dasharray="5 4"')});
   // openings on this outer face
   FL.forEach((f,i)=>{const fb=fBounds(f)||b;for(const op of f.openings){const w=f.walls.find(x=>x.id===op.wallId);if(!w)continue;const v=wv(w),cx=w.x1+v.ux*op.t*v.L,cy=w.y1+v.uy*op.t*v.L;let a=null;
    const horiz=Math.abs(v.uy)<.05,vert=Math.abs(v.ux)<.05;
    if(side==='long'){if(ax&&horiz&&Math.abs(cy-(fb.y1-w.thickness/2))<.15)a=cx-b.x0;if(!ax&&vert&&Math.abs(cx-(fb.x1-w.thickness/2))<.15)a=cy-b.y0}
    else{if(ax&&vert&&Math.abs(cx-(fb.x1-w.thickness/2))<.15)a=cy-b.y0;if(!ax&&horiz&&Math.abs(cy-(fb.y1-w.thickness/2))<.15)a=cx-b.x0}
    if(a==null)continue;const sill=op.type==='door'?0:op.sill;e+=`<rect x="${f2(X(a-op.width/2))}" y="${f2(Yv(Bs[i]+sill+op.height))}" width="${f2(op.width*u)}" height="${f2(op.height*u)}" fill="${op.type==='door'?'#e9d9c6':'#e3f1f8'}" stroke="#111"/>`}});
   if(q.flat)e+=box(X(0),Yv(yR),len*u,(yR-topY)*u,'none',1.4);
   else if(side==='long'){const pts=ro.type==='hip'?[[-o,yE-o*t],[len+o,yE-o*t],[len+o-Sp/2,yR],[-o+Sp/2,yR]]:[[-o,yE-o*t],[len+o,yE-o*t],[len+o,yR],[-o,yR]];e+=`<polygon points="${pts.map(([a,y])=>f2(X(a))+','+f2(Yv(y))).join(' ')}" fill="${ro.color}" fill-opacity=".35" stroke="#111" stroke-width="1.4"/>`}
   else{e+=`<polygon points="${[[-o,yE-o*t],[len/2,yR],[len+o,yE-o*t]].map(([a,y])=>f2(X(a))+','+f2(Yv(y))).join(' ')}" fill="${ro.type==='hip'?ro.color:'#f7f4ee'}" fill-opacity="${ro.type==='hip'?.35:1}" stroke="#111" stroke-width="1.4"/>`}
   e+=tx(X(len/2),base+38,title,12,'middle','font-weight="600"')+dimH(X(0),X(len),base+18,mmS(len));return e};
  const x0=740+o*uPer(sc)+8;s+=elev(x0,Lw,'long','Long side');const x1=x0+(Lw+2*o+1.2)*u;s+=elev(x1,Sw,'end',ro.type==='gable'?'Gable end':'Short side');
  const lx=Math.min(1300,x1+(Sw+o)*u+16);s+=lvl(lx,Yv(0),'±0.000')+lvl(lx,Yv(topY),lvS(topY)+(q.flat?'':' eave'))+lvl(lx,Yv(yR),lvS(yR)+(q.flat?' parapet':' ridge'))}
 // C + D. details
 const c=Math.cos(ro.pitch*D2R);
 if(!q.flat){
  {const sc=20,u=uPer(sc),ov=Math.min(ro.overhang,.6),X=m=>60+60+(ov+.15)*u+m*u,Y=m=>700-m*u,bot=x=>.15-(.15-x)*t,dr=.2/c,mt=x=>bot(x)+dr,x1=-ov,x2=.75;
   s+=ptitle(60,505,'Eave detail','Scale 1:'+sc);
   s+=box(X(.1),Y(0),.25*u,.55*u,'brick')+box(X(0),Y(0),.1*u,.55*u,'ins')+box(X(.15),Y(.15),.15*u,.15*u,'wood');
   s+=poly([[X(x1),Y(bot(x1))],[X(x2),Y(bot(x2))],[X(x2),Y(mt(x2))],[X(x1),Y(mt(x1))]],'ins');s+=ln(X(x1),Y(bot(x1)+dr/2),X(x2),Y(bot(x2)+dr/2),.6,'stroke-dasharray="6 4"');
   s+=ln(X(x1),Y(mt(x1)+.006),X(x2),Y(mt(x2)+.006),2,'','#1f5fbf');for(let k=0;k<6;k++){const xb=x1+.04+k*.33*c;if(xb>x2-.07)break;s+=box(X(xb),Y(mt(xb)+.06),.05*u,.05*u,'wood',.7)}
   s+=ln(X(x1-.01),Y(mt(x1)+.07),X(x2),Y(mt(x2)+.07),3);
   s+=box(X(x1-.025),Y(mt(x1)+.07),.025*u,(mt(x1)+.07-bot(x1)+.03)*u,'wood',.8);
   const gx=X(x1-.11),gy=Y(mt(x1)+.02),r=.07*u;s+=`<path d="M${f2(gx-r)} ${f2(gy)}a${f2(r)} ${f2(r)} 0 0 0 ${f2(2*r)} 0" fill="#e8f1f8" stroke="#1f5fbf" stroke-width="2"/>`;
   s+=ln(X(.32),Y(bot(.32)-.008),X(x2),Y(bot(x2)-.008),1.4,'stroke-dasharray="4 3"','#c07a2c')+ln(X(.32),Y(bot(.32)-.02),X(x2),Y(bot(x2)-.02),2.6,'','#888');
   s+=ln(X(x1),Y(bot(x1))+.5,X(x1),Y(-.55)+28,.5,'stroke-dasharray="3 3"')+dimH(X(x1),X(0),Y(-.55)+14,mmS(ov))+tx(X(.45),Y(bot(.45))+28,ro.pitch+'°',12);
   const pts=[[X(-.15),Y(mt(-.15)+.07)],[X(.02),Y(mt(.02)+.065)],[X(.2),Y(mt(.2)+.006)],[X(.4),Y(bot(.4)+dr/2)],[X(.22),Y(.08)],[X(x1-.012),Y(bot(x1)+.02)],[gx,gy+r*.6],[X(.6),Y(bot(.6)-.015)],[X(.05),Y(-.3)],[X(.22),Y(-.35)]];
   const off=[[-20,-30],[0,-38],[14,-40],[22,-36],[40,10],[-26,20],[-10,30],[30,24],[-36,0],[36,0]];pts.forEach(([px,py],i)=>{s+=tagL(px,py,px+off[i][0],py+off[i][1],i+1)});
   s+=legend(60,830,['Roof covering (metal sheet)','Battens / counter-battens','Breathable membrane','Mineral wool between rafters '+raf,'Wall plate 150×150','Fascia board','Gutter','Vapour barrier + gypsum board','Wall insulation (EPS)','Masonry wall'],205)}
  {const sc=20,u=uPer(sc),X=m=>700+m*u,Y=m=>680-m*u,dr=.2/c,bl=x=>(.05-Math.abs(x))*t;
   s+=ptitle(500,505,(ro.type==='hip'?'Ridge / hip':'Ridge')+' detail','Scale 1:'+sc);
   s+=box(X(-.05),Y(0),.1*u,.25*u,'wood');
   for(const sg of[-1,1]){const xe=sg*.75;s+=poly([[X(xe),Y(bl(xe))],[X(0),Y(bl(0))],[X(0),Y(bl(0)+dr)],[X(xe),Y(bl(xe)+dr)]],'wood');
    s+=ln(X(xe),Y(bl(xe)+dr+.006),X(sg*.04),Y(bl(.04)+dr+.006),2,'','#1f5fbf');for(let k=0;k<3;k++){const xb=sg*(.12+k*.25);s+=box(X(xb-.025),Y(bl(xb)+dr+.06),.05*u,.05*u,'wood',.7)}
    s+=ln(X(xe),Y(bl(xe)+dr+.07),X(sg*.06),Y(bl(.06)+dr+.07),3)+ln(X(sg*.12),Y(bl(.12)-.012),X(xe),Y(bl(xe)-.012),2.6,'','#888')}
   const top=bl(0)+dr+.07;s+=`<polyline points="${f2(X(-.28))},${f2(Y(top-.28*t+.03))} ${f2(X(0))},${f2(Y(top+.06))} ${f2(X(.28))},${f2(Y(top-.28*t+.03))}" fill="none" stroke="#111" stroke-width="3"/>`+box(X(-.04),Y(top+.02),.08*u,.03*u,'none',.8);
   const pts=[[X(.15),Y(top-.15*t+.04)],[X(.02),Y(top)],[X(-.4),Y(bl(-.4)+dr+.07)],[X(.37),Y(bl(.37)+dr+.06)],[X(-.55),Y(bl(-.55)+dr+.006)],[X(.5),Y(bl(.5)+dr/2)],[X(0),Y(-.15)],[X(-.45),Y(bl(-.45)-.012)]],off=[[30,-26],[-30,-34],[-30,-28],[34,-24],[-34,-14],[34,16],[30,20],[-30,24]];
   pts.forEach(([px,py],i)=>{s+=tagL(px,py,px+off[i][0],py+off[i][1],i+1)});
   s+=legend(500,830,['Ridge cap flashing','Ventilated ridge strip','Roof covering','Battens','Breathable membrane','Rafters '+raf,'Ridge beam 100×250','Vapour barrier + ceiling'],205)}}
 else{{const sc=20,u=uPer(sc),X=m=>110+m*u,Y=m=>740-m*u;s+=ptitle(60,505,'Parapet detail','Scale 1:'+sc);
   s+=box(X(.1),Y(.9),.25*u,1.2*u,'brick')+box(X(0),Y(.9),.1*u,1.2*u,'ins')+box(X(-.03),Y(.95),.41*u,.05*u,'none',2)+box(X(.35),Y(0),.9*u,.2*u,'conc')+box(X(.35),Y(.22),.9*u,.2*u,'ins')+box(X(.35),Y(.27),.9*u,.05*u,'conc');
   s+=`<polyline points="${f2(X(1.25))},${f2(Y(.275))} ${f2(X(.36))},${f2(Y(.275))} ${f2(X(.36))},${f2(Y(.6))}" fill="none" stroke="#111" stroke-width="3"/>`+ln(X(.35),Y(.205),X(1.25),Y(.205),1.4,'stroke-dasharray="4 3"','#c07a2c');
   const pts=[[X(.15),Y(.93)],[X(.36),Y(.5)],[X(.8),Y(.25)],[X(.8),Y(.12+.2)],[X(.8),Y(.205)],[X(.8),Y(.1)],[X(.05),Y(.4)],[X(.22),Y(.4)]],off=[[30,-26],[34,-20],[30,-30],[36,-6],[38,14],[30,30],[-34,0],[34,0]];pts.forEach(([px,py],i)=>{s+=tagL(px,py,px+off[i][0],py+off[i][1],i+1)});
   s+=legend(60,830,['Parapet coping','Membrane upstand 300','Bitumen membrane, 2 layers','Screed to falls 2%','Vapour barrier','Concrete roof slab','Wall insulation','Masonry parapet'],205)}
  {const sc=20,u=uPer(sc),X=m=>700+m*u,Y=m=>700-m*u;s+=ptitle(500,505,'Roof drain detail','Scale 1:'+sc);
   s+=box(X(-.7),Y(0),.55*u,.2*u,'conc')+box(X(.15),Y(0),.55*u,.2*u,'conc')+box(X(-.7),Y(.2),.6*u,.2*u,'ins')+box(X(.1),Y(.2),.6*u,.2*u,'ins')+`<path d="M${f2(X(-.15))} ${f2(Y(.27))}L${f2(X(-.06))} ${f2(Y(.05))}V${f2(Y(-.5))}M${f2(X(.15))} ${f2(Y(.27))}L${f2(X(.06))} ${f2(Y(.05))}V${f2(Y(-.5))}" fill="none" stroke="#111" stroke-width="2"/>`+ln(X(-.7),Y(.27),X(-.15),Y(.27),3)+ln(X(.15),Y(.27),X(.7),Y(.27),3)+tx(X(0),Y(-.55)+14,'downpipe Ø110',11,'middle');
   s+=legend(500,830,['Drain outlet with leaf guard','Membrane dressed into outlet','Insulation','Roof slab'],205)}}
 // E. materials table
 {const rows=q.flat?[['Roof area',q.area.toFixed(1)+' m²'],['Joists '+raf+' @ '+Math.round(sp*1000),q.nRaf+' pcs × '+q.Sw.toFixed(2)+' m'],['Bitumen membrane (2 layers +10%)',(q.area*2.2).toFixed(1)+' m²'],['EPS insulation 200',q.area.toFixed(1)+' m²'],['Screed to falls',q.area.toFixed(1)+' m²'],['Parapet length',(2*(q.Lw+q.Sw)).toFixed(1)+' m'],['Roof drains + downpipes',q.dp+' pcs']]
  :[['Roof area (sloped)',q.area.toFixed(1)+' m²'],['Plan area incl. overhang',q.plan.toFixed(1)+' m²'],['Pitch / overhang',ro.pitch+'° / '+mmS(o)+' mm'],['Ridge length',q.ridge.toFixed(2)+' m'],...(q.hip?[['Hip rafters (4)',q.hip.toFixed(2)+' m total']]:[]),['Rafters '+raf+' @ '+Math.round(sp*1000),q.nRaf+' pcs × '+q.raf.toFixed(2)+' m'],['Wall plates 150×150',q.plate.toFixed(1)+' m'],['Roof sheets '+Math.round((T.sheetW||1.1)*1000)+' wide',q.sheets+' pcs × '+q.raf.toFixed(2)+' m'],['Battens 50×50',Math.ceil(q.batt)+' m'],['Breathable membrane (+10%)',(q.area*1.1).toFixed(1)+' m²'],['Mineral wool 200',q.area.toFixed(1)+' m²'],['Gutters',q.gut.toFixed(1)+' m'],['Downpipes',q.dp+' pcs'],['Fascia board',q.gut.toFixed(1)+' m']];
  let y=505;s+=ptitle(920,y,'Roof materials','Quantities from the plan, before waste');y+=40;
  for(const[a,v]of rows){s+=tx(920,y,a,11)+tx(1360,y,v,11,'end','font-weight="600"')+ln(920,y+6,1360,y+6,.4,'','#bbb');y+=21}}
 return s}


/* ================= new sheets: cover, floor plans, elevations, building section ================= */
const MM=v=>String(Math.round(v*1000));
const uniqS=a=>[...new Set(a.map(v=>Math.round(v*1000)/1000))].sort((p,q)=>p-q);
function chainH(xs,y,X){xs=uniqS(xs);if(xs.length<2)return '';let s=ln(X(xs[0])-8,y,X(xs[xs.length-1])+8,y,.7);for(const x of xs)s+=ln(X(x),y-7,X(x),y+7,.7)+ln(X(x)-4,y+4,X(x)+4,y-4,1.3);for(let i=0;i<xs.length-1;i++){const L=xs[i+1]-xs[i];if(L<.04)continue;const wpx=X(xs[i+1])-X(xs[i]);s+=tx((X(xs[i])+X(xs[i+1]))/2,y-5,MM(L),wpx<26?7.5:wpx<40?9:10.5,'middle')}return s}
function chainV(ys,x,Y){ys=uniqS(ys);if(ys.length<2)return '';let s=ln(x,Y(ys[0])-8,x,Y(ys[ys.length-1])+8,.7);for(const y of ys)s+=ln(x-7,Y(y),x+7,Y(y),.7)+ln(x-4,Y(y)+4,x+4,Y(y)-4,1.3);for(let i=0;i<ys.length-1;i++){const L=ys[i+1]-ys[i];if(L<.04)continue;const h=Math.abs(Y(ys[i+1])-Y(ys[i])),m=(Y(ys[i])+Y(ys[i+1]))/2,sz=h<26?7.5:h<40?9:10.5;s+=`<text x="${f2(x-5)}" y="${f2(m)}" font-size="${sz}" text-anchor="middle" transform="rotate(-90 ${f2(x-5)} ${f2(m)})">${MM(L)}</text>`}return s}
const bubble=(x,y,t)=>`<circle cx="${f2(x)}" cy="${f2(y)}" r="11" fill="#fff" stroke="#111" stroke-width="1.1"/>`+tx(x,y+4,t,11,'middle','font-weight="700"');
function northArrow(x,y){return `<g transform="translate(${x},${y})"><circle r="22" fill="#fff" stroke="#111"/><path d="M0 -19 L8 12 L0 6 L-8 12Z" fill="#111"/>${tx(0,-26,L('Х','N'),12,'middle','font-weight="700"')}</g>`}
function axesOf(f){const xs=[],ys=[];for(const w of f.walls){if(w.height<1.5)continue;const v=wv(w);if(v.L<1.2)continue;if(Math.abs(w.x1-w.x2)<1e-3)xs.push(w.x1);else if(Math.abs(w.y1-w.y2)<1e-3)ys.push(w.y1)}return{xs:uniqS(xs),ys:uniqS(ys)}}
const ABC='АБВГДЕЖЗИКЛМНОПР',ABCen='ABCDEFGHJKLMNPQR';
const axL=i=>(getLang()==='mn'?ABC:ABCen)[i]||String(i+1);
function secCut(){const g=state.floors[0],b=fBounds(g);if(!b)return null;const B=allBounds()||b,ax=b.w>=b.h;const st=state.floors.slice(0,-1).flatMap(f=>f.items.filter(isStairI))[0];const at=state.tech.secAt;
 // cut perpendicular to the ridge (across the short side), through the stairs unless the user moved it
 if(ax){const x=at!=null?B.x0+B.w*at:st?st.x:B.x0+B.w/2;return{axis:'x',c:x,B}}const y=at!=null?B.y0+B.h*at:st?st.y:B.y0+B.h/2;return{axis:'y',c:y,B}}
function allBounds(){let a=null;for(const f of state.floors){const b=fBounds(f);if(!b)continue;a=a?{x0:Math.min(a.x0,b.x0),y0:Math.min(a.y0,b.y0),x1:Math.max(a.x1,b.x1),y1:Math.max(a.y1,b.y1)}:{...b}}if(a){a.w=a.x1-a.x0;a.h=a.y1-a.y0}return a}
function cBounds(f){const W=f.walls.filter(w=>w.height>1.5);if(!W.length)return null;const xs=W.flatMap(w=>[w.x1,w.x2]),ys=W.flatMap(w=>[w.y1,w.y2]);const b={x0:Math.min(...xs),y0:Math.min(...ys),x1:Math.max(...xs),y1:Math.max(...ys)};b.w=b.x1-b.x0;b.h=b.y1-b.y0;return b}
function cAll(){let a=null;for(const f of state.floors){const b=cBounds(f);if(!b)continue;a=a?{x0:Math.min(a.x0,b.x0),y0:Math.min(a.y0,b.y0),x1:Math.max(a.x1,b.x1),y1:Math.max(a.y1,b.y1)}:{...b}}if(a){a.w=a.x1-a.x0;a.h=a.y1-a.y0}return a}
const isStairI=it=>it.type==='stairs'||it.type==='stairs_l';
const topH=f=>Math.max(2.2,...f.walls.filter(w=>w.height>1.5).map(w=>w.height),0);

function shCover(){let s='';const P=state,FL=P.floors,tot=FL.reduce((a,f)=>a+f.rooms.reduce((b,r)=>b+Math.abs(polyAreaD(r.points)),0),0),B=allBounds();
 s+=tx(60,92,P.name,34,'start','font-weight="800"')+tx(60,122,L('Үзэл баримтлалын зураг төсөл · ','Concept design drawings · ')+(P.meta&&P.meta.partner?L('Загвар: ','Design: ')+P.meta.partner+' · ':'')+new Date().getFullYear(),14,'start','fill="#555"');
 // key data
 const sp=P.spec||{},rg=REG(sp.region),ws=WS(sp.wallSys);
 const rows=[[L('Давхрын тоо','Storeys'),String(FL.length)],[L('Нийт талбай','Total floor area'),tot.toFixed(1)+' m²'],...(B?[[L('Гадна хэмжээ','Footprint'),MM(B.w)+' × '+MM(B.h)+' mm']]:[]),[L('Барилгын өндөр','Building height'),(baseOf(FL.length-1)+topH(FL[FL.length-1])+(P.roof.type==='flat'?.75:.2+Math.min(B?B.w:6,B?B.h:6)/2*Math.tan(P.roof.pitch*D2R))).toFixed(2)+' m'],[L('Дээвэр','Roof'),t(P.roof.type)+(P.roof.type!=='flat'?' '+P.roof.pitch+'°':'')],...(P.meta&&P.meta.kind==='apartment'?[]:[[L('Байршил','Region'),rg?(getLang()==='mn'?rg.mn:rg.en):'—'],[L('Гадна хана','Exterior walls'),ws?(getLang()==='mn'?ws.mn:ws.en):'—'],[L('Суурийн гүн','Footing depth'),P.tech.depth.toFixed(2)+' m']])];
 let y=170;s+=ptitle(60,y-14,L('Үндсэн үзүүлэлт','Key data'),'');y+=22;for(const[a,v]of rows){s+=tx(60,y,a,12.5)+tx(560,y,v,12.5,'end','font-weight="700"')+ln(60,y+7,560,y+7,.4,'','#bbb');y+=24}
 // floor areas
 y+=20;s+=ptitle(60,y,L('Өрөөний жагсаалт','Room schedule'),'');y+=32;
 s+=`<rect x="56" y="${y-15}" width="508" height="22" fill="#f1f1ee"/>`+tx(64,y,L('Давхар','Floor'),11,'start','font-weight="700"')+tx(210,y,L('Өрөө','Room'),11,'start','font-weight="700"')+tx(556,y,L('Талбай, м²','Area, m²'),11,'end','font-weight="700"');y+=20;
 const maxRows=Math.floor((840-y)/18);let n=0;
 for(const f of FL){let fa=0;for(const r of f.rooms){const A=Math.abs(polyAreaD(r.points));fa+=A;if(n<maxRows-FL.length){s+=tx(64,y,f.name,10.5,'start','fill="#555"')+tx(210,y,r.name,10.5)+tx(556,y,A.toFixed(1),10.5,'end')+ln(56,y+5,564,y+5,.3,'','#ccc');y+=18;n++}}s+=tx(210,y,L('Нийт: ','Total: ')+f.name,10.5,'start','font-weight="700"')+tx(556,y,fa.toFixed(1),10.5,'end','font-weight="700"');y+=22}
 // sheet index
 const list=sheetListP(P);let iy=170;s+=ptitle(640,iy-14,L('Хуудасны жагсаалт','Sheet index'),'');iy+=22;for(const[,nm,no]of list){s+=tx(640,iy,no,12.5,'start','font-weight="700"')+tx(712,iy,nm,12.5)+ln(640,iy+7,1060,iy+7,.4,'','#bbb');iy+=24}
 // site sketch
 if(B){const sc=pickScale([100,200,250,500],B.w+8,B.h+8,260,250),u=uPer(sc),ox=1100+(250-B.w*u)/2-B.x0*u,oy=190+(250-B.h*u)/2-B.y0*u;s+=ptitle(1100,156,L('Байршлын бүдүүвч','Site sketch'),'1:'+sc);
  s+=`<rect x="${f2(ox+(B.x0-4)*u)}" y="${f2(oy+(B.y0-4)*u)}" width="${f2((B.w+8)*u)}" height="${f2((B.h+8)*u)}" fill="#eef3e6" stroke="#9aa98a" stroke-dasharray="6 4"/>`;
  for(const f of FL){const b=fBounds(f);if(b)s+=`<rect x="${f2(ox+b.x0*u)}" y="${f2(oy+b.y0*u)}" width="${f2(b.w*u)}" height="${f2(b.h*u)}" fill="#d6d2c8" fill-opacity=".7" stroke="#111" stroke-width="1.4"/>`}
  s+=northArrow(1330,190)+tx(1100,oy+(B.y1+4)*u+20,L('Орох хаалга доод талд. Зай нь жишээ — газрын зургаар тогтооно.','Entrance at the bottom. Distances are indicative — set them from the site survey.'),9.5,'start','fill="#555"')}
 // notes
 let ny=560;s+=ptitle(640,ny,L('Ерөнхий тэмдэглэл','General notes'),'');ny+=30;
 const notes=[L('Энэ бол GerPrint-ээр гаргасан үзэл баримтлалын зураг. Барилгын зөвшөөрөл, гүйцэтгэлийн зураг биш.','These are concept drawings made with GerPrint. They are not permit or construction drawings.'),L('Хэмжээ мм-ээр, түвшин м-ээр. Хэмжээсийг хананы тэнхлэгээр өгөв.','Dimensions in mm, levels in m. Dimensions are to wall centrelines.'),L('±0.000 нь 1-р давхрын шалны цэвэр түвшин.','±0.000 is the finished ground-floor level.'),L('Суурийн гүн, хөрсний даацыг геотехникийн судалгаагаар тогтооно.','Footing depth and soil capacity must come from a geotechnical survey.'),L('Даацын бүтээц, дулаан хамгаалалтыг мөрдөгдөж буй БНбД-ийн дагуу мэргэжлийн инженер тооцно.','Structure and thermal protection must be designed by a licensed engineer to the current БНбД codes.'),L('Цахилгаан, ус, халаалтын системийг тусад нь зураг төслөөр шийднэ.','Electrical, water and heating systems need their own design.')];
 notes.forEach((nt,i)=>{s+=tx(640,ny,(i+1)+'.',11.5,'start','font-weight="700"');const words=nt.split(' ');let line='',yy=ny;for(const w of words){if((line+' '+w).length>92){s+=tx(662,yy,line.trim(),11.5);line='';yy+=16}line+=' '+w}s+=tx(662,yy,line.trim(),11.5);ny=yy+22});
 return s}

function wallPoche(f,X,Y,u,col){let s='';const W=f.walls,ext=W.filter(w=>w.thickness>=.2&&w.height>1.5),int=W.filter(w=>w.thickness<.2&&w.height>1.5),low=W.filter(w=>w.height<=1.5);
 const Ln=(w,wd,stroke)=>`<line x1="${f2(X(w.x1))}" y1="${f2(Y(w.y1))}" x2="${f2(X(w.x2))}" y2="${f2(Y(w.y2))}" stroke="${stroke}" stroke-width="${f2(wd)}" stroke-linecap="square"/>`;
 s+=[...ext,...int].map(w=>Ln(w,w.thickness*u+2.6,'#111')).join('');
 s+=int.map(w=>Ln(w,w.thickness*u,'#d9d9d6')).join('')+ext.map(w=>Ln(w,w.thickness*u,'#f6e3df')).join('')+ext.map(w=>Ln(w,w.thickness*u,'url(#h_brick)')).join('');
 s+=low.map(w=>Ln(w,Math.max(2,w.thickness*u),'#8a6446')).join('');
 return s}
function openingSym(f,o,X,Y,u,tagT){const g=opGeom(f,o);if(!g)return '';const w=g.w,t=w.thickness,hw=o.width/2,ax=g.cx-g.ux*hw,ay=g.cy-g.uy*hw,bx=g.cx+g.ux*hw,by=g.cy+g.uy*hw;let s='';
 s+=`<line x1="${f2(X(ax))}" y1="${f2(Y(ay))}" x2="${f2(X(bx))}" y2="${f2(Y(by))}" stroke="#fff" stroke-width="${f2(t*u+3)}" stroke-linecap="butt"/>`;
 for(const[px,py]of[[ax,ay],[bx,by]])s+=ln(X(px+g.nx*t/2),Y(py+g.ny*t/2),X(px-g.nx*t/2),Y(py-g.ny*t/2),1.4);
 if(o.type==='window'){for(const k of[-t/2,-t/6,t/6,t/2])s+=ln(X(ax+g.nx*k),Y(ay+g.ny*k),X(bx+g.nx*k),Y(by+g.ny*k),k===-t/2||k===t/2?1:.6)}
 else if(o.width>=2){s+=ln(X(ax),Y(ay),X(bx),Y(by),1.4)+`<polygon points="${[[ax+g.nx*t/2,ay+g.ny*t/2],[bx+g.nx*t/2,by+g.ny*t/2],[bx-g.nx*t/2,by-g.ny*t/2],[ax-g.nx*t/2,ay-g.ny*t/2]].map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" fill="none" stroke="#111" stroke-width=".7" stroke-dasharray="5 4"/>`}
 else{const hinge=o.flip&1?[bx,by]:[ax,ay],other=o.flip&1?[ax,ay]:[bx,by],sw=o.flip&2?-1:1,sd=sw*t/2,hx=hinge[0]+g.nx*sd,hy=hinge[1]+g.ny*sd,lx=hx+g.nx*o.width*sw,ly=hy+g.ny*o.width*sw,ox2=other[0]+g.nx*sd,oy2=other[1]+g.ny*sd;
  s+=ln(X(hx),Y(hy),X(lx),Y(ly),1.6);const r=o.width*u,cr=((X(lx)-X(hx))*(Y(oy2)-Y(hy))-(Y(ly)-Y(hy))*(X(ox2)-X(hx)))>0?1:0;s+=`<path d="M${f2(X(lx))} ${f2(Y(ly))} A${f2(r)} ${f2(r)} 0 0 ${cr} ${f2(X(ox2))} ${f2(Y(oy2))}" fill="none" stroke="#111" stroke-width=".6" stroke-dasharray="4 3"/>`}
 if(tagT){const fb=fBounds(f),cx=fb.x0+fb.w/2,cy=fb.y0+fb.h/2,out=((g.cx-cx)*g.nx+(g.cy-cy)*g.ny)>0?1:-1,d=t/2+.42,tx0=X(g.cx+g.nx*d*out),ty0=Y(g.cy+g.ny*d*out);
  s+=o.type==='door'?`<circle cx="${f2(tx0)}" cy="${f2(ty0)}" r="9.5" fill="#fff" stroke="#a0522d" stroke-width="1.2"/>`:`<rect x="${f2(tx0-12)}" y="${f2(ty0-8)}" width="24" height="16" rx="3" fill="#fff" stroke="#3a7fb5" stroke-width="1.2"/>`;s+=tx(tx0,ty0+3.5,tagT,9,'middle','font-weight="700"')}
 return s}
function stairSym(it,X,Y,u,up){let s='';const sh=stairShapeD(it),pts=sh.pts.map(([a,b])=>toWorldID(it,a,b));s+=`<polygon points="${pts.map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" fill="#fff" stroke="#111" stroke-width="1.2"/>`;
 const W2=(a,b)=>{const p=toWorldID(it,a,b);return[X(p[0]),Y(p[1])]};const n=stairInfoD(it.h).n,w=it.w,d=it.d;let path=[];
 if(it.type==='stairs_l'){const fw=Math.min(1,w*.45,d*.45),n1=Math.max(1,Math.floor((n-2)/2)),n2=Math.max(1,n-2-n1),r1=(d-fw)/n1,r2=(w-fw)/n2;
  for(let i=1;i<=n1;i++){const yy=d/2-r1*i,[x1,y1]=W2(-w/2,yy),[x2,y2]=W2(-w/2+fw,yy);s+=ln(x1,y1,x2,y2,.7)}for(let j=1;j<n2;j++){const xx=-w/2+fw+r2*j,[x1,y1]=W2(xx,-d/2),[x2,y2]=W2(xx,-d/2+fw);s+=ln(x1,y1,x2,y2,.7)}
  path=[W2(-w/2+fw/2,d/2-.15),W2(-w/2+fw/2,-d/2+fw/2),W2(w/2-.2,-d/2+fw/2)]}
 else{const run=d/n;for(let i=1;i<n;i++){const yy=d/2-run*i,[x1,y1]=W2(-w/2,yy),[x2,y2]=W2(w/2,yy);s+=ln(x1,y1,x2,y2,.7)}path=[W2(0,d/2-.15),W2(0,-d/2+.2)]}
 if(up){s+=`<polyline points="${path.map(p=>f2(p[0])+','+f2(p[1])).join(' ')}" fill="none" stroke="#111" stroke-width="1" marker-end="url(#arr)"/>`;const[a0,b0]=path[0];s+=`<circle cx="${f2(a0)}" cy="${f2(b0)}" r="2.6" fill="#111"/>`+tx(a0+6,b0-6,L('ДЭЭШ','UP'),9,'start','font-weight="700"')}
 return s}


/* ================= services sheets: electrical, heating, ventilation ================= */
let MEPD=null;const mepD=()=>MEPD||(MEPD=computeMEP(P));
function basePlan(f,X,Y,u){let s='';for(const r of f.rooms)s+=`<polygon points="${r.points.map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" fill="#fff"/>`;
 s+=wallPoche(f,X,Y,u).replace(/#f6e3df/g,'#eeeeec').replace(/url\(#h_brick\)/g,'none');for(const o of f.openings)s+=openingSym(f,o,X,Y,u,null);
 for(const r of f.rooms){const[cx,cy]=centroidD(r.points);s+=tx(X(cx),Y(cy)+22,r.name,8.5,'middle','fill="#999"')}
 const below=state.floors[state.floors.indexOf(f)-1];if(below)for(const it of below.items)if(isStairI(it)){const pts=stairShapeD(it).pts.map(([a,c])=>toWorldID(it,a,c));s+=`<polygon points="${pts.map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" fill="none" stroke="#bbb" stroke-dasharray="5 4"/>`}
 for(const it of f.items)if(isStairI(it))s+=stairSym(it,X,Y,u,false).replace(/stroke="#111"/g,'stroke="#aaa"');
 return s}
function frameFor(fi){const B=allBounds()||fBounds(state.floors[fi]),sc=pickScale([50,75,100,150,200],B.w+2,B.h+2,980,700),u=uPer(sc),ox=70+(980-B.w*u)/2-B.x0*u,oy=118+(700-B.h*u)/2-B.y0*u;return{sc,u,X:x=>ox+x*u,Y:y=>oy+y*u}}
const legendBox=(items,x,y)=>{let s='';for(const[sym,lab]of items){s+=`<g transform="translate(${x+10},${y})">${sym}</g>`+tx(x+30,y+4,lab,10);y+=22}return[s,y]};
const pl=(pts,X,Y,col,w,dash)=>`<polyline points="${pts.map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round"${dash?` stroke-dasharray="${dash}"`:''}/>`;
const SYM={
 socket:(c='#111')=>`<path d="M-6 3 A6 6 0 0 1 6 3 Z" fill="#fff" stroke="${c}" stroke-width="1.3"/><line x1="0" y1="-3" x2="0" y2="-8" stroke="${c}" stroke-width="1.3"/>`,
 socket_ip:(c='#111')=>`<path d="M-6 3 A6 6 0 0 1 6 3 Z" fill="${c}" stroke="${c}" stroke-width="1.3"/><line x1="0" y1="-3" x2="0" y2="-8" stroke="${c}" stroke-width="1.3"/>`,
 socket_32:(c='#111')=>`<rect x="-6" y="-5" width="12" height="10" fill="#fff" stroke="${c}" stroke-width="1.5"/><text y="3.5" font-size="7" text-anchor="middle" font-weight="700" fill="${c}">32</text>`,
 switch:(c='#111')=>`<circle r="3.5" fill="#fff" stroke="${c}" stroke-width="1.3"/><line x1="2.5" y1="-2.5" x2="9" y2="-9" stroke="${c}" stroke-width="1.3"/>`,
 light:(c='#111')=>`<circle r="7" fill="#fffbe6" stroke="${c}" stroke-width="1.3"/><path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="${c}" stroke-width="1.1"/>`,
 board:()=>`<rect x="-13" y="-7" width="26" height="14" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M-13 7 L13 -7 L13 7Z" fill="#111"/>`,
 riser:()=>`<circle r="8" fill="#fff" stroke="#111" stroke-width="1.4"/><circle r="2.5" fill="#111"/>`,
 supply:()=>`<circle r="8" fill="#e7f1ff" stroke="#1c7ed6" stroke-width="1.6"/><path d="M-4 0 H4 M0 -4 V4" stroke="#1c7ed6" stroke-width="1.8"/>`,
 extract:()=>`<circle r="8" fill="#ffecec" stroke="#e03131" stroke-width="1.6"/><path d="M-4 0 H4" stroke="#e03131" stroke-width="1.8"/>`,
};
const devAt=(d,X,Y,sym)=>`<g transform="translate(${f2(X(d.x))},${f2(Y(d.y))})">${sym}</g>`;
function sheetTitleFor(kind,fi){const f=state.floors[fi];return(kind==='elec'?L('Цахилгааны план','Electrical plan'):kind==='heat'?L('Халаалтын шугамын план','Heating pipework plan'):L('Агааржуулалт, агаарын урсгалын план','Ventilation and air-flow plan'))+' · '+f.name}
function shMep(kind,fi){const f=state.floors[fi];if(!fBounds(f))return ptitle(60,70,sheetTitleFor(kind,fi),'')+tx(60,140,'Draw walls first.',13);
 const M=mepD(),fm=M.floors[fi],{sc,u,X,Y}=frameFor(fi);let s=ptitle(60,70,sheetTitleFor(kind,fi),'Scale 1:'+sc)+basePlan(f,X,Y,u);
 const LX=1090;let ly=118,lg='';
 if(kind==='elec'){
  for(const ln2 of fm.elecLines)s+=pl(ln2.pts,X,Y,ln2.color,1.1,'5 3');
  for(const d of fm.lights)s+=devAt(d,X,Y,SYM.light());
  for(const d of fm.switches)s+=devAt(d,X,Y,SYM.switch());
  for(const d of fm.sockets){s+=devAt(d,X,Y,(SYM[d.kind]||SYM.socket)());if(d.label&&d.kind!=='socket_32')s+=tx(X(d.x)+8,Y(d.y)-6,d.label,7,'start','fill="#555"')}
  if(fm.board){s+=devAt(fm.board,X,Y,fm.board.kind==='board'?SYM.board():SYM.riser())+tx(X(fm.board.x),Y(fm.board.y)+20,fm.board.label,9,'middle','font-weight="700" stroke="#fff" stroke-width="3" paint-order="stroke"')}
  // circuits labels near first device
  const C=M.circuits.filter(c=>c.floor===fi);
  [lg,ly]=legendBox([[SYM.board(),L('Хуваарилах самбар','Distribution board')],[SYM.riser(),L('Босоо шугам','Riser')],[SYM.socket(),L('Розетк, h=300','Socket, h=300')],[`<g>${SYM.socket()}</g>`,L('Гал тогооны розетк h=1100','Kitchen socket h=1100')],[SYM.socket_ip(),L('Чийгэнд тэсвэртэй IP44','Splash-proof IP44')],[SYM.socket_32(),L('Плитаны розетк 32A','Cooker outlet 32A')],[SYM.switch(),L('Унтраалга, h=900','Switch, h=900')],[SYM.light(),L('Гэрэл (таазны)','Ceiling light')]],LX,ly+20);
  s+=tx(LX,118,L('Тэмдэглэгээ','Legend'),13,'start','font-weight="700"')+lg;
  ly+=14;s+=tx(LX,ly,L('Хэлхээний жагсаалт','Circuit schedule'),13,'start','font-weight="700"');ly+=8;
  const rows=(fi===0?M.circuits.filter(c=>c.floor===0||!state.floors[c.floor]):C).slice(0,16);
  s+=`<rect x="${LX-4}" y="${ly}" width="282" height="18" fill="#f1f1ee"/>`+tx(LX,ly+13,'№',9.5,'start','font-weight="700"')+tx(LX+34,ly+13,L('Хэлхээ','Circuit'),9.5,'start','font-weight="700"')+tx(LX+212,ly+13,L('Автомат','Breaker'),9.5,'start','font-weight="700"');ly+=18;
  for(const c of rows){ly+=16;s+=`<line x1="${LX}" y1="${ly-4}" x2="${LX+22}" y2="${ly-4}" stroke="${c.color}" stroke-width="2.4" stroke-dasharray="5 3"/>`+tx(LX+26,ly,c.id,9,'start','font-weight="700"')+tx(LX+54,ly,c.name.length>30?c.name.slice(0,29)+'…':c.name,9)+tx(LX+276,ly,c.amps+'A'+(c.rcd?' +УЗТ':''),9,'end')}
  ly+=24;const totA=M.circuits.length;s+=tx(LX,ly,L(`Нийт ${totA} хэлхээ. УЗТ — 30 мА гүйдлийн хамгаалалт.`,`${totA} circuits in all. RCD = 30 mA residual-current device.`),9,'start','fill="#555"');
 }
 if(kind==='heat'){
  for(const r of fm.floorHeat){const xs=r.points.map(p=>p[0]),ys=r.points.map(p=>p[1]),x0=Math.min(...xs)+.15,x1=Math.max(...xs)-.15,y0=Math.min(...ys)+.15,y1=Math.max(...ys)-.15;let d=`M${f2(X(x0))} ${f2(Y(y0))}`,k=0;for(let y=y0;y<=y1;y+=.15){d+=` L${f2(X(k%2?x0:x1))} ${f2(Y(y))}`+(y+.15<=y1?` L${f2(X(k%2?x0:x1))} ${f2(Y(y+.15))}`:'');k++}s+=`<path d="${d}" fill="none" stroke="#f08c00" stroke-width=".8" opacity=".8"/>`}
  for(const ln2 of fm.pipes)s+=pl(ln2.pts,X,Y,ln2.color,2.2);
  for(const d of fm.radiators){const ux=-d.ny,uy=d.nx,h=d.w/2,a=[d.x-ux*h,d.y-uy*h],b=[d.x+ux*h,d.y+uy*h],o=.08;
   s+=`<polygon points="${[[a[0]-d.nx*o,a[1]-d.ny*o],[b[0]-d.nx*o,b[1]-d.ny*o],[b[0]+d.nx*o,b[1]+d.ny*o],[a[0]+d.nx*o,a[1]+d.ny*o]].map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" fill="${d.kind==='towel'?'#fff4e6':'#fff'}" stroke="#c92a2a" stroke-width="1.6"/>`;
   const n=Math.max(2,Math.round(d.w/.1));for(let i=1;i<n;i++){const t=-h+d.w*i/n;s+=ln(X(d.x+ux*t-d.nx*o),Y(d.y+uy*t-d.ny*o),X(d.x+ux*t+d.nx*o),Y(d.y+uy*t+d.ny*o),.5,'','#c92a2a')}
   s+=tx(X(d.x+d.nx*.55)+(Math.abs(d.nx)>.5?d.nx*10:0),Y(d.y+d.ny*.55)+3,d.watts+' W',8,'middle','fill="#c92a2a" font-weight="700"')}
  if(fm.boiler){const b=fm.boiler,h=.35;s+=`<rect x="${f2(X(b.x-h))}" y="${f2(Y(b.y-h))}" width="${f2(2*h*u)}" height="${f2(2*h*u)}" fill="#fff" stroke="#111" stroke-width="1.8"/>`+tx(X(b.x),Y(b.y)+4,'Б',11,'middle','font-weight="800"')+tx(X(b.x),Y(b.y)-h*u-6,b.label+` · ${M.boilerKW} кВт`,9,'middle','font-weight="700" stroke="#fff" stroke-width="3" paint-order="stroke"')+`<circle cx="${f2(X(b.x)+h*u+10)}" cy="${f2(Y(b.y)+8)}" r="5" fill="#fff" stroke="#111"/>`+tx(X(b.x)+h*u+18,Y(b.y)+11,L('насос, тэлэлтийн сав','pump, expansion tank'),8,'start','fill="#555"')}
  if(fm.riser)s+=devAt(fm.riser,X,Y,SYM.riser())+tx(X(fm.riser.x)+12,Y(fm.riser.y)-10,fm.riser.label,9,'start','font-weight="700"');
  s+=tx(LX,118,L('Тэмдэглэгээ','Legend'),13,'start','font-weight="700"');
  [lg,ly]=legendBox([[`<line x1="-10" y1="0" x2="10" y2="0" stroke="#e03131" stroke-width="2.4"/>`,L('Шууд шугам (халуун) Ø20–25','Supply (hot) Ø20–25')],[`<line x1="-10" y1="0" x2="10" y2="0" stroke="#1c7ed6" stroke-width="2.4"/>`,L('Буцах шугам Ø20–25','Return Ø20–25')],[`<rect x="-10" y="-4" width="20" height="8" fill="#fff" stroke="#c92a2a" stroke-width="1.6"/>`,L('Радиатор (цонхны доор), W','Radiator (under window), W')],[`<path d="M-10 -4 L10 -4 L-10 0 L10 0 L-10 4 L10 4" fill="none" stroke="#f08c00"/>`,L('Шалны халаалт (угаалга)','Underfloor heating (bath)')],[`<rect x="-7" y="-7" width="14" height="14" fill="#fff" stroke="#111" stroke-width="1.6"/>`,L('Бойлер / дулааны эх үүсвэр','Boiler / heat source')],[SYM.riser(),L('Босоо хоолой','Riser')]],LX,140);s+=lg;
  ly+=10;s+=tx(LX,ly,L('Үзүүлэлт','Key figures'),13,'start','font-weight="700"');ly+=20;
  const rows=[[L('Дулааны ачаалал (нийт)','Heat load (total)'),(M.heatW/1000).toFixed(1)+' kW'],[L('Бойлерын чадал (+20%)','Boiler size (+20%)'),M.boilerKW+' kW'],[L('Энэ давхрын радиатор','Radiators on this floor'),fm.radiators.length+' ш'],[L('Энэ давхрын ачаалал','Load on this floor'),(fm.radiators.reduce((a,d)=>a+d.watts,0)/1000).toFixed(1)+' kW'],[L('Систем','System'),L('2 хоолойт, 70/50 °C','two-pipe, 70/50 °C')]];
  for(const[a,v]of rows){s+=tx(LX,ly,a,10)+tx(LX+276,ly,v,10,'end','font-weight="700"')+ln(LX,ly+6,LX+276,ly+6,.4,'','#ccc');ly+=20}
  s+=tx(LX,ly+6,L('Радиаторын хүчин чадлыг өрөөний','Radiator outputs are split from'),9,'start','fill="#555"')+tx(LX,ly+19,L('талбайгаар хуваасан ойролцоо утга.','the heat load by room area (rough).'),9,'start','fill="#555"');
 }
 if(kind==='vent'){
  for(const d of fm.ducts)s+=pl(d.pts,X,Y,d.color,3.2,null).replace('stroke-linejoin','stroke-opacity=".55" stroke-linejoin');
  for(const a of fm.airArrows){const x=X(a.x),y=Y(a.y),c=Math.cos(a.ang),sn=Math.sin(a.ang);s+=`<g transform="translate(${f2(x)},${f2(y)}) rotate(${f2(a.ang*180/Math.PI)})"><path d="M-10 0 H6 M1 -5 L8 0 L1 5" fill="none" stroke="#2f9e44" stroke-width="2"/></g>`}
  for(const tm of fm.terminals){s+=devAt(tm,X,Y,SYM[tm.kind]())+tx(X(tm.x),Y(tm.y)+20,tm.flow+' м³/ц',8.5,'middle','font-weight="700" fill="'+(tm.kind==='supply'?'#1c7ed6':'#e03131')+'"')}
  if(fm.riser2)s+=devAt(fm.riser2,X,Y,`<rect x="-8" y="-8" width="16" height="16" fill="#fff" stroke="#111" stroke-width="1.4"/><path d="M-8 -8 L8 8" stroke="#111"/>`)+tx(X(fm.riser2.x)+12,Y(fm.riser2.y)-10,fm.riser2.label,9,'start','font-weight="700"');
  if(fm.hrv){const h=fm.hrv,w=.9,d=.6;s+=`<rect x="${f2(X(h.x-w/2))}" y="${f2(Y(h.y-d/2))}" width="${f2(w*u)}" height="${f2(d*u)}" fill="#fff" stroke="#111" stroke-width="1.8"/><path d="M${f2(X(h.x-w/2))} ${f2(Y(h.y-d/2))} L${f2(X(h.x+w/2))} ${f2(Y(h.y+d/2))} M${f2(X(h.x+w/2))} ${f2(Y(h.y-d/2))} L${f2(X(h.x-w/2))} ${f2(Y(h.y+d/2))}" stroke="#111"/>`+tx(X(h.x),Y(h.y+d/2)+14,h.label,9,'middle','font-weight="700" stroke="#fff" stroke-width="3" paint-order="stroke"')}
  for(const o of fm.outside){const c=o.kind==='fresh'?'#1c7ed6':'#868e96',dir=o.kind==='fresh'?1:-1,x=X(o.x),y=Y(o.y),ux=o.nx*dir,uy=o.ny*dir,x1=x-ux*16,y1=y-uy*16,x2=x+ux*16,y2=y+uy*16,px=-uy,py=ux;
   s+=`<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2-ux*5)}" y2="${f2(y2-uy*5)}" stroke="${c}" stroke-width="2.5"/><path d="M${f2(x2+ux*2)} ${f2(y2+uy*2)} L${f2(x2-ux*7+px*5)} ${f2(y2-uy*7+py*5)} L${f2(x2-ux*7-px*5)} ${f2(y2-uy*7-py*5)}Z" fill="${c}"/>`;
   const side=o.kind==='fresh'?1:-1,lx=x+o.nx*26+(Math.abs(o.nx)<.5?side*8:0),ly=y+o.ny*26+(Math.abs(o.ny)<.5?side*10:(side>0?0:o.ny*13))+4;s+=tx(lx,ly,o.label,8.5,Math.abs(o.nx)<.5?(side>0?'start':'end'):'middle','font-weight="700" fill="'+c+'"')}
  for(const a of fm.ac){if(a.kind==='ac_in'){const ux=-a.ny,uy=a.nx,h=.45;s+=`<line x1="${f2(X(a.x-ux*h))}" y1="${f2(Y(a.y-uy*h))}" x2="${f2(X(a.x+ux*h))}" y2="${f2(Y(a.y+uy*h))}" stroke="#0c8599" stroke-width="6" stroke-linecap="round"/>`+tx(X(a.x+a.nx*.5),Y(a.y+a.ny*.5)+3,a.label,8,'middle','fill="#0c8599" font-weight="700"')}else{s+=`<rect x="${f2(X(a.x)-12)}" y="${f2(Y(a.y)-8)}" width="24" height="16" fill="#fff" stroke="#0c8599" stroke-width="1.5"/><circle cx="${f2(X(a.x))}" cy="${f2(Y(a.y))}" r="5.5" fill="none" stroke="#0c8599"/>`+tx(X(a.x),Y(a.y)-12,a.label,7.5,'middle','fill="#0c8599"')}}
  s+=tx(LX,118,L('Тэмдэглэгээ','Legend'),13,'start','font-weight="700"');
  [lg,ly]=legendBox([[SYM.supply(),L('Цэвэр агаар өгөх (хуурай өрөө)','Supply air (dry rooms)')],[SYM.extract(),L('Агаар соруулах (нойтон өрөө)','Extract air (wet rooms)')],[`<line x1="-10" y1="0" x2="10" y2="0" stroke="#1c7ed6" stroke-width="3" stroke-opacity=".55"/>`,L('Өгөх суваг Ø125','Supply duct Ø125')],[`<line x1="-10" y1="0" x2="10" y2="0" stroke="#e03131" stroke-width="3" stroke-opacity=".55"/>`,L('Соруулах суваг Ø125','Extract duct Ø125')],[`<path d="M-10 0 H6 M1 -5 L8 0 L1 5" fill="none" stroke="#2f9e44" stroke-width="2"/>`,L('Агаарын урсгал (хаалганы доогуур 10 мм)','Air path (10 mm door undercut)')],[`<rect x="-9" y="-6" width="18" height="12" fill="#fff" stroke="#111" stroke-width="1.5"/><path d="M-9 -6 L9 6 M9 -6 L-9 6" stroke="#111"/>`,L('Рекуператор (дулаан солилцуур)','Heat-recovery unit')],[`<line x1="-9" y1="0" x2="9" y2="0" stroke="#0c8599" stroke-width="6" stroke-linecap="round"/>`,L('Агааржуулагч, дотор блок h=2.2м','Split AC indoor unit h=2.2 m')],[`<rect x="-10" y="-7" width="20" height="14" fill="#fff" stroke="#0c8599" stroke-width="1.5"/>`,L('Агааржуулагч, гадна блок','Split AC outdoor unit')]],LX,140);s+=lg;
  ly+=10;s+=tx(LX,ly,L('Агаарын тэнцэл','Air balance'),13,'start','font-weight="700"');ly+=20;
  for(const[a,v]of[[L('Нийт өгөх','Total supply'),M.supply+' м³/ц'],[L('Нийт соруулах','Total extract'),M.extract+' м³/ц'],[L('Дулаан сэргээлт','Heat recovery'),'≈ 80–90 %'],[L('Гадна салхивч хоорондын зай','Gap between outside vents'),'≥ 1.5 м']]){s+=tx(LX,ly,a,10)+tx(LX+276,ly,v,10,'end','font-weight="700"')+ln(LX,ly+6,LX+276,ly+6,.4,'','#ccc');ly+=20}
  s+=tx(LX,ly+6,L('Хүйтэн агаарыг гаднаас авч, гаргаж буй','Cold outside air is warmed by the'),9,'start','fill="#555"')+tx(LX,ly+19,L('бүлээн агаараар халааж өгнө.','warm air going out, in the unit.'),9,'start','fill="#555"');
 }
 s+=northArrow(1040,92)+tx(60,842,L('Үзэл баримтлалын бүдүүвч — инженерийн системийг мэргэжлийн цахилгаанчин, дулааны инженер зохионо.','Concept layout — a licensed electrician / heating & ventilation engineer designs the real systems.'),10.5,'start','fill="#555"');
 return s}

function shPlan(fi){const f=state.floors[fi],b=fBounds(f);let s='';
 if(!b)return ptitle(60,70,L('Давхрын план','Floor plan')+' · '+f.name,'')+tx(60,140,'Draw walls first.',13);
 const B=allBounds()||b,sc=pickScale([50,75,100,150,200],B.w+3.6,B.h+3.4,1150,680),u=uPer(sc),ox=70+(1150-B.w*u)/2-B.x0*u+40,oy=118+(690-B.h*u)/2-B.y0*u,X=x=>ox+x*u,Y=y=>oy+y*u;
 s+=ptitle(60,70,L('Давхрын план','Floor plan')+' · '+f.name,'Scale 1:'+sc);
 const below=fi>0?state.floors[fi-1]:null;
 // rooms (fill)
 for(const r of f.rooms)s+=`<polygon points="${r.points.map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" fill="${r.floor}" fill-opacity=".22"/>`;
 // furniture outlines
 for(const it of f.items){if(isStairI(it))continue;const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,c])=>toWorldID(it,a*it.w/2,c*it.d/2));s+=`<polygon points="${pts.map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" fill="none" stroke="#9aa0a6" stroke-width=".7"${it.type==='rug'?' stroke-dasharray="3 3"':''}/>`}
 // stair opening from below + stairs on this floor
 if(below)for(const it of below.items)if(isStairI(it)){const pts=stairShapeD(it).pts.map(([a,c])=>toWorldID(it,a,c));s+=`<polygon points="${pts.map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" fill="#fff" stroke="#111" stroke-width="1" stroke-dasharray="7 4"/>`;const c=toWorldID(it,0,0);s+=tx(X(c[0]),Y(c[1])+4,L('Шатны нүх','Stair opening'),9.5,'middle','fill="#555"')}
 for(const it of f.items)if(isStairI(it))s+=stairSym(it,X,Y,u,fi<state.floors.length-1);
 s+=wallPoche(f,X,Y,u);
 const tags=opTagsD();for(const o of f.openings)s+=openingSym(f,o,X,Y,u,state.opts.tags!==false?tags.get(o.id):null);
 // room labels
 for(const r of f.rooms){const[cx,cy]=centroidD(r.points),A=Math.abs(polyAreaD(r.points)),fin=r.floor;s+=tx(X(cx),Y(cy)-2,r.name,11,'middle','font-weight="700"')+tx(X(cx),Y(cy)+12,A.toFixed(1)+' m²',10,'middle','fill="#444"')}
 // axes and dimension chains (top and left use this floor's walls; overall from the whole building)
 const A=axesOf(state.floors[0]),cb=cBounds(f)||b,CB=cAll()||B,ax=A.xs.filter(x=>x>=CB.x0-.01&&x<=CB.x1+.01),ay=A.ys.filter(y=>y>=CB.y0-.01&&y<=CB.y1+.01);
 const yT=Y(B.y0)-26,xL=X(B.x0)-26,yAx=Y(B.y0)-112,xAx=X(B.x0)-112;
 ax.forEach((x,i)=>{s+=ln(X(x),yAx+11,X(x),Y(B.y1)+12,.5,'stroke-dasharray="14 4 2 4"','#777')+bubble(X(x),yAx,String(i+1))});
 ay.forEach((y,i)=>{s+=ln(xAx+11,Y(y),X(B.x1)+12,Y(y),.5,'stroke-dasharray="14 4 2 4"','#777')+bubble(xAx,Y(y),axL(i))});
 const on=(test)=>f.openings.map(o=>({o,g:opGeom(f,o)})).filter(q=>q.g&&test(q.g));
 const onTop=on(g=>Math.abs(g.w.y1-g.w.y2)<1e-3&&Math.abs(g.w.y1-cb.y0)<.05),onLeft=on(g=>Math.abs(g.w.x1-g.w.x2)<1e-3&&Math.abs(g.w.x1-cb.x0)<.05),onBot=on(g=>Math.abs(g.w.y1-g.w.y2)<1e-3&&Math.abs(g.w.y1-cb.y1)<.05);
 if(onTop.length)s+=chainH([cb.x0,cb.x1,...onTop.flatMap(q=>[q.g.cx-q.o.width/2,q.g.cx+q.o.width/2])],yT,X);s+=chainH([CB.x0,CB.x1,...ax],yT-26,X)+chainH([B.x0,B.x1],yT-52,X);
 if(onLeft.length)s+=chainV([cb.y0,cb.y1,...onLeft.flatMap(q=>[q.g.cy-q.o.width/2,q.g.cy+q.o.width/2])],xL,Y);s+=chainV([CB.y0,CB.y1,...ay],xL-26,Y)+chainV([B.y0,B.y1],xL-52,Y);
 if(onBot.length)s+=chainH([cb.x0,cb.x1,...onBot.flatMap(q=>[q.g.cx-q.o.width/2,q.g.cx+q.o.width/2])],Y(B.y1)+64,X);
 // level and section mark
 s+=lvl(X(b.x0)+20,Y(b.y0)+26,fi===0?'±0.000':lvS(baseOf(fi)));
 const cut=secCut();if(cut){const L1=cut.axis==='x'?[[cut.c,B.y0-1.1],[cut.c,B.y1+1.1]]:[[B.x0-1.1,cut.c],[B.x1+1.1,cut.c]];const[p1,p2]=L1;s+=ln(X(p1[0]),Y(p1[1]),X(p2[0]),Y(p2[1]),1.6,'stroke-dasharray="18 5 3 5"','#c0392b');for(const p of[p1,p2]){s+=`<circle cx="${f2(X(p[0]))}" cy="${f2(Y(p[1]))}" r="10" fill="#fff" stroke="#c0392b" stroke-width="1.4"/>`+tx(X(p[0]),Y(p[1])+4,'1',11,'middle','font-weight="700" fill="#c0392b"');const dx=cut.axis==='x'?-1:0,dy=cut.axis==='x'?0:-1;s+=`<line x1="${f2(X(p[0])+dx*12)}" y1="${f2(Y(p[1])+dy*12)}" x2="${f2(X(p[0])+dx*30)}" y2="${f2(Y(p[1])+dy*30)}" stroke="#c0392b" stroke-width="2" marker-end="url(#arr)"/>`}}
 s+=northArrow(1320,92);
 s+=tx(60,842,L('Хэмжээсийг хананы тэнхлэгээр мм-ээр өгөв. Улаан шугам — 1–1 зүсэлт (A-30).','Dimensions in mm to wall centrelines. Red line — section 1–1 (A-30).'),10.5,'start','fill="#555"');
 return s}

function elevation(face,sc,ox,oyBase,title){ // oyBase = y of ±0.000 on the sheet
 const FL=state.floors,B=allBounds(),u=uPer(sc),ro=state.roof,o=ro.type==='flat'?0:ro.overhang,tn=Math.tan(ro.pitch*D2R);let s='';
 const U=(x,y)=>face==='S'?x:face==='N'?-x:face==='W'?y:-y,DEP=(x,y)=>face==='S'?y:face==='N'?-y:face==='W'?-x:x; // DEP: larger = nearer the viewer
 const uMin=face==='S'?B.x0:face==='N'?-B.x1:face==='W'?B.y0:-B.y1,X=v=>ox+(v-uMin)*u,Z=z=>oyBase-z*u;
 const T=state.tech,gz=-T.plinth,apt=state.meta?.kind==='apartment',nx=face==='S'?0:face==='N'?0:face==='W'?-1:1,ny=face==='S'?1:face==='N'?-1:0;
 // pieces drawn far → near: exterior walls facing the viewer, and roofs
 const pieces=[];
 FL.forEach((f,i)=>{const z0=baseOf(i);for(const w of f.walls){if(w.height<1.5||w.thickness<.2)continue;const hz=Math.abs(w.y1-w.y2)<1e-3,vt=Math.abs(w.x1-w.x2)<1e-3;if((ny&&!hz)||(nx&&!vt))continue;
   const mx=(w.x1+w.x2)/2,my=(w.y1+w.y2)/2,d=w.thickness/2+.25;if(f.rooms.some(r=>inPolyD(mx+nx*d,my+ny*d,r.points)&&!/веранда|veranda|терр|terrace/i.test(r.name)))continue; // not facing outside
   const us=[U(w.x1,w.y1),U(w.x2,w.y2)];pieces.push({dep:DEP(mx,my)+w.thickness/2,kind:'wall',f,i,z0,w,a0:Math.min(...us)-w.thickness/2,a1:Math.max(...us)+w.thickness/2})}});
 if(!apt)for(const rr of roofRectsD()){const fl=FL[rr.level];if(!fl)continue;const yTop=baseOf(rr.level)+topH(fl),us=[U(rr.x0,rr.y0),U(rr.x1,rr.y1)],ds=[DEP(rr.x0,rr.y0),DEP(rr.x1,rr.y1)];pieces.push({dep:Math.max(...ds)+.01,kind:'roof',rr,yTop,a0:Math.min(...us),a1:Math.max(...us),along:(face==='S'||face==='N')?rr.w>=rr.h:rr.h>rr.w})}
 pieces.sort((p,q)=>p.dep-q.dep);
 for(const pc of pieces){
  if(pc.kind==='wall'){const{f,z0,w,a0,a1}=pc,H=w.height;s+=`<rect x="${f2(X(a0))}" y="${f2(Z(z0+H))}" width="${f2((a1-a0)*u)}" height="${f2(H*u)}" fill="${w.color||'#f4f1ea'}" stroke="#111" stroke-width="1.4"/>`;if(pc.i===0)s+=box(X(a0),Z(0),(a1-a0)*u,T.plinth*u,'conc',1);
   for(const op of f.openings){if(op.wallId!==w.id)continue;const g=opGeom(f,op);if(!g)continue;const c=U(g.cx,g.cy),x0=X(c-op.width/2),wd=op.width*u,top=Z(z0+op.sill+op.height),h=op.height*u;
    if(op.type==='window'){const i2=.06*u;s+=`<rect x="${f2(x0)}" y="${f2(top)}" width="${f2(wd)}" height="${f2(h)}" fill="#fff" stroke="#111" stroke-width="1.3"/><rect x="${f2(x0+i2)}" y="${f2(top+i2)}" width="${f2(wd-2*i2)}" height="${f2(h-2*i2)}" fill="#d7eaf5" stroke="#111" stroke-width=".7"/>`;if(op.width>1)s+=ln(x0+wd/2,top+i2,x0+wd/2,top+h-i2,1.1);s+=ln(x0-.05*u,top+h,x0+wd+.05*u,top+h,2.2)}
    else if(op.width>2){s+=`<rect x="${f2(x0)}" y="${f2(top)}" width="${f2(wd)}" height="${f2(h)}" fill="#e4e4e0" stroke="#111" stroke-width="1.3"/>`;for(let k=1;k<6;k++)s+=ln(x0,top+h*k/6,x0+wd,top+h*k/6,.5)}
    else s+=`<rect x="${f2(x0)}" y="${f2(top)}" width="${f2(wd)}" height="${f2(h)}" fill="#c9a27a" stroke="#111" stroke-width="1.3"/><rect x="${f2(x0+.08*u)}" y="${f2(top+.1*u)}" width="${f2(wd-.16*u)}" height="${f2(h*.4)}" fill="none" stroke="#111" stroke-width=".6"/><rect x="${f2(x0+.08*u)}" y="${f2(top+h*.5)}" width="${f2(wd-.16*u)}" height="${f2(h*.42)}" fill="none" stroke="#111" stroke-width=".6"/>`}}
  else{const{rr,yTop,a0,a1,along}=pc,half=Math.min(rr.w,rr.h)/2,ye=yTop-o*tn,yr=yTop+half*tn,cc=(a0+a1)/2;
   if(ro.type==='flat'){s+=`<rect x="${f2(X(a0))}" y="${f2(Z(yTop+.75))}" width="${f2((a1-a0)*u)}" height="${f2(.75*u)}" fill="#e9e9e6" stroke="#111" stroke-width="1.3"/>`+ln(X(a0),Z(yTop+.68),X(a1),Z(yTop+.68),.7);continue}
   const ec=(FL[rr.level].walls.find(w=>w.thickness>=.2)||{}).color||'#f4f1ea';let pts;
   if(along)pts=ro.type==='hip'?[[a0-o,ye],[a1+o,ye],[a1-half,yr],[a0+half,yr]]:[[a0-o,ye],[a1+o,ye],[a1+o,yr],[a0-o,yr]];
   else{if(ro.type==='gable')s+=`<polygon points="${[[a0,yTop],[a1,yTop],[cc,yTop+half*tn]].map(([a,z])=>f2(X(a))+','+f2(Z(z))).join(' ')}" fill="${ec}" stroke="#111" stroke-width="1.3"/>`;pts=ro.type==='gable'?[[a0-o,ye],[cc,yr+.22],[a1+o,ye],[a1+o,ye-.2],[cc,yr],[a0-o,ye-.2]]:[[a0-o,ye],[a1+o,ye],[cc,yr]]}
   s+=`<polygon points="${pts.map(([a,z])=>f2(X(a))+','+f2(Z(z))).join(' ')}" fill="${ro.color}" fill-opacity=".9" stroke="#111" stroke-width="1.5"/>`;
   if(along&&ro.type==='gable')for(let k=a0-o+.4;k<a1+o;k+=.45)s+=ln(X(k),Z(ye),X(k),Z(yr),.4,'','#fff')}}
 // ground, levels, dimensions
 const span=(b)=>{const us=[U(b.x0,b.y0),U(b.x1,b.y1)];return[Math.min(...us),Math.max(...us)]},[g0,g1]=span(B);s+=ln(X(g0)-40,Z(gz),X(g1)+40,Z(gz),2.6)+box(X(g0)-40,Z(gz),(g1-g0)*u+80,.25*u,'earth',.4);
 FL.forEach((f,i)=>{s+=lvl(X(g1)+30,Z(baseOf(i)),i?lvS(baseOf(i)):'±0.000')});s+=lvl(X(g1)+30,Z(gz),lvS(gz));
 const H=baseOf(FL.length-1)+topH(FL[FL.length-1]);s+=lvl(X(g1)+30,Z(H),lvS(H));
 if(!apt&&ro.type!=='flat'){const rs=roofRectsD();if(rs.length){const mx=Math.max(...rs.map(rr=>baseOf(rr.level)+topH(FL[rr.level])+Math.min(rr.w,rr.h)/2*tn));s+=lvl(X(g1)+30,Z(mx),lvS(mx)+L(' нуруу',' ridge'))}}
 s+=chainH([g0,g1],Z(gz)+44,v=>X(v))+tx(X(g0),Z(gz)+74,title+' · 1:'+sc,13,'start','font-weight="700"');
 s+=chainV([gz,...FL.map((_,i)=>baseOf(i)),H],X(g0)-30,z=>Z(z));
 return s}
function elevSheet(faces){const B=allBounds();if(!B)return ptitle(60,70,L('Фасад','Elevations'),'')+tx(60,140,'Draw walls first.',13);
 const FL=state.floors,ro=state.roof,o=ro.type==='flat'?0:ro.overhang,rs=roofRectsD(),rTop=rs.length?Math.max(...rs.map(rr=>baseOf(rr.level)+topH(FL[rr.level])+(ro.type==='flat'?.8:Math.min(rr.w,rr.h)/2*Math.tan(ro.pitch*D2R)+.4))):baseOf(FL.length-1)+topH(FL[FL.length-1])+.8,Ht=rTop+state.tech.plinth+1.2;
 const span=Math.max(...faces.map(f=>(f==='S'||f==='N')?B.w:B.h))+2*o+2,sc=pickScale([50,75,100,150,200],span,Ht,1050,330),u=uPer(sc);let s='';
 faces.forEach((f,k)=>{const w=((f==='S'||f==='N')?B.w:B.h)*u,ox=60+70+(1050-w)/2,oy=110+k*370+(rTop+.2)*u+10;const nm={S:L('Урд фасад (орох тал)','Front elevation (entrance side)'),N:L('Ар фасад','Rear elevation'),W:L('Зүүн фасад','Left elevation'),E:L('Баруун фасад','Right elevation')}[f];s+=elevation(f,sc,ox,oy,nm)});
 return ptitle(60,70,L('Фасадууд','Elevations'),'Scale 1:'+sc)+s}

function shSection(){const cut=secCut();if(!cut)return ptitle(60,70,L('Барилгын зүсэлт 1–1','Building section 1–1'),'')+tx(60,140,'Draw walls first.',13);
 const FL=state.floors,T=state.tech,ro=state.roof,B=cut.B,ax=cut.axis==='x',a0=ax?B.y0:B.x0,a1=ax?B.y1:B.x1,span=a1-a0,o=ro.type==='flat'?0:ro.overhang,tn=Math.tan(ro.pitch*D2R);
 const topF=FL[FL.length-1],H=baseOf(FL.length-1)+topH(topF),tb=fBounds(topF),half=tb?(ax?tb.h:tb.w)/2:span/2,apt=state.meta?.kind==='apartment',rh=apt?0:ro.type==='flat'?.8:.2+half*tn,D=T.basement?Math.max(T.depth,T.baseH-T.plinth+.25+T.footH):T.depth;
 const sc=pickScale([50,75,100,150,200],span+2*o+3,H+rh+T.plinth+D+1,900,700),u=uPer(sc),ox=60+90+(900-(span)*u)/2,X=v=>ox+(v-a0)*u,Z0=110+(H+rh+.6)*u,Z=z=>Z0-z*u;let s=ptitle(60,70,L('Барилгын зүсэлт 1–1','Building section 1–1'),'Scale 1:'+sc);
 const gz=-T.plinth;
 const crossSpans=f=>{const iv=f.rooms.filter(r=>!/веранда|veranda/i.test(r.name)).map(r=>{const os=r.points.map(p=>ax?p[0]:p[1]),xs=r.points.map(p=>ax?p[1]:p[0]);return cut.c>=Math.min(...os)&&cut.c<=Math.max(...os)?[Math.min(...xs)-.215,Math.max(...xs)+.215]:null}).filter(Boolean).sort((p,q)=>p[0]-q[0]);const out=[];for(const v of iv){const l=out[out.length-1];if(l&&v[0]<=l[1]+.01)l[1]=Math.max(l[1],v[1]);else out.push([...v])}return out};
 // ground + earth
 s+=box(X(a0-o-1),Z(gz),(span+2*o+2)*u,(D+.3)*u,'earth',.4)+ln(X(a0-o-1),Z(gz),X(a1+o+1),Z(gz),2.4);
 // walls cut by the section, per floor
 const cutWalls=f=>f.walls.filter(w=>w.height>1.5).map(w=>{if(ax){if(Math.abs(w.y1-w.y2)>1e-3)return null;const lo=Math.min(w.x1,w.x2),hi=Math.max(w.x1,w.x2);if(cut.c<lo-w.thickness/2||cut.c>hi+w.thickness/2)return null;return{w,p:w.y1}}else{if(Math.abs(w.x1-w.x2)>1e-3)return null;const lo=Math.min(w.y1,w.y2),hi=Math.max(w.y1,w.y2);if(cut.c<lo-w.thickness/2||cut.c>hi+w.thickness/2)return null;return{w,p:w.x1}}}).filter(Boolean);
 const ground=cutWalls(FL[0]);
 // foundations under ground-floor cut walls
 if(!apt){if(T.basement)s+=`<rect x="${f2(X(a0))}" y="${f2(Z(0))}" width="${f2(span*u)}" height="${f2(T.baseH*u)}" fill="#fff"/>`+box(X(a0),Z(-T.baseH),span*u,.15*u,'conc')+tx(X((a0+a1)/2),Z(-T.baseH/2)+4,'Basement',12,'middle','fill="#555"');
  for(const{w,p}of ground){const fw=w.thickness>=.2?T.footW:T.footW*.7,ft=w.thickness>=.2?Math.max(T.fwall,w.thickness*.8):Math.max(.25,w.thickness);s+=box(X(p-ft/2),Z(0),ft*u,(T.plinth+D-T.footH)*u,'conc',1.2)+box(X(p-fw/2),Z(-(T.plinth+D)+T.footH),fw*u,T.footH*u,'conc',1.4)+box(X(p-fw/2-.1),Z(-(T.plinth+D)),(fw+.2)*u,.1*u,'grav',.6)}
  for(const[s0,s1]of crossSpans(FL[0]))s+=box(X(s0),Z(0),(s1-s0)*u,.15*u,'conc')+box(X(s0),Z(-.15),(s1-s0)*u,.15*u,'grav',.6)}
 const yf=gz-T.frost;if(!apt)s+=ln(X(a0-o-1),Z(yf),X(a1+o+1),Z(yf),1,'stroke-dasharray="8 5"','#1f5fbf')+tx(X(a0-o-1)+4,Z(yf)-5,'Frost depth — check for site',10,'start','fill="#1f5fbf"');
 FL.forEach((f,i)=>{const z0=baseOf(i),Hf=topH(f),cw=cutWalls(f);
  for(const{w,p}of cw){const t=w.thickness,mat=t>=.2?'brick':'block';
   // openings in this wall that the cut passes through
   const ops=f.openings.filter(q=>q.wallId===w.id).map(q=>({q,g:opGeom(f,q)})).filter(({q,g})=>g&&Math.abs((ax?g.cx:g.cy)-cut.c)<q.width/2);
   if(!ops.length)s+=box(X(p-t/2),Z(z0+Hf),t*u,Hf*u,mat,1.6);
   else{const{q}=ops[0],sl=q.type==='door'?0:q.sill,tp=Math.min(Hf,sl+q.height);if(sl>0)s+=box(X(p-t/2),Z(z0+sl),t*u,sl*u,mat,1.6);s+=box(X(p-t/2),Z(z0+Hf),t*u,(Hf-tp)*u,mat,1.6);if(q.type==='window'){s+=`<rect x="${f2(X(p-.04))}" y="${f2(Z(z0+tp))}" width="${f2(.08*u)}" height="${f2((tp-sl)*u)}" fill="#d7eaf5" stroke="#111" stroke-width=".8"/>`}}}
  // rooms seen in section: labels between cut walls
  for(const r of f.rooms){const xs=r.points.map(p=>ax?p[1]:p[0]),os=r.points.map(p=>ax?p[0]:p[1]);if(cut.c<Math.min(...os)||cut.c>Math.max(...os))continue;const m=(Math.min(...xs)+Math.max(...xs))/2;s+=tx(X(m),Z(z0+Hf*.45),r.name,10.5,'middle','fill="#444"')}
  // slab above (to next floor)
  if(i<FL.length-1){const nb=baseOf(i+1),sl=Math.max(.15,nb-(z0+Hf));const below=f.items.filter(isStairI);let holes=below.map(it=>{const pts=stairShapeD(it).pts.map(([a,c])=>toWorldID(it,a,c)),os=pts.map(p=>ax?p[0]:p[1]),xs=pts.map(p=>ax?p[1]:p[0]);return cut.c>=Math.min(...os)&&cut.c<=Math.max(...os)?[Math.min(...xs),Math.max(...xs)]:null}).filter(Boolean);
   const spans=crossSpans(FL[i+1]);for(const[s0,s1]of spans){let cur=s0;for(const[h0,h1]of holes.sort((p,q)=>p[0]-q[0])){if(h1<=cur||h0>=s1)continue;if(h0>cur)s+=box(X(cur),Z(nb),(h0-cur)*u,sl*u,'conc',1.2);cur=Math.max(cur,h1)}if(cur<s1)s+=box(X(cur),Z(nb),(s1-cur)*u,sl*u,'conc',1.2)}
   // stairs cut by the section
   for(const it of below){const n=stairInfoD(nb-z0).n,rise=(nb-z0)/n,pts=stairShapeD(it).pts.map(([a,c])=>toWorldID(it,a,c)),os=pts.map(p=>ax?p[0]:p[1]),xs=pts.map(p=>ax?p[1]:p[0]);if(cut.c<Math.min(...os)-.05||cut.c>Math.max(...os)+.05)continue;const lo=Math.min(...xs),hi=Math.max(...xs),run=(hi-lo)/Math.max(1,(it.type==='stairs'?n:Math.ceil(n/2)));let d=`M${f2(X(lo))} ${f2(Z(z0))}`;const steps=it.type==='stairs'?n:Math.ceil(n/2);for(let k=0;k<steps;k++)d+=` V${f2(Z(z0+rise*(k+1)))} H${f2(X(Math.min(hi,lo+run*(k+1))))}`;s+=`<path d="${d}" fill="none" stroke="#111" stroke-width="1.3"/>`+ln(X(lo),Z(z0),X(hi),Z(z0+rise*steps),.7)+ln(X(hi),Z(z0+rise*steps)-.9*u,X(hi),Z(z0+rise*steps),.8)}}
 });
 // roof: every roof piece the cut passes through
 if(!apt)for(const rr of roofRectsD()){const os=ax?[rr.x0,rr.x1]:[rr.y0,rr.y1];if(cut.c<os[0]||cut.c>os[1])continue;const yTop=baseOf(rr.level)+topH(FL[rr.level]),c0=(ax?rr.y0:rr.x0)+.215,c1=(ax?rr.y1:rr.x1)-.215,cc=(c0+c1)/2,hf=(c1-c0)/2+.215,along=ax?rr.h>rr.w:rr.w>rr.h;s+=box(X(c0),Z(yTop+.2),(c1-c0)*u,.2*u,'conc',1.2);
  if(ro.type==='flat'){s+=box(X(c0+.25),Z(yTop+.45),(c1-c0-.5)*u,.25*u,'ins',.8)+box(X(c0),Z(yTop+.85),.25*u,.65*u,'brick')+box(X(c1-.25),Z(yTop+.85),.25*u,.65*u,'brick')}
  else if(along){const yE=yTop+.2,hh=Math.min(rr.w,rr.h)/2*tn,k=.3;s+=poly([[c0-o,yE+hh],[c1+o,yE+hh],[c1+o,yE+hh-k],[c0-o,yE+hh-k]].map(([a,b])=>[X(a),Z(b)]),'wood')+box(X(c0),Z(yTop+.2+.2),(c1-c0)*u,.2*u,'ins',.6)}
  else{const yE=yTop+.2,k=.3/Math.cos(ro.pitch*D2R),pts=[[c0-o,yE-o*tn],[cc,yE+hf*tn],[c1+o,yE-o*tn],[c1+o,yE-o*tn-k],[cc,yE+hf*tn-k],[c0-o,yE-o*tn-k]];s+=poly(pts.map(([a,b])=>[X(a),Z(b)]),'wood')+box(X(c0),Z(yTop+.2+.2),(c1-c0)*u,.2*u,'ins',.6)+tx(X(cc),Z(yTop+.2+hf*tn*.45),L('Дээврийн хөндий','Roof space'),10.5,'middle','fill="#555"')}}
 // levels and dims
 const lx=X(a1+o+1)+16;s+=lvl(lx,Z(0),'±0.000');FL.forEach((f,i)=>{if(i)s+=lvl(lx,Z(baseOf(i)),lvS(baseOf(i)))});s+=lvl(lx,Z(H),lvS(H));if(!apt&&ro.type!=='flat'&&tb)s+=lvl(lx,Z(H+.2+half*tn),lvS(H+.2+half*tn)+L(' нуруу',' ridge'));s+=lvl(lx,Z(gz),lvS(gz));if(!apt)s+=lvl(lx,Z(-(T.plinth+D)),lvS(-(T.plinth+D)));
 s+=chainV([0,...FL.map((_,i)=>baseOf(i)),H],X(a0-o-1)-18,Z);
 s+=chainH([a0,a1,...ground.map(g=>g.p)],Z(-(T.plinth+D))+40,X);
 // build-up notes
 let ny=150;const nx=1140;s+=tx(nx,ny-24,L('Бүтэц','Build-ups'),14,'start','font-weight="700"');
 const blk=(title,lines)=>{s+=tx(nx,ny,title,11.5,'start','font-weight="700"');ny+=16;for(const l of lines){s+=tx(nx+6,ny,'– '+l,10);ny+=14}ny+=10};
 if(!apt)blk(L('Гадна хана','Exterior wall'),T.layers.map(l=>l[0]+' '+l[1]));
 blk(L('Давхар хоорондын хучилт','Floor slab'),[L('Шалны өнгөлгөө','Floor finish'),L('Цутгалга 50','Screed 50'),L('Дуу тусгаарлах 30','Sound insulation 30'),L('Төмөр бетон хавтан 200','RC slab 200')]);
 if(!apt)blk(L('Дээвэр','Roof'),(ro.type==='flat'?T.flatLayers:T.roofLayers).slice(0,7));
 if(!apt)blk(L('Суурь','Foundation'),[L('Туузан суурь C20/25','Strip footing C20/25')+' '+MM(T.footW)+'×'+MM(T.footH),L('Суурийн хана','Foundation wall')+' '+MM(T.fwall),L('Гүн','Depth')+' '+T.depth.toFixed(2)+' m']);
 return s}

  return buildSheetInner(key);
}

export function svgPng(svg: string): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = 2800; c.height = 1980; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 2800, 1980); x.drawImage(img, 0, 0, 2800, 1980); res(c.toDataURL('image/png')); };
    img.onerror = rej;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
