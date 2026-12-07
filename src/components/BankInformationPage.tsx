import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  Copy,
  FileCheck2,
  Landmark,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { PageRoute } from '../types/vehicle';

interface BankInformationPageProps {
  onNavigate: (route: PageRoute) => void;
}

interface BankDetailField {
  id: string;
  label: string;
  value: string;
  hint: string;
  mono?: boolean;
}

const BANK_ACCOUNT_DETAILS: BankDetailField[] = [
  {
    id: 'bank-name',
    label: 'Bank Name',
    value: 'Bank of America',
    hint: 'Official Corporate Banking Institution',
  },
  {
    id: 'beneficiary',
    label: 'Business Account (Beneficiary Name)',
    value: 'PJS Ventures',
    hint: 'Must match beneficiary exactly on wire transfer',
  },
  {
    id: 'account-number',
    label: 'Bank Account Number',
    value: '483102761013',
    hint: 'USD Corporate Checking / Remittance Account',
    mono: true,
  },
  {
    id: 'routing',
    label: 'Electronic Transfers Routing (ABA / ACH)',
    value: '021000322',
    hint: 'For US domestic ACH & electronic wire transfers',
    mono: true,
  },
  {
    id: 'swift',
    label: 'SWIFT / BIC Code',
    value: 'BOFAUS3N',
    hint: 'Required for all international USD Telegraphic Transfers (T/T)',
    mono: true,
  },
  {
    id: 'bank-address',
    label: 'Bank Branch Address',
    value: '11 Forest Ave, Glen Cove, NY 11542',
    hint: 'Bank of America branch location',
  },
];

const FULL_BANK_SUMMARY_TEXT = [
  'PJS Ventures — Official Corporate Bank Information',
  '--------------------------------------------------',
  'Bank Name: Bank of America',
  'Business Account: PJS Ventures',
  'Bank Account: 483102761013',
  'Electronic Transfers Routing: 021000322',
  'SWIFT Code: BOFAUS3N',
  'Bank Address: 11 Forest Ave, Glen Cove, NY 11542',
  'Currency: USD ($)',
  'Reference: Quote Proforma Invoice (PI #) / Stock No. in Wire Memo',
].join('\n');

export function BankInformationPage({ onNavigate }: BankInformationPageProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Page Header & Breadcrumb */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-3xl">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-slate-500"
          >
            <button
              type="button"
              onClick={() => onNavigate({ name: 'home' })}
              className="hover:text-[#B91C1C] cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-semibold text-slate-800">Bank Information</span>
          </nav>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            Official Bank Information &amp; Remittance Details
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Use the verified Bank of America corporate account details below for Telegraphic Transfers (T/T), Port Balance deposits, Auction security deposits, and electronic USD wire payments to PJS Ventures.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
          <button
            type="button"
            onClick={() => handleCopy('all-details', FULL_BANK_SUMMARY_TEXT)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            {copiedId === 'all-details' ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span>All Details Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy All Wire Details</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 bg-[#F8F9FA] hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print Details</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Bank Account Card + Verification & Payment Instructions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Primary Corporate Account Card */}
        <section
          aria-labelledby="boa-account-heading"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
        >
          <div className="bg-[#0F172A] px-6 py-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <Landmark className="w-6 h-6 text-amber-300" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  Verified Beneficiary Account
                </p>
                <h2
                  id="boa-account-heading"
                  className="font-display text-lg sm:text-xl font-bold text-white"
                >
                  Bank of America — PJS Ventures
                </h2>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <span className="block text-[11px] uppercase tracking-wider text-slate-400">
                Accepted Currency
              </span>
              <span className="font-mono text-sm font-bold text-white">
                USD ($) Wire / ACH
              </span>
            </div>
          </div>

          <dl className="divide-y divide-slate-200">
            {BANK_ACCOUNT_DETAILS.map((field) => {
              const isCopied = copiedId === field.id;
              return (
                <div
                  key={field.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {field.label}
                    </dt>
                    <dd
                      className={`mt-1 text-base sm:text-lg font-bold text-slate-950 break-words ${
                        field.mono ? 'font-mono tracking-wide tabular-nums' : 'font-display'
                      }`}
                    >
                      {field.value}
                    </dd>
                    <p className="mt-0.5 text-xs text-slate-500">{field.hint}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy(field.id, field.value)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0 self-start sm:self-center transition-colors cursor-pointer print:hidden ${
                      isCopied
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-[#F8F9FA] border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </dl>
        </section>

        {/* Right: Security Notice + Remittance Checklist */}
        <aside className="lg:col-span-5 space-y-5">
          {/* Anti-Fraud Notice */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold text-slate-950">
                  Important Payment Verification Notice
                </h2>
                <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                  Always confirm that the beneficiary name reads <strong>PJS Ventures</strong> and SWIFT code reads <strong>BOFAUS3N</strong> before authorizing your bank transfer. Never remit export deposits to unverified personal accounts or third-party individuals.
                </p>
              </div>
            </div>
          </div>

          {/* Wire Steps Checklist */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200">
              <ShieldCheck className="w-5 h-5 text-[#B91C1C] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-slate-950">
                How to Complete Your Remittance
              </h2>
            </div>

            <ol className="space-y-3.5 text-xs text-slate-700">
              <li className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-[#0F172A] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div>
                  <p className="font-semibold text-slate-950">
                    Reference Your Proforma Invoice (PI #)
                  </p>
                  <p className="mt-0.5 text-slate-600 leading-relaxed">
                    Include your Proforma Invoice Number or Vehicle Stock Number (e.g., <span className="font-mono">PJS-8842</span>) in the wire payment reference / memo box.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-[#0F172A] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <div>
                  <p className="font-semibold text-slate-950">
                    Use Correct Transfer Route
                  </p>
                  <p className="mt-0.5 text-slate-600 leading-relaxed">
                    For international Telegraphic Transfers (T/T), provide SWIFT <span className="font-mono font-semibold text-slate-900">BOFAUS3N</span>. For US domestic electronic transfers, provide Routing <span className="font-mono font-semibold text-slate-900">021000322</span>.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-[#0F172A] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <div>
                  <p className="font-semibold text-slate-950">
                    Share Your T/T Remittance Copy
                  </p>
                  <p className="mt-0.5 text-slate-600 leading-relaxed">
                    Once remitted, send the bank receipt / MT103 copy via our Contact Desk or WhatsApp so our export team allocates your vessel slot immediately.
                  </p>
                </div>
              </li>
            </ol>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap gap-2.5 print:hidden">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'contact' })}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                <span>Send Remittance Receipt</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate({ name: 'how-to-buy' })}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-[#F8F9FA] hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                <span>How to Buy</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Office Quick Summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-3">
            <Building2 className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-950">Export Billing &amp; Settlement Desk</p>
              <p>
                Need an updated Proforma Invoice or Port Balance deposit sheet? Message our coordination team on <span className="font-mono text-slate-900">dispatch@pjsventure.jp</span>.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
