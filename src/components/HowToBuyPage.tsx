import { useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Building2,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  FileCheck2,
  FileText,
  Gavel,
  Globe2,
  HelpCircle,
  PackageCheck,
  Plane,
  Search,
  ShieldCheck,
  Ship,
} from 'lucide-react';
import { DESTINATION_PORTS } from '../data/ports';
import { DestinationPort, PageRoute } from '../types/vehicle';
import { useCurrency } from '../utils/currency';
import { ExportProcessSection } from './ExportProcessSection';

interface HowToBuyPageProps {
  mode?: 'how-to-buy' | 'ports';
  selectedPort: DestinationPort;
  onSelectPort: (port: DestinationPort) => void;
  onNavigate?: (route: PageRoute) => void;
  onBackToStock: () => void;
}

interface BuyingStep {
  id: string;
  number: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  summary: string;
  bullets: Array<{ heading: string; detail: string }>;
}

const BUYING_STEPS: BuyingStep[] = [
  {
    id: 'step-1-order',
    number: '01',
    shortLabel: 'Order',
    title: 'Step 1: Search & Order Your Vehicle',
    subtitle: 'Choose directly from verified Japan stock or place a live Japanese auto auction bid',
    summary:
      'Browse our real-time Japan Yard and Port Balance inventory using Make, Model, Year, Body Type, Steering, and Destination Port filters. Inspect full gallery photos, specifications, and the translated Vehicle Information / Auction Sheet before ordering.',
    bullets: [
      {
        heading: 'Buy from Ready Stock (Japan Yards & Port Deals)',
        detail:
          'Compare exact FOB and live CIF landed pricing to your destination port via Ro-Ro Vessel or 20ft Container, then click Request Quote / Add to Inquiry List.',
      },
      {
        heading: 'Request a Custom Estimate (CIF Quote)',
        detail:
          'Select your country and port on any listing to see itemized Vehicle FOB, Ocean Freight, Pre-Export Inspection, and Marine Insurance before reserving.',
      },
      {
        heading: 'Direct Japan Auto Auction Order',
        detail:
          'Looking for a specific grade, mileage, or color? Submit a custom Auction Request and our Yokohama bidding desk sources directly from USS Tokyo, TAA, HAA Kobe, and JU Auctions.',
      },
    ],
  },
  {
    id: 'step-2-reservation',
    number: '02',
    shortLabel: 'Reservation',
    title: 'Step 2: Reservation & Proforma Invoice (PI)',
    subtitle: 'Lock your unit and total landed CIF price with an official Proforma Invoice',
    summary:
      'Once our export coordinator confirms vehicle availability and your destination port requirements, we reserve the unit exclusively under your name and issue an official Proforma Invoice (PI).',
    bullets: [
      {
        heading: '48-Hour Inventory Hold',
        detail:
          'Your chosen stock unit is placed on temporary hold while you finalize Telegraphic Transfer (T/T) remittance at your local bank.',
      },
      {
        heading: 'Complete Itemized Cost Breakdown',
        detail:
          'Your Proforma Invoice specifies full vehicle chassis/stock identifiers, FOB value, ocean freight, mandatory inspection fee (JEVIC / QISJ / JAAI), and verified Bank of America wire details.',
      },
      {
        heading: 'Import Compliance Check',
        detail:
          'Our export desk verifies year-of-manufacture limits, RHD/LHD regulations, and pre-shipment inspection rules for your port before you remit funds.',
      },
    ],
  },
  {
    id: 'step-3-payment',
    number: '03',
    shortLabel: 'Make Payment',
    title: 'Step 3: Make the Payment',
    subtitle: 'Settle safely via corporate bank wire transfer (T/T) or approved L/C',
    summary:
      'Complete payment according to the instructions printed on your Proforma Invoice and share the bank remittance receipt (T/T copy) with your PJS Ventures sales coordinator for immediate allocation.',
    bullets: [
      {
        heading: 'Telegraphic Transfer (Bank Wire / T/T)',
        detail:
          'Send funds directly to PJS Ventures corporate account at Bank of America (SWIFT: BOFAUS3N, Routing: 021000322). Always quote your Proforma Invoice Reference ID in the wire remarks.',
      },
      {
        heading: 'Irrevocable Letter of Credit (L/C)',
        detail:
          'Available for repeat dealership partners and bulk commercial multi-unit shipments upon prior export desk approval.',
      },
      {
        heading: 'Port Balance Split Payment',
        detail:
          'For pre-shipped Port Balance deals already on water or parked at your regional port, reserve with an initial deposit and settle the remaining balance prior to document release.',
      },
    ],
  },
  {
    id: 'step-4-shipment',
    number: '04',
    shortLabel: 'Shipment',
    title: 'Step 4: Pre-Export Inspection & Shipment',
    subtitle: 'Yard preparation, export deregistration, vessel loading, and DHL document dispatch',
    summary:
      'As soon as your payment clears, our Yokohama operations team completes mandatory pre-export certification, clears Japanese customs, and books the earliest vessel to your port.',
    bullets: [
      {
        heading: 'Mandatory Pre-Export Inspection',
        detail:
          'Units undergo odometer verification, radiation screening, and mechanical roadworthiness inspection (JEVIC, QISJ, or JAAI) required by your destination customs authority.',
      },
      {
        heading: 'Japanese Export Deregistration & Vessel Loading',
        detail:
          'We process the official Export Certificate (with English translation) and load the unit onto the scheduled Ro-Ro vessel or 20ft/40ft container from Yokohama, Nagoya, Kobe, or Hakata.',
      },
      {
        heading: 'Original Shipping Documents via DHL Express',
        detail:
          'Immediately after sailing, we send tracking confirmation and dispatch the Original Bill of Lading (B/L), Export Certificate, Commercial Invoice, and Inspection Certificate via DHL Express.',
      },
    ],
  },
  {
    id: 'step-5-customs',
    number: '05',
    shortLabel: 'Customs Clearance',
    title: 'Step 5: Customs Clearance & Port Delivery',
    subtitle: 'Present your DHL shipping documents and clear your vehicle smoothly at arrival',
    summary:
      'Upon vessel arrival at your destination port, appoint a licensed local clearing agent (or visit your port customs office) with your original DHL document packet to complete clearance and registration.',
    bullets: [
      {
        heading: 'Documents Required at Destination Port',
        detail:
          'Original Bill of Lading (B/L), Japanese Export Certificate + English Translation, Commercial Invoice, and JEVIC / QISJ / JAAI Inspection Certificate.',
      },
      {
        heading: 'Duties, Taxes & Port Handling',
        detail:
          'Settle local import duties, VAT/excise charges, and terminal storage fees according to your country’s customs tariff schedule.',
      },
      {
        heading: 'Final Release & Registration',
        detail:
          'Once customs issues the port release order, collect your vehicle directly from the terminal or arrange carrier delivery to your dealership or home.',
      },
    ],
  },
];

