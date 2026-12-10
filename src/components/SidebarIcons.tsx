import { getMakeComparisonKey } from '../utils/textNormalize';

interface BrandLogoProps {
  make: string;
  active?: boolean;
}

export function BrandLogo({ make, active = false }: BrandLogoProps) {
  const key = getMakeComparisonKey(make);
  const boxClass = `w-6 h-5 rounded border flex items-center justify-center shrink-0 overflow-hidden transition-colors ${
    active
      ? 'bg-white border-[#B91C1C]/40'
      : 'bg-white border-slate-200'
  }`;

  switch (key) {
    case 'TOYOTA':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10.5" ry="6.8" fill="none" stroke="#EB0A1E" strokeWidth="1.7" />
            <ellipse cx="14" cy="10" rx="3.1" ry="6.5" fill="none" stroke="#EB0A1E" strokeWidth="1.4" />
            <ellipse cx="14" cy="7.2" rx="7.2" ry="2.6" fill="none" stroke="#EB0A1E" strokeWidth="1.4" />
          </svg>
        </span>
      );

    case 'NISSAN':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <circle cx="14" cy="10" r="6.8" fill="none" stroke="#334155" strokeWidth="1.7" />
            <rect x="4" y="8" width="20" height="4" rx="0.8" fill="#FFFFFF" stroke="#334155" strokeWidth="1.3" />
            <path d="M7.5 10h13" stroke="#C3002F" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </span>
      );

    case 'HONDA':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <path
              d="M6.5 4.2h15c1 0 1.7.8 1.5 1.8l-1.1 8.2c-.2 1-.9 1.6-1.9 1.6H8c-1 0-1.7-.6-1.9-1.6L5 6c-.2-1 .5-1.8 1.5-1.8z"
              fill="none"
              stroke="#CC0000"
              strokeWidth="1.6"
            />
            <path
              d="M9.5 6.8l.9 6.6M18.5 6.8l-.9 6.6M10.1 10.6h7.8"
              stroke="#CC0000"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    case 'MAZDA':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10" ry="6.8" fill="none" stroke="#1E293B" strokeWidth="1.7" />
            <path
              d="M6.2 7.2C9.2 7.5 11.8 9.2 14 12.2c2.2-3 4.8-4.7 7.8-5"
              fill="none"
              stroke="#1E293B"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      );

    case 'MITSUBISHI':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <polygon points="14,3.2 17,8.2 14,13.2 11,8.2" fill="#E60012" />
            <polygon points="14,13.2 19.6,13.2 22.4,17.4 16.8,17.4" fill="#E60012" />
            <polygon points="14,13.2 8.4,13.2 5.6,17.4 11.2,17.4" fill="#E60012" />
          </svg>
        </span>
      );

    case 'SUBARU':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10.5" ry="6.8" fill="#003399" stroke="#64748B" strokeWidth="1" />
            <path d="M8.5 7.5v5M6 10h5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="15" cy="7.5" r="0.9" fill="#FFFFFF" />
            <circle cx="18.2" cy="8.2" r="0.8" fill="#FFFFFF" />
            <circle cx="16.2" cy="10.6" r="0.8" fill="#FFFFFF" />
            <circle cx="19.8" cy="10.4" r="0.8" fill="#FFFFFF" />
            <circle cx="17.2" cy="13" r="0.8" fill="#FFFFFF" />
          </svg>
        </span>
      );

    case 'SUZUKI':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <path
              d="M17.8 4.2l-7.2 4.3 5.2 2.9-5.8 3.6 3.1 1.8 7.5-4.5-5.3-2.9 5.6-3.4z"
              fill="#E30613"
            />
          </svg>
        </span>
      );

    case 'ISUZU':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <rect x="3" y="4.5" width="22" height="11" rx="1.8" fill="#DF0024" />
            <text
              x="14"
              y="12.2"
              textAnchor="middle"
              fontSize="6.4"
              fontWeight="900"
              fontFamily="Arial, sans-serif"
              fill="#FFFFFF"
              letterSpacing="0.4"
            >
              ISUZU
            </text>
          </svg>
        </span>
      );

    case 'DAIHATSU':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <path
              d="M6 15.2L12.8 4.5h4.2c3.5 0 5.4 2.1 4.5 5.4-.9 3.3-3.6 5.3-7.6 5.3H6z"
              fill="none"
              stroke="#E11D48"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path d="M10.5 11.8l3.1-4.8h2.6c1.5 0 2.3.9 1.9 2.4-.4 1.5-1.6 2.4-3.4 2.4h-4.2z" fill="#E11D48" />
          </svg>
        </span>
      );

    case 'HINO':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10.2" ry="6.5" fill="none" stroke="#D91B24" strokeWidth="1.6" />
            <path
              d="M8 7c3.5 0 4.5 3 6 3s2.5-3 6-3M8 13c3.5 0 4.5-3 6-3s2.5 3 6 3"
              fill="none"
              stroke="#D91B24"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    case 'LEXUS':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10.2" ry="6.6" fill="none" stroke="#1E293B" strokeWidth="1.7" />
            <path d="M14.5 5.6L9.5 12.8h9.2" fill="none" stroke="#1E293B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      );

    case 'MERCEDESBENZ':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <circle cx="14" cy="10" r="7.2" fill="none" stroke="#334155" strokeWidth="1.6" />
            <path d="M14 3.2v6.8m0 0l5.6 3.5M14 10l-5.6 3.5" stroke="#334155" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </span>
      );

    case 'BMW':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <circle cx="14" cy="10" r="7.4" fill="#0F172A" />
            <circle cx="14" cy="10" r="4.8" fill="#FFFFFF" />
            <path d="M14 5.2A4.8 4.8 0 0 0 9.2 10H14V5.2z" fill="#0066B1" />
            <path d="M14 14.8A4.8 4.8 0 0 0 18.8 10H14v4.8z" fill="#0066B1" />
          </svg>
        </span>
      );

    case 'VOLKSWAGEN':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <circle cx="14" cy="10" r="7.2" fill="#001E50" />
            <path
              d="M10.2 5.4l3.8 5.2 3.8-5.2M9.2 8l3 6.2 1.8-3 1.8 3 3-6.2"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      );

    case 'AUDI':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <circle cx="6.8" cy="10" r="3" fill="none" stroke="#1E293B" strokeWidth="1.35" />
            <circle cx="11.6" cy="10" r="3" fill="none" stroke="#1E293B" strokeWidth="1.35" />
            <circle cx="16.4" cy="10" r="3" fill="none" stroke="#1E293B" strokeWidth="1.35" />
            <circle cx="21.2" cy="10" r="3" fill="none" stroke="#1E293B" strokeWidth="1.35" />
          </svg>
        </span>
      );

    case 'PEUGEOT':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <path d="M7 3.5h14v7.5c0 3.5-3.2 5.4-7 6.3-3.8-.9-7-2.8-7-6.3z" fill="#0F172A" />
            <path d="M11 8.5c1-1.5 3.5-2 4.5-.5.8 1.2-.5 3.2-2.2 4.5l2.2 1.2" fill="none" stroke="#F8FAFC" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </span>
      );

    case 'FORD':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10.5" ry="6.2" fill="#003478" />
            <ellipse cx="14" cy="10" rx="9.4" ry="5.1" fill="none" stroke="#FFFFFF" strokeWidth="0.7" />
            <text
              x="14"
              y="12.2"
              textAnchor="middle"
              fontSize="6.5"
              fontWeight="700"
              fontStyle="italic"
              fontFamily="Georgia, serif"
              fill="#FFFFFF"
            >
              Ford
            </text>
          </svg>
        </span>
      );

    case 'VOLVO':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <circle cx="13" cy="11" r="5.6" fill="none" stroke="#1E293B" strokeWidth="1.6" />
            <path d="M17 7l3.6-3.6M17.5 3.4h3.1v3.1" fill="none" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="6.2" y="9.3" width="13.6" height="3.4" rx="0.5" fill="#1E3A8A" />
          </svg>
        </span>
      );

    case 'LANDROVER':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10.5" ry="6.2" fill="#005A2B" />
            <ellipse cx="14" cy="10" rx="9.2" ry="5" fill="none" stroke="#E2E8F0" strokeWidth="0.7" />
            <text
              x="14"
              y="11.8"
              textAnchor="middle"
              fontSize="5.2"
              fontWeight="800"
              fontFamily="Arial, sans-serif"
              fill="#FFFFFF"
            >
              LR
            </text>
          </svg>
        </span>
      );

    case 'JAGUAR':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <rect x="3" y="4.5" width="22" height="11" rx="2.5" fill="#1E293B" />
            <path d="M7.5 11.5c3-2.5 7-3 12.5-1.5" fill="none" stroke="#CBD5E1" strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="19.5" cy="9.2" r="1.1" fill="#CBD5E1" />
          </svg>
        </span>
      );

    case 'JEEP':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <rect x="4" y="5" width="20" height="10" rx="2" fill="#1E293B" />
            <circle cx="7.2" cy="10" r="1.4" fill="#FFFFFF" />
            <circle cx="20.8" cy="10" r="1.4" fill="#FFFFFF" />
            <path d="M10.2 7.5v5M12.1 7.5v5M14 7.5v5M15.9 7.5v5M17.8 7.5v5" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" />
          </svg>
        </span>
      );

    case 'CHEVROLET':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <path
              d="M4.5 8h6.5V6h6v2h6.5l-1.5 4H17v2h-6v-2H6z"
              fill="#D4AF37"
              stroke="#785B12"
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      );

    case 'HYUNDAI':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10.2" ry="6.2" fill="none" stroke="#002C5F" strokeWidth="1.6" />
            <path
              d="M9.5 13l2.2-6M16.3 13l2.2-6M10.4 10.4c2.4-.8 4.8-.8 7.2-.8"
              fill="none"
              stroke="#002C5F"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    case 'KIA':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10.2" ry="6" fill="none" stroke="#BB162B" strokeWidth="1.6" />
            <text
              x="14"
              y="12.4"
              textAnchor="middle"
              fontSize="7"
              fontWeight="900"
              fontFamily="Arial, sans-serif"
              fill="#BB162B"
            >
              KIA
            </text>
          </svg>
        </span>
      );

    case 'SSANGYONG':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <ellipse cx="14" cy="10" rx="10" ry="6.2" fill="none" stroke="#334155" strokeWidth="1.5" />
            <path d="M8.5 7l5.5 6 5.5-6M8.5 13l5.5-6 5.5 6" fill="none" stroke="#334155" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </span>
      );

    case 'RENAULTSAMSUNG':
      return (
        <span className={boxClass} aria-hidden="true">
          <svg viewBox="0 0 28 20" className="w-5 h-4">
            <polygon points="14,3.5 21,10 14,16.5 7,10" fill="none" stroke="#0F172A" strokeWidth="1.7" />
            <polygon points="14,6.5 17.5,10 14,13.5 10.5,10" fill="none" stroke="#0F172A" strokeWidth="1.2" />
          </svg>
        </span>
      );

    default:
      return (
        <span className={boxClass} aria-hidden="true">
          <span className="text-[9px] font-extrabold text-slate-700">
            {key.slice(0, 2)}
          </span>
        </span>
      );
  }
}

