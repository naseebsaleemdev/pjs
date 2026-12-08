import { useEffect, useState } from 'react';
import { Languages, Printer, X } from 'lucide-react';
import { resolveVehicleCarOptions } from '../data/carOptions';
import { AuctionSheetPanelMarks, Vehicle } from '../types/vehicle';
import { normalizeMultilinePlainText, normalizePlainText } from '../utils/textNormalize';

export type AuctionSheetLanguage = 'en' | 'ja';

const AUCTION_SHEET_LANG_KEY = 'pjs_auction_sheet_lang_v1';

export function getSavedAuctionSheetLanguage(): AuctionSheetLanguage {
  try {
    const saved = localStorage.getItem(AUCTION_SHEET_LANG_KEY);
    if (saved === 'ja' || saved === 'en') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function saveAuctionSheetLanguage(lang: AuctionSheetLanguage): void {
  try {
    localStorage.setItem(AUCTION_SHEET_LANG_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

const SHEET_LABELS: Record<
  AuctionSheetLanguage,
  {
    documentTitle: string;
    firstReg: string;
    modelName: string;
    modelType: string;
    exhaust: string;
    grade: string;
    chassisNumber: string;
    condition: string;
    exterior: string;
    interior: string;
    meter: string;
    mileage: string;
    fuel: string;
    steering: string;
    door: string;
    seat: string;
    shift: string;
    drive: string;
    aircon: string;
    bodyColor: string;
    colorNo: string;
    interiorColor: string;
    history: string;
    syaken: string;
    recycleFee: string;
    length: string;
    width: string;
    height: string;
    equipment: string;
    comment: string;
    diagramLabel: string;
    diagramAria: string;
  }
> = {
  en: {
    documentTitle: 'Vehicle Information Sheet',
    firstReg: 'First Reg.',
    modelName: 'Model Name',
    modelType: 'Model Type',
    exhaust: 'Exhaust',
    grade: 'Grade',
    chassisNumber: 'Chassis Number',
    condition: 'Condition',
    exterior: 'Exterior',
    interior: 'Interior',
    meter: 'Meter',
    mileage: 'Mileage',
    fuel: 'Fuel',
    steering: 'Steering',
    door: 'Door',
    seat: 'Seat',
    shift: 'Shift',
    drive: 'Drive',
    aircon: 'Aircon',
    bodyColor: 'Body Color',
    colorNo: 'Color No.',
    interiorColor: 'Interior',
    history: 'History',
    syaken: 'Syaken',
    recycleFee: 'Recycle Fee',
    length: 'Length',
    width: 'Width',
    height: 'Height',
    equipment: 'Equipment',
    comment: 'Comment',
    diagramLabel: 'Exterior Panel Inspection Diagram',
    diagramAria: 'Vehicle exterior body panel inspection map',
  },
  ja: {
    documentTitle: '車両情報シート',
    firstReg: '初度登録',
    modelName: '車名',
    modelType: '型式',
    exhaust: '排気量',
    grade: 'グレード',
    chassisNumber: '車台番号',
    condition: '評価点',
    exterior: '外装',
    interior: '内装',
    meter: 'メーター',
    mileage: '走行距離',
    fuel: '燃料',
    steering: 'ハンドル',
    door: 'ドア',
    seat: '定員',
    shift: 'シフト',
    drive: '駆動',
    aircon: 'エアコン',
    bodyColor: '外装色',
    colorNo: 'カラーNo.',
    interiorColor: '内装色',
    history: '車歴',
    syaken: '車検',
    recycleFee: 'リサイクル料',
    length: '全長',
    width: '全幅',
    height: '全高',
    equipment: '装備',
    comment: 'コメント',
    diagramLabel: '車両展開図・外装状態',
    diagramAria: '車両外装パネル展開図・状態記号マップ',
  },
};

const EQUIPMENT_JA_MAP: Record<string, string> = {
  ACC: 'アダプティブクルーズコントロール (ACC)',
  'Air Conditioner': 'エアコン (AC)',
  'Audio Player': 'オーディオ',
  'Both Power Slide Door': '両側パワースライドドア',
  Cooler: 'クールボックス',
  'Cruise Control': 'クルーズコントロール',
  'Double Air Conditioner': 'ダブルエアコン (AAC)',
  'Left Side Power Slide Door': '左側パワースライドドア',
  'Navigation System': '純正ナビ',
  'Paddle Shift': 'パドルシフト',
  'Power Back Door': 'パワーバックドア',
  'Power Seat': 'パワーシート',
  'Power Steering': 'パワーステアリング (PS)',
  'Power Window All': '全席パワーウィンドウ (PW)',
  'Power Window Driver': '運転席パワーウィンドウ',
  'Power Window Front': '前席パワーウィンドウ',
  'Push Start': 'プッシュスタート',
  'Steering Switch': 'ステアリングスイッチ',
  'Aero Front': 'フロントエアロ',
  'Aero Rear': 'リアエアロ',
  'Aero Side': 'サイドステップ・エアロ',
  'Alloy Wheels': 'アルミホイール (AW)',
  'Grill Guard': 'グリルガード',
  'Rear Spoiler': 'リアスポイラー',
  'Wood Combination Steering': 'ウッドコンビハンドル',
  'Carrier Base': 'キャリアベース',
  'Roof Box': 'ルーフボックス',
  'Roof Carrier': 'ルーフキャリア',
  'Roof Rails': 'ルーフレール',
  'Sun Roof': 'サンルーフ (SR)',
  'Double Sun Roof': 'ツインサンルーフ',
  'Glass Roof': 'ガラスルーフ',
  'Fog Light': 'フォグランプ',
  'HID Light': 'HIDヘッドライト',
  'LED Light': 'LEDヘッドライト',
  'High Roof': 'ハイルーフ',
  'New Shape': '現行型モデル',
  'Slide Glass': 'スライドガラス',
  ABS: 'ABS',
  'Air Bag': 'エアバッグ (AB)',
  'Around View Monitor': 'アラウンドビューモニター (360°)',
  'Back Camera': 'バックカメラ',
  'Front Camera': 'フロントカメラ',
  'Side Camera': 'サイドカメラ',
  'Corner Sensor': 'コーナーセンサー',
  ESC: '横滑り防止装置 (ESC)',
  'Auto Door': 'オートドア',
  'Back Tire': '背面スペアタイヤ',
  'Just Low': 'ジャストロー',
  'Half Leather Seat': 'ハーフレザーシート',
  'Leather Seat': '本革シート',
  'Same Tire': '前後同径タイヤ',
  'Side Lift Up Seat': 'サイドリフトアップシート',
  Sloper: 'スローパー',
};

const COLOR_JA_MAP: Record<string, string> = {
  PEARL: 'パール',
  'PEARL WHITE': 'パールホワイト',
  WHITE: 'ホワイト',
  BLACK: 'ブラック',
  SILVER: 'シルバー',
  GRAY: 'グレー',
  GREY: 'グレー',
  'DARK GRAY': 'ダークグレー',
  'DARK GREY': 'ダークグレー',
  CHARCOAL: 'チャコール',
  RED: 'レッド',
  WINE: 'ワインレッド',
  BURGUNDY: 'バーガンディ',
  BLUE: 'ブルー',
  'DARK BLUE': 'ダークブルー',
  NAVY: 'ネイビー',
  GREEN: 'グリーン',
  'DARK GREEN': 'ダークグリーン',
  BROWN: 'ブラウン',
  BEIGE: 'ベージュ',
  GOLD: 'ゴールド',
  ORANGE: 'オレンジ',
  YELLOW: 'イエロー',
  TAN: 'タン',
  IVORY: 'アイボリー',
};

function translateColorValue(raw: string, lang: AuctionSheetLanguage): string {
  const clean = normalizePlainText(raw);
  if (!clean) return '-';
  if (lang === 'en') return clean.toUpperCase();
  const key = clean.toUpperCase();
  return COLOR_JA_MAP[key] || clean.toUpperCase();
}

function formatTransmissionShort(
  trans: Vehicle['transmission'],
  lang: AuctionSheetLanguage
): string {
  if (lang === 'ja') {
    switch (trans) {
      case 'Automatic':
        return 'FAT';
      case 'CVT':
        return 'CVT';
      case 'Manual':
        return 'MT';
    }
  }
  switch (trans) {
    case 'Automatic':
      return 'AT';
    case 'CVT':
      return 'CVT';
    case 'Manual':
      return 'MT';
  }
}

function formatFuelSheet(
  fuel: Vehicle['fuel'],
  lang: AuctionSheetLanguage
): string {
  if (lang === 'ja') {
    switch (fuel) {
      case 'Hybrid':
        return 'ハイブリッド';
      case 'Diesel':
        return 'ディーゼル';
      case 'Electric':
        return '電気 (EV)';
      case 'Petrol':
      case 'Gasoline':
        return 'ガソリン';
    }
  }
  switch (fuel) {
    case 'Hybrid':
      return 'HYBRID(PETROL)';
    case 'Diesel':
      return 'DIESEL';
    case 'Electric':
      return 'ELECTRIC';
    case 'Petrol':
    case 'Gasoline':
      return 'PETROL';
  }
}

function formatSteeringSheet(
  steering: Vehicle['steering'],
  lang: AuctionSheetLanguage
): string {
  if (lang === 'ja') {
    return steering === 'RHD' ? '右 (RHD)' : '左 (LHD)';
  }
  return steering;
}

function formatHistorySheet(
  history: string | undefined,
  lang: AuctionSheetLanguage
): string {
  const clean = normalizePlainText(history) || 'Private';
  if (lang === 'en') return clean;
  switch (clean.toLowerCase()) {
    case 'private':
      return '自家用';
    case 'commercial':
      return '事業用';
    case 'rental':
      return 'レンタカー';
    case 'demo':
      return '展示試乗車';
    default:
      return clean;
  }
}

function formatMeterNote(
  note: string | undefined,
  lang: AuctionSheetLanguage
): string {
  const clean = normalizePlainText(note) || 'OK';
  if (lang === 'en') return clean;
  if (clean.toUpperCase() === 'OK') return '実走行';
  return clean;
}

function deriveModelType(vehicle: Vehicle): string {
  const customType = normalizePlainText(vehicle.auctionSheet?.modelType);
  if (customType) {
    return customType.toUpperCase();
  }
  const prefix = normalizePlainText(vehicle.chassisCode).split('-')[0]?.trim();
  return prefix
    ? prefix.toUpperCase()
    : normalizePlainText(vehicle.make).slice(0, 4).toUpperCase();
}

function deriveAirconCode(
  vehicle: Vehicle,
  equippedSet: Set<string>,
  lang: AuctionSheetLanguage
): string {
  const customAc = normalizePlainText(vehicle.auctionSheet?.airconCode);
  if (customAc) {
    return customAc.toUpperCase();
  }
  if (equippedSet.has('Double Air Conditioner')) {
    return lang === 'ja' ? 'Wエアコン' : 'DAC';
  }
  if (equippedSet.has('Air Conditioner')) {
    return lang === 'ja' ? 'AAC' : 'AC';
  }
  return '-';
}

function deriveEquipmentLine(
  vehicle: Vehicle,
  lang: AuctionSheetLanguage
): string {
  const { equippedSet, customHighlights } = resolveVehicleCarOptions(
    (vehicle.features || []).map((f) => normalizePlainText(f)).filter(Boolean)
  );
  const allNames = [...Array.from(equippedSet), ...customHighlights];
  if (lang === 'ja') {
    if (allNames.length === 0) {
      return 'パワーステアリング (PS)、ABS、エアバッグ (AB)';
    }
    return allNames
      .map((name) => EQUIPMENT_JA_MAP[name] || name)
      .join('、');
  }
  return allNames.length > 0 ? allNames.join(', ') : 'Power Steering, ABS, Air Bag';
}

function UnfoldedBodyDiagramSvg({
  marks,
  compact = false,
  ariaLabel = 'Vehicle exterior body panel inspection map',
}: {
  marks?: AuctionSheetPanelMarks;
  compact?: boolean;
  ariaLabel?: string;
}) {
  const safeMarks = marks || {};
  const badgeFont = compact ? 11 : 10;

  return (
    <svg
      viewBox="0 0 260 155"
      className="w-full h-auto block select-none"
      role="img"
      aria-label={ariaLabel}
    >
      <g
        fill="none"
        stroke="#475569"
        strokeWidth={compact ? 2.2 : 1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* Top/Unfolded Side Profile Left (Driver/Left Side) */}
        <path d="M55 44 L86 24 L172 24 L204 44" />
        <line x1="128" y1="24" x2="128" y2="44" />
        {/* Top Side Wheel Arches */}
        <path d="M55 44 A14 14 0 0 1 83 44" fill="#FFFFFF" />
        <path d="M174 44 A14 14 0 0 1 202 44" fill="#FFFFFF" />
        <circle cx="69" cy="44" r="10" />
        <circle cx="188" cy="44" r="10" />

        {/* Center Top-Down Body Shell */}
        <path d="M20 60 Q28 45 48 44 L212 44 Q234 45 240 60 L240 96 Q234 111 212 112 L48 112 Q28 111 20 96 Z" />
        {/* Hood & Windshield */}
        <path d="M46 46 L76 48 L76 108 L46 110" />
        <path d="M76 50 L96 54 L96 102 L76 106 Z" />
        {/* Roof & Rear Glass */}
        <rect x="96" y="54" width="76" height="48" />
        <path d="M172 54 L196 50 L196 106 L172 102 Z" />
        <path d="M196 48 L218 46 L218 110 L196 108" />

        {/* Bottom Unfolded Side Profile (Right Side) */}
        <path d="M55 112 L86 132 L172 132 L204 112" />
        <line x1="128" y1="112" x2="128" y2="132" />
        <path d="M55 112 A14 14 0 0 0 83 112" fill="#FFFFFF" />
        <path d="M174 112 A14 14 0 0 0 202 112" fill="#FFFFFF" />
        <circle cx="69" cy="112" r="10" />
        <circle cx="188" cy="112" r="10" />
      </g>

      {/* Optional Inspection Panel Codes in Red */}
      <g
        fill="#DC2626"
        fontFamily="monospace"
        fontWeight="700"
        fontSize={badgeFont}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {safeMarks.frontBumper && <text x="33" y="78">{safeMarks.frontBumper}</text>}
        {safeMarks.hood && <text x="61" y="78">{safeMarks.hood}</text>}
        {safeMarks.windshield && <text x="86" y="78">{safeMarks.windshield}</text>}
        {safeMarks.roof && <text x="134" y="78">{safeMarks.roof}</text>}
        {safeMarks.rearTrunk && <text x="208" y="78">{safeMarks.rearTrunk}</text>}
        {safeMarks.leftFront && <text x="108" y="34">{safeMarks.leftFront}</text>}
        {safeMarks.leftRear && <text x="150" y="34">{safeMarks.leftRear}</text>}
        {safeMarks.rightFront && <text x="108" y="122">{safeMarks.rightFront}</text>}
        {safeMarks.rightRear && <text x="150" y="122">{safeMarks.rightRear}</text>}
      </g>
    </svg>
  );
}

export function AuctionSheetLanguageToggle({
  language,
  onChange,
}: {
  language: AuctionSheetLanguage;
  onChange: (lang: AuctionSheetLanguage) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Auction Sheet Language"
      className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-md print:hidden"
    >
      <span className="pl-1.5 pr-1 text-slate-500" aria-hidden="true">
        <Languages className="w-3.5 h-3.5" />
      </span>
      <button
        type="button"
        onClick={() => onChange('en')}
        aria-pressed={language === 'en'}
        className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
          language === 'en'
            ? 'bg-white text-slate-950 shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        English
      </button>
      <button
        type="button"
        onClick={() => onChange('ja')}
        aria-pressed={language === 'ja'}
        className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
          language === 'ja'
            ? 'bg-[#B91C1C] text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        日本語
      </button>
    </div>
  );
}

export function VehicleInformationSheetDocument({
  vehicle,
  language,
  onChangeLanguage,
  showLanguageToggle = true,
}: {
  vehicle: Vehicle;
  language?: AuctionSheetLanguage;
  onChangeLanguage?: (lang: AuctionSheetLanguage) => void;
  showLanguageToggle?: boolean;
}) {
  const [internalLang, setInternalLang] = useState<AuctionSheetLanguage>(
    getSavedAuctionSheetLanguage
  );
  const lang = language ?? internalLang;
  const labels = SHEET_LABELS[lang];

  const handleSetLanguage = (nextLang: AuctionSheetLanguage) => {
    if (onChangeLanguage) {
      onChangeLanguage(nextLang);
    } else {
      setInternalLang(nextLang);
    }
    saveAuctionSheetLanguage(nextLang);
  };

  const { equippedSet } = resolveVehicleCarOptions(
    (vehicle.features || []).map((f) => normalizePlainText(f)).filter(Boolean)
  );
  const sheet = vehicle.auctionSheet || {};
  const modelType = deriveModelType(vehicle);
  const airconCode = deriveAirconCode(vehicle, equippedSet, lang);
  const equipmentText = deriveEquipmentLine(vehicle, lang);
  const rawComment =
    normalizeMultilinePlainText(sheet.comments) ||
    normalizeMultilinePlainText(vehicle.inspectorNote);
  const commentText = rawComment
    ? rawComment
    : lang === 'ja'
      ? '輸出前ヤードにて外装・内装および機関良好を確認済みです。'
      : 'Clean Japanese export condition verified at yard.';
  const dimsText =
    sheet.lengthCm || sheet.widthCm || sheet.heightCm
      ? {
          l: sheet.lengthCm ? `${sheet.lengthCm}` : '-',
          w: sheet.widthCm ? `${sheet.widthCm}` : '-',
          h: sheet.heightCm ? `${sheet.heightCm}` : '-',
        }
      : { l: '-', w: '-', h: '-' };

  return (
    <div className="bg-white text-slate-900 select-text">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="hidden sm:block w-28" aria-hidden="true" />
        <h2 className="flex-1 text-center font-serif text-xl sm:text-2xl font-medium text-slate-900 tracking-tight">
          {labels.documentTitle}
        </h2>
        <div className="sm:w-28 flex justify-end">
          {showLanguageToggle && (
            <AuctionSheetLanguageToggle
              language={lang}
              onChange={handleSetLanguage}
            />
          )}
        </div>
      </div>

      {/* Top Specification Grid + Condition Block */}
      <div className="grid grid-cols-12 gap-2.5">
        {/* Left Main Block */}
        <div className="col-span-12 sm:col-span-9 border border-slate-700 text-center text-[11px]">
          {/* Row 1 */}
          <div className="grid grid-cols-12 border-b border-slate-700">
            <div className="col-span-3 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                {labels.firstReg}
              </div>
              <div className="flex-1 flex flex-col justify-center py-1.5 font-sans font-bold text-[#DC2626] text-sm sm:text-base leading-tight tabular-nums">
                <span>{lang === 'ja' ? `${vehicle.year}年` : vehicle.year}</span>
              </div>
            </div>
            <div className="col-span-4 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                {labels.modelName}
              </div>
              <div className="flex-1 flex items-center justify-center p-1 font-sans font-bold text-[#DC2626] text-xs sm:text-sm uppercase break-words">
                {normalizePlainText(vehicle.make)} {normalizePlainText(vehicle.model)}
              </div>
            </div>
            <div className="col-span-3 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                {labels.modelType}
              </div>
              <div className="flex-1 flex items-center justify-center p-1 font-sans font-bold text-[#DC2626] text-xs sm:text-sm uppercase">
                {modelType}
              </div>
            </div>
            <div className="col-span-2 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                {labels.exhaust}
              </div>
              <div className="flex-1 flex items-center justify-center p-1 font-sans font-bold text-[#DC2626] text-xs sm:text-sm tabular-nums">
                {vehicle.engineCc > 0
                  ? lang === 'ja'
                    ? `${vehicle.engineCc}cc`
                    : vehicle.engineCc
                  : '-'}
              </div>
            </div>
          </div>

          {/* Row 2: Grade + Chassis Number */}
          <div className="grid grid-cols-12">
            <div className="col-span-5 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                {labels.grade}
              </div>
              <div className="flex-1 flex items-center justify-center p-1.5 font-sans font-bold text-[#DC2626] text-xs sm:text-sm uppercase">
                {normalizePlainText(vehicle.trim) || (lang === 'ja' ? '標準' : 'STANDARD')}
              </div>
            </div>
            <div className="col-span-7 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                {labels.chassisNumber}
              </div>
              <div className="flex-1 flex items-center justify-center p-1.5 font-mono font-bold text-[#DC2626] text-xs sm:text-sm uppercase">
                {normalizePlainText(vehicle.chassisCode)}
              </div>
            </div>
          </div>
        </div>

        {/* Right Condition Grade Block */}
        <div className="col-span-12 sm:col-span-3 border border-slate-700 grid grid-cols-2 text-center text-[11px]">
          <div className="border-r border-slate-700 flex flex-col">
            <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
              {labels.condition}
            </div>
            <div className="flex-1 flex items-center justify-center py-3 sm:py-0 font-sans font-bold text-[#DC2626] text-xl sm:text-2xl tabular-nums">
              {normalizePlainText(vehicle.auctionGrade) || '4.5'}
            </div>
          </div>
          <div className="flex flex-col">
            <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
              {labels.exterior}
            </div>
            <div className="flex-1 flex items-center justify-center font-sans font-bold text-[#DC2626] text-sm border-b border-slate-700 py-1">
              {normalizePlainText(vehicle.exteriorGrade) || 'A'}
            </div>
            <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
              {labels.interior}
            </div>
            <div className="flex-1 flex items-center justify-center font-sans font-bold text-[#DC2626] text-sm py-1">
              {normalizePlainText(vehicle.interiorGrade) || 'A'}
            </div>
          </div>
        </div>
      </div>

      {/* Middle Section: Specs Grid + History / Recycle / Dimensions */}
      <div className="grid grid-cols-12 gap-2.5 mt-2.5">
        <div className="col-span-12 sm:col-span-8 border border-slate-700 text-center text-[11px]">
          {/* Sub-row 1 */}
          <div className="grid grid-cols-12 border-b border-slate-700">
            <div className="col-span-2 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.meter}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-semibold text-[#DC2626] text-[10px]">
                {formatMeterNote(sheet.meterNote, lang)}
              </div>
            </div>
            <div className="col-span-3 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.mileage}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] tabular-nums">
                {vehicle.mileageKm.toLocaleString()} {lang === 'ja' ? 'km' : 'KM'}
              </div>
            </div>
            <div className="col-span-3 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.fuel}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] text-[10px] sm:text-xs">
                {formatFuelSheet(vehicle.fuel, lang)}
              </div>
            </div>
            <div className="col-span-2 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.steering}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] text-[10px]">
                {formatSteeringSheet(vehicle.steering, lang)}
              </div>
            </div>
            <div className="col-span-1 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.door}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] tabular-nums">
                {vehicle.doors}
              </div>
            </div>
            <div className="col-span-1 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.seat}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] tabular-nums">
                {vehicle.seats}
              </div>
            </div>
          </div>

          {/* Sub-row 2 */}
          <div className="grid grid-cols-12">
            <div className="col-span-1 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.shift}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626]">
                {formatTransmissionShort(vehicle.transmission, lang)}
              </div>
            </div>
            <div className="col-span-2 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.drive}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626]">
                {vehicle.drive}
              </div>
            </div>
            <div className="col-span-1 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.aircon}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] text-[10px]">
                {airconCode}
              </div>
            </div>
            <div className="col-span-4 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.bodyColor}
              </div>
              <div className="flex-1 flex items-center justify-center p-1 font-bold text-[#DC2626] uppercase text-[10px] sm:text-xs">
                {translateColorValue(vehicle.color || 'PEARL', lang)}
              </div>
            </div>
            <div className="col-span-2 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.colorNo}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-[#DC2626]">
                {sheet.colorNo || '-'}
              </div>
            </div>
            <div className="col-span-2 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.interiorColor}
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] uppercase text-[10px]">
                {sheet.interiorColor
                  ? translateColorValue(sheet.interiorColor, lang)
                  : '-'}
              </div>
            </div>
          </div>
        </div>

        {/* Right Block: History / Syaken / Recycle Fee / Dimensions */}
        <div className="col-span-12 sm:col-span-4 border border-slate-700 text-center text-[11px] flex flex-col">
          <div className="grid grid-cols-2 border-b border-slate-700">
            <div className="border-r border-slate-700">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.history}
              </div>
              <div className="py-1 font-bold text-[#DC2626] text-[10px]">
                {formatHistorySheet(sheet.history, lang)}
              </div>
            </div>
            <div>
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                {labels.syaken}
              </div>
              <div className="py-1 font-bold text-[#DC2626] text-[10px] tabular-nums">
                {sheet.syaken || '-'}
              </div>
            </div>
          </div>

          <div className="border-b border-slate-700">
            <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
              {labels.recycleFee}
            </div>
            <div className="py-1 font-bold text-[#DC2626] text-xs tabular-nums">
              {sheet.recycleFee || '-'}
            </div>
          </div>

          <div className="grid grid-cols-3 flex-1">
            <div className="border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[9px] font-medium">
                {labels.length}
              </div>
              <div className="flex-1 flex items-center justify-center py-0.5 font-mono font-bold text-[#DC2626] text-[10px] tabular-nums">
                {dimsText.l}
              </div>
            </div>
            <div className="border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[9px] font-medium">
                {labels.width}
              </div>
              <div className="flex-1 flex items-center justify-center py-0.5 font-mono font-bold text-[#DC2626] text-[10px] tabular-nums">
                {dimsText.w}
              </div>
            </div>
            <div className="flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[9px] font-medium">
                {labels.height}
              </div>
              <div className="flex-1 flex items-center justify-center py-0.5 font-mono font-bold text-[#DC2626] text-[10px] tabular-nums">
                {dimsText.h}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Equipment Box */}
      <div className="border border-slate-700 mt-2.5">
        <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-2 text-center text-[10px] font-medium text-slate-700">
          {labels.equipment}
        </div>
        <div className="p-2.5 text-xs font-semibold text-[#DC2626] leading-relaxed">
          {equipmentText}
        </div>
      </div>

      {/* Bottom: Comment Box + Unfolded Car Diagram */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mt-3 items-stretch">
        <div className="sm:col-span-6 border border-slate-700 flex flex-col">
          <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-2 text-center text-[10px] font-medium text-slate-700">
            {labels.comment}
          </div>
          <div className="p-3 text-xs text-[#DC2626] font-medium leading-relaxed whitespace-pre-line flex-1">
            {commentText}
          </div>
        </div>

        <div className="sm:col-span-6 border border-slate-200 rounded p-2 flex flex-col items-center justify-center bg-white">
          <span className="text-[10px] font-medium text-slate-500 mb-1">
            {labels.diagramLabel}
          </span>
          <UnfoldedBodyDiagramSvg
            marks={sheet.panelMarks}
            ariaLabel={labels.diagramAria}
          />
        </div>
      </div>
    </div>
  );
}

export function AuctionSheetThumbnail({
  vehicle,
  onClick,
}: {
  vehicle: Vehicle;
  onClick: () => void;
}) {
  const sheet = vehicle.auctionSheet;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex flex-col items-center border border-slate-300 hover:border-[#B91C1C] rounded-md bg-white p-1.5 shadow-xs transition-colors cursor-pointer text-left w-28"
      title="Click to open full Vehicle Information Sheet (English / 日本語)"
    >
      <div className="w-full border border-slate-600 text-[5px] leading-none text-slate-800">
        <div className="grid grid-cols-4 border-b border-slate-600">
          <div className="col-span-1 border-r border-slate-600 p-0.5 text-center font-bold text-[#DC2626]">
            {vehicle.year}
          </div>
          <div className="col-span-2 border-r border-slate-600 p-0.5 text-center font-bold text-[#DC2626] truncate uppercase">
            {vehicle.model}
          </div>
          <div className="col-span-1 p-0.5 text-center font-bold text-[#DC2626]">
            {vehicle.auctionGrade}
          </div>
        </div>
        <div className="grid grid-cols-2 border-b border-slate-600">
          <div className="border-r border-slate-600 p-0.5 text-center font-mono text-[#DC2626] truncate">
            {vehicle.chassisCode}
          </div>
          <div className="p-0.5 text-center text-[#DC2626] truncate">
            {vehicle.mileageKm.toLocaleString()} KM
          </div>
        </div>
        <div className="p-0.5 bg-white">
          <UnfoldedBodyDiagramSvg marks={sheet?.panelMarks} compact />
        </div>
      </div>
      <span className="mt-1 text-[10px] font-semibold text-slate-600 group-hover:text-[#B91C1C]">
        EN / 日本語 · Enlarge
      </span>
    </button>
  );
}

export function AuctionSheetModal({
  vehicle,
  initialLanguage,
  onClose,
}: {
  vehicle: Vehicle;
  initialLanguage?: AuctionSheetLanguage;
  onClose: () => void;
}) {
  const [sheetLang, setSheetLang] = useState<AuctionSheetLanguage>(
    () => initialLanguage ?? getSavedAuctionSheetLanguage()
  );

  const handleLanguageChange = (nextLang: AuctionSheetLanguage) => {
    setSheetLang(nextLang);
    saveAuctionSheetLanguage(nextLang);
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Vehicle Information Sheet for ${vehicle.make} ${vehicle.model}`}
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3 pb-2.5 border-b border-slate-200 print:hidden">
          <span className="font-mono text-xs text-slate-500">
            {sheetLang === 'ja' ? '管理番号' : 'Stock No.'} {vehicle.stockNo}
          </span>
          <div className="flex items-center gap-2">
            <AuctionSheetLanguageToggle
              language={sheetLang}
              onChange={handleLanguageChange}
            />
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{sheetLang === 'ja' ? '印刷' : 'Print'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Vehicle Information Sheet"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <VehicleInformationSheetDocument
          vehicle={vehicle}
          language={sheetLang}
          onChangeLanguage={handleLanguageChange}
          showLanguageToggle={false}
        />
      </div>
    </div>
  );
}