const PAYMENT_OPTIONS = [
  {
    title: 'Telegraphic Transfer (T/T)',
    badge: 'Standard · Worldwide',
    detail:
      'Direct bank-to-bank USD wire to PJS Ventures corporate account at Bank of America (SWIFT: BOFAUS3N, Routing: 021000322). Clears in 1–3 banking days.',
    icon: Building2,
  },
  {
    title: 'Irrevocable L/C',
    badge: 'Dealers & Fleet Orders',
    detail:
      'At-sight Letter of Credit supported for licensed automotive dealers and institutional fleet purchases of 3+ units.',
    icon: FileCheck2,
  },
  {
    title: 'Port Balance Deposit',
    badge: 'In-Transit & Port Stock',
    detail:
      'Lock pre-shipped vehicles arriving at major ports with an upfront booking deposit and clear the balance upon vessel arrival.',
    icon: CreditCard,
  },
];

const BUYING_FAQS = [
  {
    q: 'How long is a vehicle reserved once my Proforma Invoice is issued?',
    a: 'Your selected unit is held for 48 business hours from Proforma Invoice issuance so you can complete your bank wire transfer. Share your bank T/T swift copy on WhatsApp or email to extend allocation while funds clear.',
  },
  {
    q: 'What is the difference between FOB and CIF price?',
    a: 'FOB (Free On Board) covers the vehicle price plus Japanese export deregistration and loading at the Japan departure port. CIF (Cost, Insurance & Freight) adds ocean shipping to your chosen destination port plus marine transit insurance.',
  },
  {
    q: 'Which documents do I receive via DHL after the ship departs?',
    a: 'Every shipped vehicle includes the Original Bill of Lading (B/L), Japanese Export Certificate (original + English translation), Commercial Invoice, and mandatory pre-export inspection certificate (JEVIC, QISJ, or JAAI).',
  },
  {
    q: 'Can you help if I do not see my exact car model in ready stock?',
    a: 'Yes. Use our Car Auction page to submit your target make, model, year range, mileage limit, and budget. Our Yokohama buyers bid on 140,000+ weekly vehicles across USS, TAA, HAA, and JU auction houses with translated auction sheets.',
  },
  {
    q: 'How do I check my country’s vehicle age limit and inspection rules?',
    a: 'Select your destination port in the Freight & Transit Checker on this page or message our export team on WhatsApp before ordering—we verify year-of-registration limits and mandatory inspection agencies upfront.',
  },
  {
    q: 'Do you accept payments to personal accounts or third parties?',
    a: 'No. PJS Ventures strictly accepts payments only to our verified Bank of America corporate account (Account: 483102761013, SWIFT: BOFAUS3N). Always match beneficiary PJS Ventures and your Proforma Invoice Reference ID before transferring funds.',
  },
];

