// @ts-nocheck
/* Technical drawing sheets (SVG), ported from the single-file planner. Pure functions of the project. */
import type { Project } from './types';
import { D2R, lvS, wallBounds } from './geometry';
import { baseOf as baseOfP, opTypes as opTypesP, stairInfo } from './project';
import { getLang, t } from './i18n';

export const SHEET_KEYS = ['found', 'wall', 'roof', 'roofd', 'open'] as const;
export type SheetKey = typeof SHEET_KEYS[number];
export function sheetList(): [SheetKey, string, string][] {
  return [['found', t('sheetFound'), 'A-01'], ['wall', t('sheetWall'), 'A-02'], ['roof', t('sheetRoof'), 'A-03'], ['roofd', t('sheetRoofD'), 'A-04'], ['open', t('sheetOpen'), 'A-05']];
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
const SHEETS=sheetList();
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
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 990" width="1400" height="990" font-family="Inter,Arial,Helvetica,sans-serif" fill="#111">${svgDefs()}<rect width="1400" height="990" fill="#fff"/><rect x="20" y="20" width="1360" height="950" fill="none" stroke="#111" stroke-width="2"/>${body}<g transform="translate(940,860)"><rect width="440" height="110" fill="#fff" stroke="#111" stroke-width="1.5"/>${ln(0,40,440,40)}${ln(0,75,440,75)}${ln(300,40,300,110)}${tx(12,27,state.name,18,'start','font-weight="700"')}${tx(12,63,title,15,'start','font-weight="600"')}${tx(312,54,'SHEET',10,'start','fill="#666"')}${tx(312,69,no,15,'start','font-weight="700"')}${tx(12,98,'A3 · scales as noted · '+ds,11)}${tx(312,89,'DRAWN WITH',10,'start','fill="#666"')}${tx(312,103,'GerPrint',12,'start','font-weight="600"')}</g>${tx(40,955,'Indicative details from the plan — check with a licensed engineer before permits or construction. mm unless noted, levels in m.',11,'start','fill="#555"')}</svg>`}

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

function buildSheetInner(k){const[, n,no]=SHEETS.find(x=>x[0]===k);const body=k==='found'?shFound():k==='wall'?shWall():k==='roof'?shRoof():k==='roofd'?shRoofD():shOpen();return frame(no,n,body)}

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
