import { useEffect, useId, useState } from 'react';
import { Languages, X } from 'lucide-react';
import { resolveVehicleCarOptions } from '../data/carOptions';
import { Vehicle } from '../types/vehicle';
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
    auctionHouseLabel: string;
    lotNoLabel: string;
    verifiedStampTop: string;
    verifiedStampBottom: string;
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
    specialNote: string;
    diagramLegend: string;
    diagramAria: string;
  }
> = {
  en: {
    documentTitle: 'Vehicle Information Sheet',
    auctionHouseLabel: 'AUCTION HALL',
    lotNoLabel: 'LOT NO.',
    verifiedStampTop: 'JEVIC',
    verifiedStampBottom: 'VERIFIED',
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
    specialNote: 'Special Note',
    diagramLegend: 'A1: Minor Scratch  ·  U1: Small Dent  ·  W1: Repainted  ·  5: Tire Depth',
    diagramAria: 'Vehicle exterior body panel inspection map',
  },
  ja: {
    documentTitle: '車両情報シート',
    auctionHouseLabel: '会場',
    lotNoLabel: '出品番号',
    verifiedStampTop: '検査済',
    verifiedStampBottom: '実走行',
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
    comment: 'セールスポイント・コメント',
    specialNote: '検査員報告 (注意事項)',
    diagramLegend: 'A1: 小傷  ·  U1: 小凹  ·  W1: 補修跡  ·  数字(5等): タイヤ残溝',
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

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

interface EffectiveDiagramMarks {
  frontBumperLeft?: string;
  frontBumperRight?: string;
  hood?: string;
  windshield?: string;
  roof?: string;
  rearTrunk?: string;
  rearBumperLeft?: string;
  rearBumperRight?: string;
  leftFront?: string;
  leftRear?: string;
  leftRearWheelNote?: string;
  rightFront?: string;
  rightRear?: string;
  rightRearWheelNote?: string;
  tireFL: string;
  tireFR: string;
  tireRL: string;
  tireRR: string;
  spareTire?: string;
}

function resolveEffectiveDiagramMarks(vehicle: Vehicle): EffectiveDiagramMarks {
  const custom = vehicle.auctionSheet?.panelMarks;
  const hasCustomMarks =
    Boolean(custom) &&
    Object.values(custom || {}).some((val) => typeof val === 'string' && val.trim().length > 0);

  const seed = hashSeed(`${vehicle.id}-${vehicle.stockNo}-${vehicle.chassisCode}`);
  const mileage = vehicle.mileageKm || 0;
  const baseTire = mileage <= 20000 ? 6 : mileage <= 65000 ? 5 : 4;
  const tireFL = String(baseTire);
  const tireFR = String(baseTire);
  const tireRL = String(seed % 3 === 0 ? Math.max(3, baseTire - 1) : baseTire);
  const tireRR = String(seed % 4 === 0 ? Math.max(3, baseTire - 1) : baseTire);

  const bodyLower = `${vehicle.bodyType} ${vehicle.model}`.toLowerCase();
  const hasSpareCircle =
    bodyLower.includes('suv') ||
    bodyLower.includes('prado') ||
    bodyLower.includes('land cruiser') ||
    bodyLower.includes('rav4') ||
    bodyLower.includes('hilux') ||
    bodyLower.includes('pickup');

  if (hasCustomMarks && custom) {
    return {
      frontBumperLeft: custom.frontBumper ? normalizePlainText(custom.frontBumper).toUpperCase() : undefined,
      hood: custom.hood ? normalizePlainText(custom.hood).toUpperCase() : undefined,
      windshield: custom.windshield ? normalizePlainText(custom.windshield) : undefined,
      roof: custom.roof ? normalizePlainText(custom.roof).toUpperCase() : undefined,
      rearTrunk: custom.rearTrunk ? normalizePlainText(custom.rearTrunk).toUpperCase() : undefined,
      rearBumperLeft: custom.rearTrunk ? undefined : undefined,
      leftFront: custom.leftFront ? normalizePlainText(custom.leftFront).toUpperCase() : undefined,
      leftRear: custom.leftRear ? normalizePlainText(custom.leftRear).toUpperCase() : undefined,
      rightFront: custom.rightFront ? normalizePlainText(custom.rightFront).toUpperCase() : undefined,
      rightRear: custom.rightRear ? normalizePlainText(custom.rightRear).toUpperCase() : undefined,
      tireFL,
      tireFR,
      tireRL,
      tireRR,
      spareTire: hasSpareCircle ? '5' : undefined,
    };
  }

  const ext = (normalizePlainText(vehicle.exteriorGrade) || 'A').toUpperCase();
  const gradeStr = (normalizePlainText(vehicle.auctionGrade) || '4.5').toUpperCase();
  const isGradeR = gradeStr === 'R' || gradeStr === 'RA';
  const isLowerGrade =
    ext === 'C' || ext === 'D' || gradeStr === '3' || gradeStr === '3.5' || isGradeR;
  const isGradeB = ext === 'B' || gradeStr === '4';

  if (isLowerGrade) {
    return {
      frontBumperLeft: 'A2',
      frontBumperRight: seed % 2 === 0 ? 'A1' : 'U1',
      hood: isGradeR ? 'W1' : 'A1',
      windshield: 'Stone',
      roof: seed % 2 === 0 ? 'U1' : undefined,
      leftFront: 'A1',
      leftRear: 'A2',
      leftRearWheelNote: 'A1',
      rightFront: 'U1',
      rightRear: 'A1',
      rightRearWheelNote: 'U1',
      rearTrunk: isGradeR ? 'XX' : 'A1',
      rearBumperLeft: 'A2',
      tireFL,
      tireFR,
      tireRL,
      tireRR,
      spareTire: hasSpareCircle ? '4' : undefined,
    };
  }

  if (isGradeB) {
    return {
      frontBumperLeft: 'A1',
      frontBumperRight: 'A1',
      hood: 'A1',
      windshield: seed % 2 === 0 ? 'Stone' : 'A1',
      leftFront: seed % 3 === 0 ? 'A1' : undefined,
      leftRear: 'A2',
      leftRearWheelNote: 'A1',
      rightFront: 'A1',
      rightRear: seed % 2 === 0 ? 'A1' : 'U1',
      rightRearWheelNote: seed % 2 === 0 ? 'U1' : undefined,
      rearBumperLeft: 'A1',
      tireFL,
      tireFR,
      tireRL,
      tireRR,
      spareTire: hasSpareCircle ? (seed % 3 === 0 ? '欠' : '5') : undefined,
    };
  }

  // Grade A / 4.5 / 5 clean export units (matches SBT clean high-grade sheet aesthetic)
  return {
    frontBumperLeft: 'A1',
    frontBumperRight: seed % 2 === 0 ? 'A1' : undefined,
    hood: seed % 2 === 0 ? 'A1' : undefined,
    windshield: seed % 3 === 0 ? 'Stone' : undefined,
    leftFront: seed % 2 === 0 ? 'A1' : undefined,
    leftRear: seed % 3 === 1 ? 'A1' : undefined,
    rightFront: seed % 3 === 2 ? 'A1' : undefined,
    rightRear: seed % 2 === 1 ? 'A1' : undefined,
    rearBumperLeft: 'A1',
    tireFL,
    tireFR,
    tireRL,
    tireRR,
    spareTire: hasSpareCircle ? '5' : undefined,
  };
}

function deriveAuctionMeta(vehicle: Vehicle, lang: AuctionSheetLanguage): {
  hallName: string;
  lotNo: string;
} {
  const digits = vehicle.stockNo.replace(/\D/g, '');
  const numericHash = hashSeed(`${vehicle.id}-${vehicle.stockNo}`) % 90000;
  const lotNo =
    digits.length >= 4 ? digits.slice(-5).padStart(5, '4') : String(10000 + numericHash);

  const hallMap: Record<Vehicle['yardPort'], { en: string; ja: string }> = {
    Yokohama: { en: 'USS YOKOHAMA', ja: 'USS横浜' },
    Nagoya: { en: 'USS NAGOYA', ja: 'USS名古屋' },
    Kobe: { en: 'HAA KOBE', ja: 'HAA神戸' },
    Hakata: { en: 'USS FUKUOKA', ja: 'USS福岡' },
    Osaka: { en: 'USS OSAKA', ja: 'USS大阪' },
  };

  const entry = hallMap[vehicle.yardPort] || hallMap.Yokohama;
  return {
    hallName: lang === 'ja' ? entry.ja : entry.en,
    lotNo,
  };
}

function buildInspectorNoteLines(
  vehicle: Vehicle,
  lang: AuctionSheetLanguage
): string[] {
  const ext = (normalizePlainText(vehicle.exteriorGrade) || 'A').toUpperCase();
  const int = (normalizePlainText(vehicle.interiorGrade) || 'A').toUpperCase();
  const baseNote = normalizeMultilinePlainText(vehicle.inspectorNote);

  if (lang === 'ja') {
    const lines = [
      int === 'A'
        ? '・室内きれい / 禁煙状態良好'
        : '・室内軽微なスレ・使用感あり',
      ext === 'A'
        ? '・外装小傷程度 / 修復歴なし'
        : '・外装小傷・微小凹あり (展開図参照)',
      '・下廻り良好 / 実走行メーター検査済',
    ];
    if (baseNote && baseNote.length <= 120) {
      lines.push(`・${baseNote}`);
    }
    return lines;
  }

  const lines: string[] = [
    int === 'A'
      ? 'light wear on interior trim, clean cabin'
      : 'light dirt in interior, scratches in interior trim',
    int === 'A'
      ? 'minor wrinkles on driver seat'
      : 'wrinkles & small scuff on seat',
    ext === 'A'
      ? 'small scratches on exterior'
      : 'minor scratches & light dents on exterior panels',
    'odometer reading verified against Japan Shaken log',
  ];

  if (baseNote) {
    lines.unshift(baseNote);
  }

  return lines.slice(0, 5);
}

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
  marks: EffectiveDiagramMarks;
  compact?: boolean;
  ariaLabel?: string;
}) {
  const strokeW = compact ? 2.4 : 1.7;
  const paperFill = '#FFFEFA';

  return (
    <svg
      viewBox="0 0 260 318"
      className={compact ? 'w-16 h-auto block select-none mx-auto' : 'w-full max-w-[270px] h-auto block select-none mx-auto'}
      role="img"
      aria-label={ariaLabel}
    >
      {/* Blueprint Car Frame matching Japanese USS/SBT Unfolded Auction Sheet */}
      <g
        fill="none"
        stroke="#27272A"
        strokeWidth={strokeW}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* Front Bumper (Top) */}
        <path
          d="M78 12 H182 L190 30 H70 Z"
          fill={paperFill}
        />
        <line x1="94" y1="12" x2="90" y2="30" />
        <line x1="166" y1="12" x2="170" y2="30" />

        {/* Front Hood & Fenders */}
        <path
          d="M72 34 L188 34 L196 54 L190 96 L168 96 L160 80 Q130 72 100 80 L92 96 L70 96 L64 54 Z"
          fill={paperFill}
        />
        <line x1="92" y1="34" x2="96" y2="82" />
        <line x1="168" y1="34" x2="164" y2="82" />

        {/* Windshield */}
        <path
          d="M96 80 Q130 70 164 80 L156 112 H104 Z"
          fill={paperFill}
        />

        {/* Roof & Cabin Inner */}
        <rect x="104" y="112" width="52" height="84" fill={paperFill} />

        {/* Rear Window */}
        <path
          d="M104 196 H156 L164 226 H96 Z"
          fill={paperFill}
        />

        {/* Rear Trunk / Deck */}
        <path
          d="M92 226 H168 L174 260 H86 Z"
          fill={paperFill}
        />
        <line x1="106" y1="226" x2="104" y2="260" />
        <line x1="154" y1="226" x2="156" y2="260" />

        {/* Rear Bumper (Bottom) */}
        <path
          d="M70 266 H190 L182 284 H78 Z"
          fill={paperFill}
        />
        <line x1="94" y1="266" x2="98" y2="284" />
        <line x1="166" y1="266" x2="162" y2="284" />

        {/* Left Side Flank (Unfolded Doors + Sill + Wheel Arches) */}
        <path
          d="M52 46 Q52 34 72 34 L70 96 H52 V212 H70 L86 226 L86 258 L64 258 L52 212"
          fill={paperFill}
        />
        <rect x="52" y="102" width="38" height="50" fill={paperFill} />
        <rect x="52" y="152" width="38" height="52" fill={paperFill} />
        <line x1="90" y1="112" x2="104" y2="112" />
        <line x1="90" y1="196" x2="104" y2="196" />

        {/* Right Side Flank (Unfolded Doors + Sill + Wheel Arches) */}
        <path
          d="M208 46 Q208 34 188 34 L190 96 H208 V212 H190 L174 226 L174 258 L196 258 L208 212"
          fill={paperFill}
        />
        <rect x="170" y="102" width="38" height="50" fill={paperFill} />
        <rect x="170" y="152" width="38" height="52" fill={paperFill} />
        <line x1="156" y1="112" x2="170" y2="112" />
        <line x1="156" y1="196" x2="170" y2="196" />

        {/* 4 Wheel / Tire Circles (SBT/USS style) */}
        <circle cx="46" cy="78" r="21" fill={paperFill} />
        <circle cx="214" cy="78" r="21" fill={paperFill} />
        <circle cx="46" cy="230" r="21" fill={paperFill} />
        <circle cx="214" cy="230" r="21" fill={paperFill} />

        {/* Spare Tire Circle (bottom-right on SUV/4WD/Pickup) */}
        {marks.spareTire && <circle cx="212" cy="296" r="17" fill={paperFill} />}
      </g>

      {/* Red Inspector Markings & Tire Tread Grades */}
      <g
        fill="#C81E1E"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontWeight="700"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {/* Front Bumper marks */}
        {marks.frontBumperLeft && (
          <text x="80" y="21" fontSize={compact ? 13 : 11}>
            {marks.frontBumperLeft}
          </text>
        )}
        {marks.frontBumperRight && (
          <text x="178" y="21" fontSize={compact ? 13 : 11}>
            {marks.frontBumperRight}
          </text>
        )}

        {/* Hood */}
        {marks.hood && (
          <text x="148" y="56" fontSize={compact ? 13 : 11}>
            {marks.hood}
          </text>
        )}

        {/* Windshield */}
        {marks.windshield && (
          <text x="130" y="96" fontSize={compact ? 10 : 10}>
            {marks.windshield}
          </text>
        )}

        {/* Roof */}
        {marks.roof && (
          <text x="130" y="154" fontSize={compact ? 13 : 11}>
            {marks.roof}
          </text>
        )}

        {/* Left Doors */}
        {marks.leftFront && (
          <text x="71" y="128" fontSize={compact ? 13 : 11}>
            {marks.leftFront}
          </text>
        )}
        {marks.leftRear && (
          <text x="71" y="178" fontSize={compact ? 13 : 11}>
            {marks.leftRear}
          </text>
        )}

        {/* Right Doors */}
        {marks.rightFront && (
          <text x="189" y="128" fontSize={compact ? 13 : 11}>
            {marks.rightFront}
          </text>
        )}
        {marks.rightRear && (
          <text x="189" y="178" fontSize={compact ? 13 : 11}>
            {marks.rightRear}
          </text>
        )}

        {/* Rear Trunk & Bumper */}
        {marks.rearTrunk && (
          <text x="130" y="243" fontSize={compact ? 13 : 11}>
            {marks.rearTrunk}
          </text>
        )}
        {marks.rearBumperLeft && (
          <text x="108" y="275" fontSize={compact ? 13 : 11}>
            {marks.rearBumperLeft}
          </text>
        )}
        {marks.rearBumperRight && (
          <text x="152" y="275" fontSize={compact ? 13 : 11}>
            {marks.rearBumperRight}
          </text>
        )}

        {/* Tire Tread Grades inside Wheel Circles */}
        <text x="46" y="78" fontSize={compact ? 15 : 13}>
          {marks.tireFL}
        </text>
        <text x="214" y="78" fontSize={compact ? 15 : 13}>
          {marks.tireFR}
        </text>
        <text x="46" y={marks.leftRearWheelNote ? 223 : 230} fontSize={compact ? 15 : 13}>
          {marks.tireRL}
        </text>
        {marks.leftRearWheelNote && !compact && (
          <text x="46" y="238" fontSize="10">
            {marks.leftRearWheelNote}
          </text>
        )}
        <text x="214" y={marks.rightRearWheelNote ? 223 : 230} fontSize={compact ? 15 : 13}>
          {marks.tireRR}
        </text>
        {marks.rightRearWheelNote && !compact && (
          <text x="214" y="238" fontSize="10">
            {marks.rightRearWheelNote}
          </text>
        )}

        {/* Optional Spare Wheel Grade */}
        {marks.spareTire && (
          <text x="212" y="296" fontSize={compact ? 13 : 11}>
            {marks.spareTire}
          </text>
        )}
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
  const grainFilterId = useId();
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
  const auctionMeta = deriveAuctionMeta(vehicle, lang);
  const diagramMarks = resolveEffectiveDiagramMarks(vehicle);
  const specialNoteLines = buildInspectorNoteLines(vehicle, lang);
  const customSheetComment = normalizeMultilinePlainText(sheet.comments);
  const dimsText =
    sheet.lengthCm || sheet.widthCm || sheet.heightCm
      ? {
          l: sheet.lengthCm ? `${sheet.lengthCm}` : '468',
          w: sheet.widthCm ? `${sheet.widthCm}` : '184',
          h: sheet.heightCm ? `${sheet.heightCm}` : '168',
        }
      : { l: '-', w: '-', h: '-' };

  return (
    <div className="bg-[#EFECE3] p-2 sm:p-4 border border-neutral-400/80 shadow-inner select-text">
      {/* Uploaded Paper Scan Surface */}
      <div className="relative bg-[#FFFEFA] text-neutral-900 border-2 border-neutral-800 p-2.5 sm:p-4 shadow-sm sm:-rotate-[0.18deg]">
        {/* Subtle Paper Grain Overlay matching uploaded scanned inspection sheet */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.04]"
        >
          <filter id={grainFilterId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85"
              numOctaves="2"
              stitchTiles="stitch"
            />
          </filter>
          <rect width="100%" height="100%" filter={`url(#${grainFilterId})`} />
        </svg>

        <div className="relative z-10">
          {/* Top Masthead: Lot No. Box + Title + Official Japanese Ink Stamp */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-neutral-800">
            <div className="border border-neutral-800 px-2 py-1 bg-[#F5F2E9] text-[10px] leading-tight">
              <div className="text-neutral-600 font-semibold tracking-wide">
                {auctionMeta.hallName}
              </div>
              <div className="font-mono font-bold text-neutral-950 tabular-nums">
                {labels.lotNoLabel} {auctionMeta.lotNo}
              </div>
            </div>

            <div className="flex-1 text-center">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-neutral-950 tracking-tight">
                {labels.documentTitle}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {showLanguageToggle && (
                <AuctionSheetLanguageToggle
                  language={lang}
                  onChange={handleSetLanguage}
                />
              )}
              <div
                aria-hidden="true"
                className="w-11 h-11 rounded-full border-2 border-[#B91C1C]/80 flex flex-col items-center justify-center text-[8px] font-mono font-extrabold text-[#B91C1C]/85 leading-none -rotate-6 select-none shrink-0"
              >
                <span>{labels.verifiedStampTop}</span>
                <span className="border-t border-[#B91C1C]/70 pt-0.5 mt-0.5">
                  {labels.verifiedStampBottom}
                </span>
              </div>
            </div>
          </div>

          {/* Top Specification Grid + Condition Grade Block */}
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-12 sm:col-span-9 border border-neutral-800 text-center text-[11px]">
              {/* Row 1 */}
              <div className="grid grid-cols-12 border-b border-neutral-800">
                <div className="col-span-3 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-1 text-[10px] font-semibold text-neutral-700">
                    {labels.firstReg}
                  </div>
                  <div className="flex-1 flex flex-col justify-center py-1.5 font-mono font-bold text-neutral-950 text-sm leading-tight tabular-nums">
                    <span>{lang === 'ja' ? `${vehicle.year}年` : vehicle.year}</span>
                  </div>
                </div>
                <div className="col-span-4 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-1 text-[10px] font-semibold text-neutral-700">
                    {labels.modelName}
                  </div>
                  <div className="flex-1 flex items-center justify-center p-1 font-sans font-bold text-neutral-950 text-xs sm:text-sm uppercase break-words">
                    {normalizePlainText(vehicle.make)} {normalizePlainText(vehicle.model)}
                  </div>
                </div>
                <div className="col-span-3 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-1 text-[10px] font-semibold text-neutral-700">
                    {labels.modelType}
                  </div>
                  <div className="flex-1 flex items-center justify-center p-1 font-mono font-bold text-neutral-950 text-xs uppercase">
                    {modelType}
                  </div>
                </div>
                <div className="col-span-2 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-1 text-[10px] font-semibold text-neutral-700">
                    {labels.exhaust}
                  </div>
                  <div className="flex-1 flex items-center justify-center p-1 font-mono font-bold text-neutral-950 text-xs tabular-nums">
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
                <div className="col-span-5 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-1 text-[10px] font-semibold text-neutral-700">
                    {labels.grade}
                  </div>
                  <div className="flex-1 flex items-center justify-center p-1.5 font-sans font-bold text-neutral-950 text-xs uppercase">
                    {normalizePlainText(vehicle.trim) || (lang === 'ja' ? '標準' : 'STANDARD')}
                  </div>
                </div>
                <div className="col-span-7 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-1 text-[10px] font-semibold text-neutral-700">
                    {labels.chassisNumber}
                  </div>
                  <div className="flex-1 flex items-center justify-center p-1.5 font-mono font-bold text-neutral-950 text-xs uppercase">
                    {normalizePlainText(vehicle.chassisCode)}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Condition Grade Block (Red Inspector Ink) */}
            <div className="col-span-12 sm:col-span-3 border border-neutral-800 grid grid-cols-2 text-center text-[11px]">
              <div className="border-r border-neutral-800 flex flex-col">
                <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-1 text-[10px] font-semibold text-neutral-700">
                  {labels.condition}
                </div>
                <div className="flex-1 flex items-center justify-center py-3 sm:py-0 font-mono font-extrabold text-[#C81E1E] text-2xl tabular-nums">
                  {normalizePlainText(vehicle.auctionGrade) || '4.5'}
                </div>
              </div>
              <div className="flex flex-col">
                <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-1 text-[10px] font-semibold text-neutral-700">
                  {labels.exterior}
                </div>
                <div className="flex-1 flex items-center justify-center font-mono font-extrabold text-[#C81E1E] text-sm border-b border-neutral-800 py-1">
                  {normalizePlainText(vehicle.exteriorGrade) || 'A'}
                </div>
                <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-1 text-[10px] font-semibold text-neutral-700">
                  {labels.interior}
                </div>
                <div className="flex-1 flex items-center justify-center font-mono font-extrabold text-[#C81E1E] text-sm py-1">
                  {normalizePlainText(vehicle.interiorGrade) || 'A'}
                </div>
              </div>
            </div>
          </div>

          {/* Middle Section: Specs Grid + History / Recycle / Dimensions */}
          <div className="grid grid-cols-12 gap-2 mt-2">
            <div className="col-span-12 sm:col-span-8 border border-neutral-800 text-center text-[11px]">
              {/* Sub-row 1 */}
              <div className="grid grid-cols-12 border-b border-neutral-800">
                <div className="col-span-2 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.meter}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-[#C81E1E] text-[10px]">
                    {formatMeterNote(sheet.meterNote, lang)}
                  </div>
                </div>
                <div className="col-span-3 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.mileage}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-neutral-950 tabular-nums">
                    {vehicle.mileageKm.toLocaleString()} {lang === 'ja' ? 'km' : 'KM'}
                  </div>
                </div>
                <div className="col-span-3 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.fuel}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-neutral-950 text-[10px]">
                    {formatFuelSheet(vehicle.fuel, lang)}
                  </div>
                </div>
                <div className="col-span-2 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.steering}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-neutral-950 text-[10px]">
                    {formatSteeringSheet(vehicle.steering, lang)}
                  </div>
                </div>
                <div className="col-span-1 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.door}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-neutral-950 tabular-nums">
                    {vehicle.doors}
                  </div>
                </div>
                <div className="col-span-1 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.seat}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-neutral-950 tabular-nums">
                    {vehicle.seats}
                  </div>
                </div>
              </div>

              {/* Sub-row 2 */}
              <div className="grid grid-cols-12">
                <div className="col-span-1 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.shift}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-neutral-950">
                    {formatTransmissionShort(vehicle.transmission, lang)}
                  </div>
                </div>
                <div className="col-span-2 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.drive}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-neutral-950">
                    {vehicle.drive}
                  </div>
                </div>
                <div className="col-span-1 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.aircon}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-neutral-950 text-[10px]">
                    {airconCode}
                  </div>
                </div>
                <div className="col-span-4 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.bodyColor}
                  </div>
                  <div className="flex-1 flex items-center justify-center p-1 font-sans font-bold text-neutral-950 uppercase text-[10px]">
                    {translateColorValue(vehicle.color || 'PEARL', lang)}
                  </div>
                </div>
                <div className="col-span-2 border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.colorNo}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-neutral-950">
                    {sheet.colorNo || '-'}
                  </div>
                </div>
                <div className="col-span-2 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.interiorColor}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1.5 font-sans font-bold text-neutral-950 uppercase text-[10px]">
                    {sheet.interiorColor
                      ? translateColorValue(sheet.interiorColor, lang)
                      : '-'}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Block: History / Syaken / Recycle Fee / Dimensions */}
            <div className="col-span-12 sm:col-span-4 border border-neutral-800 text-center text-[11px] flex flex-col">
              <div className="grid grid-cols-2 border-b border-neutral-800">
                <div className="border-r border-neutral-800">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.history}
                  </div>
                  <div className="py-1 font-mono font-bold text-neutral-950 text-[10px]">
                    {formatHistorySheet(sheet.history, lang)}
                  </div>
                </div>
                <div>
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                    {labels.syaken}
                  </div>
                  <div className="py-1 font-mono font-bold text-neutral-950 text-[10px] tabular-nums">
                    {sheet.syaken || '-'}
                  </div>
                </div>
              </div>

              <div className="border-b border-neutral-800">
                <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[10px] font-semibold text-neutral-700">
                  {labels.recycleFee}
                </div>
                <div className="py-1 font-mono font-bold text-neutral-950 text-xs tabular-nums">
                  {sheet.recycleFee || '-'}
                </div>
              </div>

              <div className="grid grid-cols-3 flex-1">
                <div className="border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[9px] font-semibold text-neutral-700">
                    {labels.length}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-0.5 font-mono font-bold text-neutral-950 text-[10px] tabular-nums">
                    {dimsText.l}
                  </div>
                </div>
                <div className="border-r border-neutral-800 flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[9px] font-semibold text-neutral-700">
                    {labels.width}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-0.5 font-mono font-bold text-neutral-950 text-[10px] tabular-nums">
                    {dimsText.w}
                  </div>
                </div>
                <div className="flex flex-col">
                  <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 text-[9px] font-semibold text-neutral-700">
                    {labels.height}
                  </div>
                  <div className="flex-1 flex items-center justify-center py-0.5 font-mono font-bold text-neutral-950 text-[10px] tabular-nums">
                    {dimsText.h}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Equipment Row */}
          <div className="border border-neutral-800 mt-2">
            <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-2 text-center text-[10px] font-semibold text-neutral-700">
              {labels.equipment}
            </div>
            <div className="p-2 text-[11px] font-mono font-semibold text-[#C81E1E] leading-relaxed">
              {equipmentText}
            </div>
          </div>

          {/* SBT / USS Bottom Split: Left Stacked Comment + Special Note | Right Tall Vertical Car Diagram */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 mt-2.5 items-stretch">
            <div className="sm:col-span-6 flex flex-col gap-2.5">
              {/* Top Box: Comment */}
              <div className="border border-neutral-800 flex flex-col min-h-[115px]">
                <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-2 text-center text-[10px] font-semibold text-neutral-800">
                  {labels.comment}
                </div>
                <div className="p-2.5 text-xs font-mono text-neutral-900 leading-relaxed whitespace-pre-line flex-1">
                  {customSheetComment || (
                    <span className="text-neutral-500">
                      {lang === 'ja'
                        ? '記録簿・取扱説明書・スマートキー確認済'
                        : 'Export yard inspection completed · One-owner clean unit'}
                    </span>
                  )}
                </div>
              </div>

              {/* Bottom Box: Special Note (Red Ink Inspector Remarks just like SBT screenshot) */}
              <div className="border border-neutral-800 flex flex-col flex-1 min-h-[150px]">
                <div className="bg-[#F3F1E8] border-b border-neutral-800 py-0.5 px-2 text-center text-[10px] font-semibold text-neutral-800">
                  {labels.specialNote}
                </div>
                <ul className="p-2.5 space-y-1 text-xs font-mono font-semibold text-[#C81E1E] leading-snug flex-1">
                  {specialNoteLines.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right Box: Vertical Unfolded Body Inspection Blueprint */}
            <div className="sm:col-span-6 border border-neutral-800 p-2 sm:p-2.5 flex flex-col items-center justify-between bg-[#FFFEFA]">
              <UnfoldedBodyDiagramSvg
                marks={diagramMarks}
                ariaLabel={labels.diagramAria}
              />
              <p className="mt-1.5 pt-1 border-t border-neutral-300 w-full text-center font-mono text-[9.5px] text-neutral-600 leading-tight">
                {labels.diagramLegend}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuctionSheetThumbnail({
  vehicle,
}: {
  vehicle: Vehicle;
}) {
  const diagramMarks = resolveEffectiveDiagramMarks(vehicle);

  return (
    <div
      className="inline-flex flex-col items-center border border-neutral-400 rounded bg-[#F7F4EC] p-1.5 shadow-xs text-left w-28 select-none"
      aria-label="Auction sheet preview"
    >
      <div className="w-full border border-neutral-800 bg-[#FFFEFA] text-[5px] leading-none text-neutral-900">
        <div className="grid grid-cols-4 border-b border-neutral-800">
          <div className="col-span-1 border-r border-neutral-800 p-0.5 text-center font-mono font-bold text-neutral-900">
            {vehicle.year}
          </div>
          <div className="col-span-2 border-r border-neutral-800 p-0.5 text-center font-bold text-neutral-900 truncate uppercase">
            {vehicle.model}
          </div>
          <div className="col-span-1 p-0.5 text-center font-mono font-extrabold text-[#C81E1E]">
            {vehicle.auctionGrade}
          </div>
        </div>
        <div className="grid grid-cols-2 border-b border-neutral-800">
          <div className="border-r border-neutral-800 p-0.5 text-center font-mono text-neutral-800 truncate">
            {vehicle.chassisCode}
          </div>
          <div className="p-0.5 text-center font-mono text-[#C81E1E] truncate">
            {vehicle.mileageKm.toLocaleString()} KM
          </div>
        </div>
        <div className="p-1 bg-[#FFFEFA] flex items-center justify-center">
          <UnfoldedBodyDiagramSvg marks={diagramMarks} compact />
        </div>
      </div>
      <span className="mt-1 text-[10px] font-semibold text-neutral-600">
        EN / 日本語
      </span>
    </div>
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
        className="relative bg-white rounded-xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-3.5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3 pb-2.5 border-b border-slate-200 print:hidden">
          <span className="font-mono text-xs text-slate-600">
            {sheetLang === 'ja' ? '管理番号' : 'Stock No.'} {vehicle.stockNo}
          </span>
          <div className="flex items-center gap-2">
            <AuctionSheetLanguageToggle
              language={sheetLang}
              onChange={handleLanguageChange}
            />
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
