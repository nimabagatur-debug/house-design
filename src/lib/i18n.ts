import type { Lang } from './types';

// [Mongolian, English]
const D = {
  // general
  appTagline: ['Гэрийн төлөвлөгч', 'House planner'],
  newProject: ['Шинэ төсөл', 'New project'],
  startNew: ['Шинэ төсөл эхлүүлэх', 'Start a new project'],
  fromTemplate: ['Загвараас сонгох', 'Choose a template'],
  heroTitle: ['Байшингаа өөрөө төлөвлө', 'Plan your house yourself'],
  heroText: ['Зураг зурж, 3D-ээр орж үзээд, төсвөө ₮-өөр тооцоол. Суурь, хана, дээврийн техникийн зураг автоматаар гарна. Үнэгүй.', 'Draw the plan, walk through it in 3D and estimate the cost in ₮. Foundation, wall and roof drawings are made for you. Free.'],
  step1: ['Зурах', 'Draw'], step1d: ['Өрөөгөө чирж зурна. Хана, хаалга, цонх.', 'Drag rooms; add walls, doors and windows.'],
  step2: ['Тохижуулах', 'Furnish'], step2d: ['Тавилга нэмж, 3D-ээр орж үзнэ.', 'Add furniture and walk through in 3D.'],
  step3: ['Тооцох', 'Estimate'], step3d: ['Төсөв ₮-өөр, техникийн зураг PDF-ээр.', 'Cost in ₮, technical drawings as PDF.'],
  templates: ['Бэлэн загварууд', 'Templates'],
  recent: ['Сүүлийн төслүүд', 'Recent projects'],
  noRecent: ['Одоохондоо төсөл алга. Шинээр эхлүүлээрэй.', 'No projects yet. Start a new one.'],
  blankPlan: ['Хоосон төлөвлөгөө', 'Blank plan'],
  blankPlanD: ['Эхнээс нь зурах', 'Start from scratch'],
  samplePlan: ['Жишээ орон сууц', 'Sample apartment'],
  samplePlanD: ['9×7 · 5 өрөө · тавилгатай', '9×7 · 5 rooms · furnished'],
  open: ['Нээх', 'Open'], delete: ['Устгах', 'Delete'],
  edited: ['засварласан', 'edited'],
  conceptual: ['Үзэл баримтлалын төлөвлөгөө. Барихын өмнө мэргэжлийн архитектор, инженерээр хянуулна уу.', 'Conceptual plans only. Have them reviewed by a licensed architect and structural engineer before construction.'],
  login: ['Нэвтрэх', 'Sign in'], logout: ['Гарах', 'Sign out'],
  localOnly: ['Төслүүд энэ хөтөч дээр хадгалагдана', 'Projects are saved in this browser'],
  cloudOn: ['Үүлэнд хадгалагдана', 'Saved to the cloud'],
  saved: ['Хадгалагдсан', 'Saved'], saving: ['Хадгалж байна…', 'Saving…'], saveError: ['Хадгалж чадсангүй', 'Could not save'],
  // auth
  loginTitle: ['GerPrint-д нэвтрэх', 'Sign in to GerPrint'],
  loginText: ['Имэйл хаягаа оруулбал нэвтрэх холбоос илгээнэ. Төслүүд тань бүх төхөөрөмж дээр нээгдэнэ.', 'Enter your email and we will send a sign-in link. Your projects will open on every device.'],
  email: ['Имэйл', 'Email'], sendLink: ['Холбоос илгээх', 'Send link'],
  linkSent: ['Имэйлээ шалгаад холбоос дээр дарна уу.', 'Check your email and click the link.'],
  noSupabase: ['Үүлэн хадгалалт тохируулаагүй байна. Төслүүд энэ хөтөч дээр хадгалагдана.', 'Cloud saving is not set up. Projects are saved in this browser.'],
  back: ['Буцах', 'Back'],
  // editor tools
  tSelect: ['Сонгох', 'Select'], tWall: ['Хана', 'Wall'], tRoom: ['Өрөө', 'Room'], tDoor: ['Хаалга', 'Door'], tWindow: ['Цонх', 'Window'], tPan: ['Гүйлгэх', 'Pan'],
  undo: ['Буцаах', 'Undo'], redo: ['Дахих', 'Redo'],
  v2d: ['2D', '2D'], v3d: ['3D', '3D'], vCost: ['Төсөв', 'Cost'], vDraw: ['Зураг', 'Drawings'], vSpec: ['Үзүүлэлт', 'Specs'], vSite: ['Хашаа', 'Plot'],
  file: ['Файл', 'File'], exportJson: ['Төсөл татах (.json)', 'Download project (.json)'], importJson: ['Төсөл нээх (.json)', 'Open project (.json)'],
  exportPng: ['Зургийг PNG-ээр', 'Plan as PNG'], home: ['Нүүр хуудас', 'Home'],
  hSelect: ['Дарж сонгоно · чирж зөөнө · Del устгана · Q/E эргүүлнэ · хоосон газар чирж гүйлгэнэ', 'Click to select · drag to move · Del deletes · Q/E rotate · drag empty space to pan'],
  hWall: ['Дарж хана эхлүүлнэ, булан бүрт дарна · давхар дарж эсвэл Esc дуусгана · Shift 45°', 'Click to start a wall, click each corner · double-click or Esc to finish · Shift locks 45°'],
  hRoom: ['Тэгш өнцөгт чирж хана бүхий өрөө үүсгэнэ', 'Drag a rectangle to create a room with walls'],
  hDoor: ['Хана дээр дарж хаалга нэмнэ', 'Click a wall to add a door'], hWindow: ['Хана дээр дарж цонх нэмнэ', 'Click a wall to add a window'],
  hPan: ['Чирж харагдацыг зөөнө', 'Drag to move the view'],
  hPlace: ['Зураг дээр дарж байрлуулна · Q/E эргүүлнэ · Shift олон удаа · Esc болих', 'Click on the plan to place · Q/E rotate · Shift places several · Esc cancels'],
  // panels
  furniture: ['Тавилга', 'Furniture'], floors: ['Давхар', 'Floors'], settings: ['Тохиргоо', 'Settings'],
  search: ['Хайх', 'Search'], all: ['Бүгд', 'All'],
  addFloor: ['Давхар нэмэх', 'Add floor'], floorHeight: ['Давхрын өндөр', 'Floor height'], name: ['Нэр', 'Name'],
  deleteFloor: ['Давхар устгах', 'Delete floor'], level: ['Түвшин', 'Level'],
  roof: ['Дээвэр', 'Roof'], roofType: ['Төрөл', 'Type'], pitch: ['Налуу', 'Pitch'], overhang: ['Цухуйлт', 'Overhang'], colour: ['Өнгө', 'Colour'], showRoof: ['3D-д дээвэр харуулах', 'Show roof in 3D'],
  gable: ['Хоёр налуу', 'Gable'], hip: ['Дөрвөн налуу', 'Hip'], flat: ['Хавтгай', 'Flat'],
  newWalls: ['Шинэ хана', 'New walls'], thickness: ['Зузаан', 'Thickness'], height: ['Өндөр', 'Height'],
  display: ['Харагдац', 'Display'], showGrid: ['Тор харуулах', 'Show grid'], snap: ['5 см-ээр тааруулах', 'Snap to 5 cm'], showDims: ['Хананы урт', 'Wall lengths'], showTags: ['Хаалга, цонхны тэмдэглэгээ', 'Door/window tags'],
  theme: ['Өнгөний горим', 'Theme'], light: ['Цайвар', 'Light'], dark: ['Бараан', 'Dark'],
  nothingSel: ['Юу ч сонгоогүй — зураг дээрх зүйлээ дарж засна', 'Nothing selected — click anything on the plan to edit it'],
  floorArea: ['м² талбай', 'm² floor area'], rooms: ['өрөө', 'rooms'], doorsWindows: ['хаалга / цонх', 'doors / windows'], items: ['тавилга', 'items'],
  size: ['Хэмжээ', 'Size'], width: ['Өргөн', 'Width'], depth: ['Гүн', 'Depth'], rotation: ['Эргэлт', 'Rotation'], elevation: ['Шалнаас', 'Elevation'],
  rotate90: ['90° эргүүлэх', 'Rotate 90°'], duplicate: ['Хуулах', 'Duplicate'],
  wall: ['Хана', 'Wall'], length: ['Урт', 'Length'], deleteWall: ['Хана устгах', 'Delete wall'],
  door: ['Хаалга', 'Door'], window: ['Цонх', 'Window'], sill: ['Тавцан', 'Sill'], flipHinge: ['Нугасыг солих', 'Flip hinge'], flipSwing: ['Нээгдэх талыг солих', 'Flip swing'],
  room: ['Өрөө', 'Room'], area: ['м² талбай', 'm² area'], perimeter: ['м периметр', 'm perimeter'], floorFinish: ['Шалны өнгөлгөө', 'Floor finish'], custom: ['Өөр', 'Custom'], deleteRoom: ['Өрөө устгах (хана үлдэнэ)', 'Delete room (keep walls)'],
  stairShape: ['Хэлбэр', 'Shape'], straight: ['Шулуун', 'Straight'], lshape: ['Г хэлбэр', 'L-shaped'], fitFloor: ['Давхрын өндөрт тааруулах', 'Fit to floor height'],
  stairInfo: ['{n} гишгүүр × {r} мм, гишгүүрийн өргөн ≈280 мм. Дээд давхарт шатны нүх, хашлага автоматаар үүснэ.', '{n} risers × {r} mm, tread ≈280 mm. The floor above gets a stair opening and railing automatically.'],
  hintItem: ['Дугуйгаар эргүүлнэ, дөрвөлжингөөр хэмжээг өөрчилнө', 'Round handle rotates, square handle resizes'],
  hintWall: ['Цагаан цэгээр хэлбэр өөрчилнө · ханыг чирж зөөнө', 'Drag the white dots to reshape · drag the wall to move it'],
  hintOpening: ['Хананы дагуу чирж зөөнө · F эргүүлнэ', 'Drag it along the wall · F flips it'],
  // toasts
  floorAdded: ['{f} нэмэгдлээ — хана, өрөө, цонх доод давхраас хуулагдсан', '{f} added — walls, rooms and windows copied from below'],
  stairsPlaced: ['{f} нэмэгдлээ · шат автоматаар байрлалаа: {b}, {r}', '{f} added · stairs placed automatically: {b}, {r}'],
  stairsOverlap: [' — тавилгатай давхцаж байна, зөөнө үү', ' — they overlap furniture, move it'],
  stairsNoSpace: ['{f} нэмэгдлээ · {b}-д шатны сул зай олдсонгүй — {r}-д байрлуулсан, зөөнө үү', '{f} added · no free space for stairs on {b} — placed in {r}, please move them'],
  clickWall: ['Хана дээр дарна уу', 'Click on a wall'], wallShort: ['Хана хэт богино байна', 'This wall is too short'],
  imported: ['Төсөл нээгдлээ', 'Project opened'], badFile: ['Энэ файл GerPrint төсөл биш байна', 'That file is not a GerPrint project'],
  deleted: ['Устгагдлаа — Ctrl+Z буцаана', 'Deleted — Ctrl+Z to undo'],
  // 3D
  orbit: ['Эргэх', 'Orbit'], walk: ['Алхах', 'Walk'], fullWalls: ['Бүтэн хана', 'Full walls'], cutaway: ['Огтлол', 'Cutaway'],
  allFloors: ['Бүх давхар', 'All floors'], uptoFloor: ['Энэ давхар хүртэл', 'Up to this floor'], resetView: ['Харагдац сэргээх', 'Reset view'],
  hint3d: ['Чирж эргүүлнэ · баруун товчоор зөөнө · гүйлгэж томруулна', 'Drag to orbit · right-drag to pan · scroll to zoom'],
  hintWalk: ['Чирж эргэн харна · W A S D эсвэл сумаар алхана', 'Drag to look around · W A S D or arrow keys to walk'],
  loading3d: ['3D ачаалж байна…', 'Loading 3D…'],
  // cost
  costTotal: ['Нийт төсөв', 'Estimated total'], perM2: ['/ м²', '/ m²'],
  costSub: ['Зүйлс {a} + ажлын хөлс {l}% {b} + нөөц {c}% {d}', 'Items {a} + labour {l}% {b} + contingency {c}% {d}'],
  costNote: ['Тоо хэмжээг таны зургаас тооцсон. Нэгж үнэ нь жишээ — доор өөрийн үнээр солино уу. Энэ бол урьдчилсан тооцоо, барилгын компанийн үнийн санал биш.', 'Quantities come from your plan. Unit prices are samples — replace them with your own below. This is a preliminary estimate, not a contractor quotation.'],
  byFloor: ['Давхраар', 'By floor'], byRoom: ['Өрөөгөөр', 'By room'], byRoomNote: ['Шалны өнгөлгөө ба өрөөн доторх тавилга', 'Floor finish and furniture inside the room'],
  qtyCost: ['Тоо хэмжээ ба үнэ', 'Quantities and costs'], item: ['Зүйл', 'Item'], floor: ['Давхар', 'Floor'], quantity: ['Тоо хэмжээ', 'Quantity'], unitPrice: ['Нэгж үнэ', 'Unit price'], total: ['Нийт', 'Total'],
  subtotal: ['Дүн', 'Subtotal'], labour: ['Ажлын хөлс', 'Labour'], contingency: ['Нөөц', 'Contingency'],
  unitPrices: ['Нэгж үнэ', 'Unit prices'], resetPrices: ['Жишээ үнэ рүү буцаах', 'Reset to sample prices'],
  downloadCsv: ['Excel (CSV) татах', 'Download CSV'], copyTable: ['Хүснэгт хуулах', 'Copy table'], copied: ['Хуулагдлаа', 'Copied'],
  gStructure: ['Бүтэц', 'Structure'], gOpenings: ['Хаалга, цонх', 'Doors & windows'], gFinishes: ['Шалны өнгөлгөө', 'Floor finishes'], gFurniture: ['Тавилга, тоног', 'Furniture & fittings'],
  extWalls: ['Гадна хана', 'Exterior walls'], intWalls: ['Дотор хана', 'Interior walls'], foundation: ['Суурь (1-р давхрын талбай)', 'Foundation (ground floor area)'],
  floorSlab: ['Давхар хоорондын хучилт', 'Floor slab'], roofItem: ['Дээвэр', 'Roof'], doors: ['Хаалга', 'Doors'], windowsArea: ['Цонх (шилний талбай)', 'Windows (glazed area)'], customFloor: ['өөр өнгөлгөө', 'custom floor'],
  pcs: ['ш', 'pcs'],
  // drawings
  sheetFound: ['Суурь', 'Foundation'], sheetWall: ['Хананы зүсэлт', 'Wall section'], sheetRoof: ['Дээврийн төлөвлөгөө ба зүсэлт', 'Roof plan & section'], sheetRoofD: ['Дээврийн хийц ба зангилаа', 'Roof framing & details'], sheetOpen: ['Хаалга, цонхны хүснэгт', 'Doors & windows'],
  drawNote: ['Таны зургаас гаргасан жишиг зангилаа — инженерийн тооцоот зураг биш. Зөвшөөрөл, барилгын өмнө мэргэжлийн инженерээр хянуулна уу.', 'Standard indicative details built from your plan — not engineered drawings. Have a licensed engineer check them before permits or construction.'],
  png: ['Зураг (PNG)', 'Image (PNG)'], svg: ['SVG файл', 'SVG file'], printPdf: ['Хэвлэх / PDF', 'Print / PDF'], printHint: ['Хэвлэх цонхонд “PDF-ээр хадгалах”, A3 хэвтээ сонгоно уу', 'In the print window choose “Save as PDF”, A3 landscape'],
  footDepth: ['Суурийн гүн', 'Footing depth'], frostDepth: ['Хөлдөлтийн гүн', 'Frost depth'], footW: ['Суурийн өргөн', 'Footing width'], footH: ['Суурийн өндөр', 'Footing height'], fwall: ['Суурийн хана', 'Fdn. wall'], plinth: ['Цоколь', 'Plinth'], basement: ['Подвал', 'Basement'], baseH: ['Подвалын өндөр', 'Basement height'],
  footNote: ['Суурийн гүнийг газрын түвшнээс хэмжинэ. Тухайн газрын хөлдөлтийн гүнээс доош тавина.', 'Footing depth is measured from ground level. Set it below the frost depth for your site.'],
  wallLayers: ['Хананы үеүд, дотроос гадагш (нэр · мм · материал)', 'Wall layers, inside → outside (name · mm · material)'], addLayer: ['Үе нэмэх', 'Add layer'],
  roofLayersL: ['Дээврийн үеүд, дээрээс доош (мөр бүрт нэг)', 'Roof layers, top → bottom (one per line)'],
  rafter: ['Дам нурууны хэмжээ', 'Rafter size'], rafSp: ['Дам нурууны алхам', 'Rafter spacing'], sheetW: ['Хуудасны өргөн', 'Sheet width'],
  tagsNote: ['Ижил хэмжээтэй хаалга, цонх нэг тэмдэглэгээтэй. Хэмжээг 2D зурагт өөрчилнө.', 'Doors and windows of the same size share one tag. Change sizes in the 2D plan.'],
  // generic
  close: ['Хаах', 'Close'], fit: ['Багтаах', 'Fit'], cancel: ['Болих', 'Cancel'],
} as const;

export type Key = keyof typeof D;
let lang: Lang = 'mn';
export const setLang = (l: Lang) => { lang = l; };
export const getLang = () => lang;
/** Inline pair for strings used in one place: L('Монгол', 'English') */
export const L = (mn: string, en: string) => (lang === 'mn' ? mn : en);
export function t(k: Key, vars?: Record<string, string | number>): string {
  let s: string = D[k][lang === 'mn' ? 0 : 1];
  if (vars) for (const v in vars) s = s.replace(`{${v}}`, String(vars[v]));
  return s;
}