export function CountryFlagIcon({ country }: { country: string }) {
  const key = country.trim().toLowerCase();
  const baseClass =
    'w-5 h-3.5 rounded-[2px] border border-slate-200 shrink-0 overflow-hidden shadow-[0_0_0_0.5px_rgba(0,0,0,0.04)]';

  switch (key) {
    case 'japan':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="4.3" fill="#BC002D" />
        </svg>
      );

    case 'korea':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <path d="M12 4.2a3.8 3.8 0 0 1 0 7.6 1.9 1.9 0 0 1 0-3.8 1.9 1.9 0 0 0 0-3.8z" fill="#CD2E3A" />
          <path d="M12 11.8a3.8 3.8 0 0 1 0-7.6 1.9 1.9 0 0 1 0 3.8 1.9 1.9 0 0 0 0 3.8z" fill="#0047A0" />
          <path d="M4.2 3.2l2.4 1.6M4.8 4.4l2.4 1.6M17.4 4.8l2.4-1.6M16.8 6l2.4-1.6M4.2 12.8l2.4-1.6M17.4 11.2l2.4 1.6" stroke="#111827" strokeWidth="0.9" />
        </svg>
      );

    case 'thailand':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="2.7" y="0" fill="#A51931" />
          <rect width="24" height="2.7" y="2.7" fill="#FFFFFF" />
          <rect width="24" height="5.2" y="5.4" fill="#2D2A4A" />
          <rect width="24" height="2.7" y="10.6" fill="#FFFFFF" />
          <rect width="24" height="2.7" y="13.3" fill="#A51931" />
        </svg>
      );

    case 'united kingdom':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0l24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="2.6" />
          <path d="M0 0l24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.2" />
          <path d="M12 0v16M0 8h24" stroke="#FFFFFF" strokeWidth="4.2" />
          <path d="M12 0v16M0 8h24" stroke="#C8102E" strokeWidth="2.4" />
        </svg>
      );

    case 'singapore':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="8" y="0" fill="#EF3340" />
          <rect width="24" height="8" y="8" fill="#FFFFFF" />
          <circle cx="6.2" cy="4" r="2.4" fill="#FFFFFF" />
          <circle cx="7.1" cy="4" r="2.1" fill="#EF3340" />
          <circle cx="8.8" cy="3.2" r="0.45" fill="#FFFFFF" />
          <circle cx="9.8" cy="4.2" r="0.45" fill="#FFFFFF" />
          <circle cx="8.2" cy="5.1" r="0.45" fill="#FFFFFF" />
          <circle cx="9.6" cy="5.3" r="0.45" fill="#FFFFFF" />
        </svg>
      );

    case 'uae':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="5.33" x="0" y="0" fill="#00732F" />
          <rect width="24" height="5.34" x="0" y="5.33" fill="#FFFFFF" />
          <rect width="24" height="5.33" x="0" y="10.67" fill="#000000" />
          <rect width="6.2" height="16" x="0" y="0" fill="#FF0000" />
        </svg>
      );

    case 'china':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="16" fill="#DE2910" />
          <polygon points="5,2.4 5.7,4.5 7.9,4.5 6.1,5.8 6.8,7.9 5,6.6 3.2,7.9 3.9,5.8 2.1,4.5 4.3,4.5" fill="#FFDE00" />
          <circle cx="9.2" cy="2.6" r="0.6" fill="#FFDE00" />
          <circle cx="10.3" cy="4.1" r="0.6" fill="#FFDE00" />
          <circle cx="10.2" cy="6" r="0.6" fill="#FFDE00" />
          <circle cx="9" cy="7.4" r="0.6" fill="#FFDE00" />
        </svg>
      );

    case 'taiwan':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="16" fill="#FE0000" />
          <rect width="12" height="8" fill="#000095" />
          <circle cx="6" cy="4" r="2.1" fill="#FFFFFF" />
        </svg>
      );

    case 'australia':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="16" fill="#00008B" />
          <rect width="11" height="8" fill="#012169" />
          <path d="M0 0l11 8M11 0L0 8" stroke="#FFFFFF" strokeWidth="1.4" />
          <path d="M5.5 0v8M0 4h11" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M5.5 0v8M0 4h11" stroke="#C8102E" strokeWidth="1.2" />
          <circle cx="5.5" cy="12" r="1.2" fill="#FFFFFF" />
          <circle cx="17.5" cy="4.2" r="0.7" fill="#FFFFFF" />
          <circle cx="20.2" cy="7" r="0.7" fill="#FFFFFF" />
          <circle cx="16.5" cy="8.5" r="0.7" fill="#FFFFFF" />
          <circle cx="18.5" cy="12.2" r="0.8" fill="#FFFFFF" />
        </svg>
      );

    case 'philippines':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="8" y="0" fill="#0038A8" />
          <rect width="24" height="8" y="8" fill="#CE1126" />
          <polygon points="0,0 11,8 0,16" fill="#FFFFFF" />
          <circle cx="4" cy="8" r="1.7" fill="#FCD116" />
        </svg>
      );

    case 'belgium':
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="8" height="16" x="0" fill="#000000" />
          <rect width="8" height="16" x="8" fill="#FAE042" />
          <rect width="8" height="16" x="16" fill="#ED2939" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-hidden="true">
          <rect width="24" height="16" fill="#E2E8F0" />
          <circle cx="12" cy="8" r="4" fill="#64748B" />
        </svg>
      );
  }
}
