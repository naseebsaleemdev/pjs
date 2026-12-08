import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type CurrencyCode =
  | 'USD'
  | 'JPY'
  | 'EUR'
  | 'GBP'
  | 'AED'
  | 'AUD'
  | 'CAD'
  | 'NZD'
  | 'KES'
  | 'TZS'
  | 'UGX'
  | 'ZAR'
  | 'ZMW'
  | 'NGN'
  | 'GHS'
  | 'JMD'
  | 'TTD'
  | 'PKR'
  | 'BDT'
  | 'LKR'
  | 'MYR'
  | 'SGD'
  | 'THB'
  | 'CLP';

export interface CurrencyDefinition {
  code: CurrencyCode;
  name: string;
  symbol: string;
  /** True when the symbol itself already includes or replaces the currency code (e.g. AED, UGX, CLP, LKR). */
  symbolIsCode?: boolean;
  baselineRatePerUsd: number;
}

export const SUPPORTED_CURRENCIES: CurrencyDefinition[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', baselineRatePerUsd: 1 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', baselineRatePerUsd: 150.5 },
  { code: 'EUR', name: 'Euro', symbol: '€', baselineRatePerUsd: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', baselineRatePerUsd: 0.79 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', symbolIsCode: true, baselineRatePerUsd: 3.6725 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', baselineRatePerUsd: 1.54 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', baselineRatePerUsd: 1.39 },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', baselineRatePerUsd: 1.69 },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh ', baselineRatePerUsd: 129.0 },
  { code: 'TZS', name: 'Tanzanian Shilling', symbol: 'TSh ', baselineRatePerUsd: 2650.0 },
  { code: 'UGX', name: 'Ugandan Shilling', symbol: 'UGX ', symbolIsCode: true, baselineRatePerUsd: 3680.0 },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R ', baselineRatePerUsd: 18.1 },
  { code: 'ZMW', name: 'Zambian Kwacha', symbol: 'ZK ', baselineRatePerUsd: 27.2 },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', baselineRatePerUsd: 1620.0 },
  { code: 'GHS', name: 'Ghanaian Cedi', symbol: 'GH₵ ', baselineRatePerUsd: 15.8 },
  { code: 'JMD', name: 'Jamaican Dollar', symbol: 'J$', baselineRatePerUsd: 158.0 },
  { code: 'TTD', name: 'Trinidad Dollar', symbol: 'TT$', baselineRatePerUsd: 6.78 },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: 'Rs ', baselineRatePerUsd: 278.0 },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', baselineRatePerUsd: 119.5 },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'LKR ', symbolIsCode: true, baselineRatePerUsd: 292.0 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM ', baselineRatePerUsd: 4.45 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', baselineRatePerUsd: 1.34 },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', baselineRatePerUsd: 34.2 },
  { code: 'CLP', name: 'Chilean Peso', symbol: 'CLP ', symbolIsCode: true, baselineRatePerUsd: 975.0 },
];

const CURRENCY_STORAGE_KEY = 'pjs_selected_currency_v1';
const FX_CACHE_STORAGE_KEY = 'pjs_fx_rates_cache_v1';
const FX_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

const BASELINE_RATE_MAP: Record<CurrencyCode, number> = SUPPORTED_CURRENCIES.reduce(
  (acc, item) => {
    acc[item.code] = item.baselineRatePerUsd;
    return acc;
  },
  {} as Record<CurrencyCode, number>
);

const CURRENCY_META_MAP: Record<CurrencyCode, CurrencyDefinition> =
  SUPPORTED_CURRENCIES.reduce(
    (acc, item) => {
      acc[item.code] = item;
      return acc;
    },
    {} as Record<CurrencyCode, CurrencyDefinition>
  );

function isSupportedCurrency(code: string | null | undefined): code is CurrencyCode {
  if (!code) return false;
  return Object.prototype.hasOwnProperty.call(CURRENCY_META_MAP, code);
}