export function HowToBuyPage({
  mode = 'how-to-buy',
  selectedPort,
  onSelectPort,
  onNavigate,
  onBackToStock,
}: HowToBuyPageProps) {
  const { formatPrice } = useCurrency();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [activeStepId, setActiveStepId] = useState<string>(BUYING_STEPS[0].id);

  const jumpToSection = (id: string) => {
    setActiveStepId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (mode === 'ports') {
    return (
      <div className="space-y-6">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 mb-4">
            <button
              type="button"
              onClick={onBackToStock}
              className="hover:text-[#B91C1C] cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span className="font-medium text-slate-900">Shipping Ports &amp; Freight Schedule</span>
          </nav>

          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#B91C1C]">
                PJS Ventures Maritime Logistics
              </p>
              <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                Global Destination Ports &amp; Ocean Freight Rates
              </h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Select your arrival port to automatically calculate live Ro-Ro and 20ft container CIF prices across all Japan Yard and Port Balance vehicles.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'how-to-buy' })}
                  className="px-4 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  How to Buy Guide
                </button>
              )}
              <button
                type="button"
                onClick={onBackToStock}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Browse Ready Stock
              </button>
            </div>
          </div>
        </div>

        <ExportProcessSection
          selectedPort={selectedPort}
          onSelectPort={(port) => {
            onSelectPort(port);
            onBackToStock();
          }}
        />
      </div>
    );
  }

  return (
    <div className="bg-[#F8F9FA]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
          <button
            type="button"
            onClick={onBackToStock}
            className="hover:text-[#B91C1C] cursor-pointer"
          >
            Home
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span className="text-slate-500">Buying Process</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-semibold text-slate-900">How to Buy</span>
        </nav>

        {/* SBT-Style Clean Support Header + Action Bar */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold text-[#B91C1C]">
                PJS Ventures Co., Ltd. · Export Buying Guide
              </p>
              <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight [text-wrap:balance]">
                How to Buy Japanese Used Vehicles Worldwide
              </h1>
              <p className="mt-2.5 text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                Buying directly from Japan is simple and transparent. Follow our 5-step export process—from selecting a verified vehicle and receiving your Proforma Invoice to pre-export inspection, Ro-Ro ocean shipping, and customs clearance at your port.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onNavigate ? onNavigate({ name: 'used-cars' }) : onBackToStock()
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>Browse Ready Stock</span>
              </button>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'auction' })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Gavel className="w-4 h-4" aria-hidden="true" />
                  <span>Auction Order</span>
                </button>
              )}
            </div>
          </div>

          {/* Interactive 5-Step Horizontal Flow Overview (SBT Japan Style) */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 mb-4">
              5-Step Buying Process — Click any step to jump directly to details
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {BUYING_STEPS.map((step, index) => {
                const isCurrent = activeStepId === step.id;
                const StepIcon =
                  index === 0
                    ? Car
                    : index === 1
                      ? FileText
                      : index === 2
                        ? CreditCard
                        : index === 3
                          ? Ship
                          : PackageCheck;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => jumpToSection(step.id)}
                    className={`group relative text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-[#B91C1C]/[0.04] border-[#B91C1C]'
                        : 'bg-[#F8F9FA] border-slate-200 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-lg font-mono text-xs font-bold tabular-nums ${
                          isCurrent
                            ? 'bg-[#B91C1C] text-white'
                            : 'bg-slate-900 text-white group-hover:bg-[#B91C1C]'
                        } transition-colors`}
                      >
                        {step.number}
                      </span>
                      <StepIcon
                        className={`w-4 h-4 ${
                          isCurrent ? 'text-[#B91C1C]' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-3 font-display text-sm font-bold text-slate-950">
                      {step.shortLabel}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                      {step.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Quick Sticky-Free Anchor Subnav + Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Main Column: All 5 Buying Steps + Payment Methods + FAQ */}
          <div className="lg:col-span-8 space-y-6">
            {BUYING_STEPS.map((step, idx) => (
              <article
                key={step.id}
                id={step.id}
                className="scroll-mt-24 bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-start gap-4 pb-4 border-b border-slate-200">
                  <div className="w-11 h-11 rounded-lg bg-[#B91C1C] text-white font-mono text-base font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {step.number}
                  </div>
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950">
                      {step.title}
                    </h2>
                    <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
                      {step.subtitle}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">
                  {step.summary}
                </p>

                <div className="space-y-3">
                  {step.bullets.map((b) => (
                    <div
                      key={b.heading}
                      className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-lg flex items-start gap-3"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="text-sm font-semibold text-slate-950">
                          {b.heading}
                        </h3>
                        <p className="mt-1 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                          {b.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Step-Specific Visual Proof / Sub-Panel */}
                {idx === 0 && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate
                          ? onNavigate({ name: 'used-cars' })
                          : onBackToStock()
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                    >
                      <span>Search Available Cars</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    {onNavigate && (
                      <>
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'port-deals' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                        >
                          <span>View Port Balance Deals</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'auction' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer transition-colors"
                        >
                          <span>Submit Auction Order</span>
                        </button>
                      </>
                    )}
                  </div>
                )}

                {idx === 1 && (
                  <div className="p-4 bg-white border border-slate-200 rounded-lg">
                    <p className="text-xs font-semibold text-slate-900 mb-2.5">
                      Sample Proforma Invoice (PI) Checklist
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                      <span>· Buyer Name, Company &amp; Delivery Address</span>
                      <span>· Stock Number &amp; Chassis Code</span>
                      <span>· Destination Port &amp; Vessel Type (Ro-Ro / Container)</span>
                      <span>· Verified Bank of America Account (PJS Ventures) &amp; Reference ID</span>
                    </div>
                  </div>
                )}

                {idx === 2 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {PAYMENT_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        return (
                          <div
                            key={opt.title}
                            className="p-4 bg-white border border-slate-200 rounded-lg space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Icon
                                className="w-4 h-4 text-[#B91C1C] shrink-0"
                                aria-hidden="true"
                              />
                              <span className="text-[11px] font-medium text-slate-500">
                                {opt.badge}
                              </span>
                            </div>
                            <h4 className="font-display text-xs font-bold text-slate-950">
                              {opt.title}
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {opt.detail}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="bg-[#0F172A] px-4 py-3 text-white flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                            Official Remittance Account
                          </p>
                          <h4 className="font-display text-sm font-bold text-white">
                            Bank of America — PJS Ventures
                          </h4>
                        </div>
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate({ name: 'page', slug: 'bank-information' })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-amber-300 hover:bg-amber-200 rounded-lg cursor-pointer transition-colors"
                          >
                            <span>Copy Wire Details</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 text-xs bg-[#F8F9FA]">
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <dt className="text-[11px] text-slate-500">Bank Name</dt>
                          <dd className="mt-0.5 font-semibold text-slate-950">Bank of America</dd>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <dt className="text-[11px] text-slate-500">Business Account</dt>
                          <dd className="mt-0.5 font-semibold text-slate-950">PJS Ventures</dd>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <dt className="text-[11px] text-slate-500">Bank Account</dt>
                          <dd className="mt-0.5 font-mono font-bold text-slate-950 tabular-nums">483102761013</dd>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <dt className="text-[11px] text-slate-500">Electronic Transfers Routing</dt>
                          <dd className="mt-0.5 font-mono font-bold text-slate-950 tabular-nums">021000322</dd>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <dt className="text-[11px] text-slate-500">SWIFT Code</dt>
                          <dd className="mt-0.5 font-mono font-bold text-slate-950">BOFAUS3N</dd>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <dt className="text-[11px] text-slate-500">Bank Address</dt>
                          <dd className="mt-0.5 font-semibold text-slate-950">11 Forest Ave, Glen Cove, NY 11542</dd>
                        </div>
                      </dl>
                    </div>

                    <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <ShieldCheck
                          className="w-4 h-4 text-amber-800 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <p className="text-xs text-amber-950 leading-relaxed">
                          <strong>Buyer Payment Security Notice:</strong> PJS Ventures only accepts bank transfers to our official Bank of America corporate account under beneficiary{' '}
                          <span className="font-mono font-semibold">PJS Ventures</span> (SWIFT: <span className="font-mono font-semibold">BOFAUS3N</span>). Never wire funds to personal accounts.
                        </p>
                      </div>
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'page', slug: 'bank-information' })}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          <span>Bank Information</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {idx === 3 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {[
                      { icon: ShieldCheck, label: 'JEVIC / QISJ', note: 'Pre-Export Check' },
                      { icon: FileText, label: 'Deregistration', note: 'Export Certificate' },
                      { icon: Ship, label: 'Ro-Ro / 20ft', note: 'Earliest Vessel' },
                      { icon: Plane, label: 'DHL Express', note: 'Original B/L Docs' },
                    ].map((milestone) => {
                      const MIcon = milestone.icon;
                      return (
                        <div
                          key={milestone.label}
                          className="p-3 bg-white border border-slate-200 rounded-lg text-center space-y-1"
                        >
                          <MIcon
                            className="w-4 h-4 text-[#B91C1C] mx-auto"
                            aria-hidden="true"
                          />
                          <p className="text-xs font-bold text-slate-950">
                            {milestone.label}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {milestone.note}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {idx === 4 && (
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    {onNavigate && (
                      <>
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'ports' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                        >
                          <Anchor className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Check Destination Ports &amp; Rates</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({ name: 'page', slug: 'chassis-check' })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                        >
                          <span>Verify VIN / Chassis Report</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </article>
            ))}

            {/* Frequently Asked Questions Accordion (SBT Support Style) */}
            <section
              id="buying-faqs"
              className="scroll-mt-24 bg-white border border-slate-200 rounded-xl p-6 sm:p-7"
            >
              <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200">
                <HelpCircle className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950">
                    Frequently Asked Import Questions
                  </h2>
                  <p className="text-xs text-slate-500">
                    Common questions from first-time importers and dealership buyers
                  </p>
                </div>
              </div>

              <div className="mt-4 divide-y divide-slate-200">
                {BUYING_FAQS.map((item, idx) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div key={item.q} className="py-3.5 first:pt-1 last:pb-1">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="w-full flex items-center justify-between gap-4 text-left cursor-pointer group"
                      >
                        <span className="font-display text-sm font-semibold text-slate-950 group-hover:text-[#B91C1C] transition-colors">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
                            isOpen ? 'rotate-180 text-[#B91C1C]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed pr-6">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Sidebar Column: Step Index + Live Destination Port Calculator + Direct Desk Contact */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
            {/* Quick Section Navigation */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="font-display text-sm font-bold text-slate-950 pb-3 border-b border-slate-200">
                Buying Process Contents
              </h2>
              <nav aria-label="Buying process steps" className="mt-3 space-y-1">
                {BUYING_STEPS.map((step) => {
                  const active = activeStepId === step.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => jumpToSection(step.id)}
                      className={`w-full px-3 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-red-50 text-[#B91C1C] font-semibold'
                          : 'text-slate-700 hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <span className="font-mono text-[11px] tabular-nums opacity-80">
                          {step.number}
                        </span>
                        <span className="truncate">{step.shortLabel}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => jumpToSection('buying-faqs')}
                  className={`w-full px-3 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    activeStepId === 'buying-faqs'
                      ? 'bg-red-50 text-[#B91C1C] font-semibold'
                      : 'text-slate-700 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className="font-mono text-[11px] opacity-80">FAQ</span>
                    <span>Import Questions</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
                </button>
              </nav>
            </div>

            {/* Interactive Destination Port & Freight Estimator */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <Globe2 className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-slate-950">
                  Check Your Port Freight &amp; Transit
                </h2>
              </div>

              <div>
                <label
                  htmlFor="howtobuy-port-select"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Select Destination Port
                </label>
                <select
                  id="howtobuy-port-select"
                  value={selectedPort.id}
                  onChange={(e) => {
                    const found = DESTINATION_PORTS.find((p) => p.id === e.target.value);
                    if (found) onSelectPort(found);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
                >
                  {DESTINATION_PORTS.map((port) => (
                    <option key={port.id} value={port.id}>
                      {port.portName}, {port.country}
                    </option>
                  ))}
                </select>
              </div>

              <dl className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 bg-[#F8F9FA] border border-slate-200 rounded-lg">
                  <dt className="text-[11px] text-slate-500">Ro-Ro Rate (/m³)</dt>
                  <dd className="mt-0.5 font-mono font-bold text-slate-950 tabular-nums">
                    {formatPrice(selectedPort.roroRatePerM3)}
                  </dd>
                </div>
                <div className="p-3 bg-[#F8F9FA] border border-slate-200 rounded-lg">
                  <dt className="text-[11px] text-slate-500">20ft Container</dt>
                  <dd className="mt-0.5 font-mono font-bold text-slate-950 tabular-nums">
                    {formatPrice(selectedPort.containerFlatUsd)}
                  </dd>
                </div>
                <div className="p-3 bg-[#F8F9FA] border border-slate-200 rounded-lg">
                  <dt className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>Transit Time</span>
                  </dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {selectedPort.transitDays}
                  </dd>
                </div>
                <div className="p-3 bg-[#F8F9FA] border border-slate-200 rounded-lg">
                  <dt className="text-[11px] text-slate-500">Inspection</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 truncate" title={selectedPort.mandatoryInspection}>
                    {selectedPort.mandatoryInspection}
                  </dd>
                </div>
              </dl>

              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'ports' })}
                  className="w-full py-2 px-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Open Full A–Z Port Directory →
                </button>
              )}
            </div>

            {/* Need Help Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-slate-950">
                Need Personal Export Assistance?
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Our Yokohama export specialists verify country import age rules, calculate exact landed CIF totals, and issue your Proforma Invoice within minutes.
              </p>
              <div className="text-xs font-mono text-slate-700 space-y-1 pt-1">
                <p>Yokohama HQ · Japan Export Desk</p>
                <p className="text-slate-500">dispatch@pjsventure.jp</p>
              </div>
              <div className="pt-1 flex flex-col gap-2">
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'contact' })}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors cursor-pointer"
                  >
                    Contact Export Desk
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onNavigate ? onNavigate({ name: 'used-cars' }) : onBackToStock()
                  }
                  className="w-full py-2 px-4 text-xs font-semibold text-slate-700 bg-[#F8F9FA] hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Browse Ready Stock
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