interface CurrencyContextValue {
  currency: CurrencyCode;
  currencyInfo: CurrencyDefinition;
  currencies: CurrencyDefinition[];
  setCurrency: (code: CurrencyCode) => void;
  convertUsd: (usdAmount: number) => number;
  formatPrice: (
    usdAmount: number,
    options?: { showCode?: boolean; negate?: boolean }
  ) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    try {
      const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
      if (isSupportedCurrency(saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return 'USD';
  });

  const [rates, setRates] = useState<Record<CurrencyCode, number>>(() => {
    try {
      const cachedRaw = localStorage.getItem(FX_CACHE_STORAGE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as {
          fetchedAt?: number;
          rates?: Partial<Record<CurrencyCode, number>>;
        };
        if (parsed?.rates && typeof parsed.fetchedAt === 'number') {
          return { ...BASELINE_RATE_MAP, ...parsed.rates, USD: 1 };
        }
      }
    } catch {
      // Ignore cache parse errors
    }
    return BASELINE_RATE_MAP;
  });

  useEffect(() => {
    let cancelled = false;
    try {
      const cachedRaw = localStorage.getItem(FX_CACHE_STORAGE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as { fetchedAt?: number };
        if (
          typeof parsed?.fetchedAt === 'number' &&
          Date.now() - parsed.fetchedAt < FX_CACHE_TTL_MS
        ) {
          return;
        }
      }
    } catch {
      // Proceed to refresh if cache unreadable
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { rates?: Record<string, number> } | null) => {
        if (cancelled || !payload?.rates) return;
        const nextRates: Record<CurrencyCode, number> = { ...BASELINE_RATE_MAP };
        for (const item of SUPPORTED_CURRENCIES) {
          const val = payload.rates[item.code];
          if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
            nextRates[item.code] = val;
          }
        }
        nextRates.USD = 1;
        setRates(nextRates);
        try {
          localStorage.setItem(
            FX_CACHE_STORAGE_KEY,
            JSON.stringify({ fetchedAt: Date.now(), rates: nextRates })
          );
        } catch {
          // Ignore storage quota errors
        }
      })
      .catch(() => {
        // Silent fallback to baseline curated rates
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, []);

  const setCurrency = useCallback((nextCode: CurrencyCode) => {
    setCurrencyState(nextCode);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, nextCode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const convertUsd = useCallback(
    (usdAmount: number): number => {
      if (!Number.isFinite(usdAmount)) return 0;
      const rate = rates[currency] ?? 1;
      return Math.round(usdAmount * rate);
    },
    [currency, rates]
  );

  const formatPrice = useCallback(
    (
      usdAmount: number,
      options?: { showCode?: boolean; negate?: boolean }
    ): string => {
      const converted = Math.abs(convertUsd(usdAmount));
      const meta = CURRENCY_META_MAP[currency] || CURRENCY_META_MAP.USD;
      const formattedNum = converted.toLocaleString('en-US');
      const prefixSign = options?.negate ? '-' : '';
      const baseText = `${meta.symbol}${formattedNum}`;
      if (options?.showCode && !meta.symbolIsCode) {
        return `${prefixSign}${meta.code} ${baseText}`;
      }
      return `${prefixSign}${baseText}`;
    },
    [convertUsd, currency]
  );

  const currencyInfo = CURRENCY_META_MAP[currency] || CURRENCY_META_MAP.USD;

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      currencyInfo,
      currencies: SUPPORTED_CURRENCIES,
      setCurrency,
      convertUsd,
      formatPrice,
    }),
    [currency, currencyInfo, setCurrency, convertUsd, formatPrice]
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (ctx) return ctx;
  return {
    currency: 'USD',
    currencyInfo: CURRENCY_META_MAP.USD,
    currencies: SUPPORTED_CURRENCIES,
    setCurrency: () => {},
    convertUsd: (usd) => Math.round(usd),
    formatPrice: (usd, options) => {
      const sign = options?.negate ? '-' : '';
      const num = Math.abs(Math.round(usd)).toLocaleString('en-US');
      return options?.showCode ? `${sign}USD $${num}` : `${sign}$${num}`;
    },
  };
}
