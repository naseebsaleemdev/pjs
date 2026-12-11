import { useMemo, useState } from 'react';
import { ChevronDown, ArrowRight } from 'lucide-react';
import { DestinationPort, PageRoute } from '../types/vehicle';

export type FaqCategory =
  | 'All Topics'
  | 'Customs & Duties'
  | 'Inspection Certificates'
  | 'Payment Terms'
  | 'Shipping & Documents';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'All Topics'>;
  question: string;
  answer: string;
}

interface HomeFaqSectionProps {
  selectedPort: DestinationPort;
  onNavigate: (route: PageRoute) => void;
  onOpenInquiry: () => void;
}

const FAQ_CATEGORIES: FaqCategory[] = [
  'All Topics',
  'Customs & Duties',
  'Inspection Certificates',
  'Payment Terms',
  'Shipping & Documents',
];

const HOME_FAQ_ITEMS: FaqItem[] = [
  {
    id: 'customs-cif-vs-duty',
    category: 'Customs & Duties',
    question: 'Are destination customs duties and import taxes included in the CIF price?',
    answer:
      'No. Your quoted CIF price covers the vehicle FOB cost in Japan, Japanese export customs deregistration, mandatory pre-export inspection, ocean freight to your destination port, and marine transit insurance. Local import duty, VAT/excise tax, port terminal handling charges (THC), and clearing agent fees are assessed by your country customs authority upon vessel arrival.',
  },
  {
    id: 'customs-age-steering',
    category: 'Customs & Duties',
    question: 'How are manufacture year age limits and RHD / LHD rules checked before shipping?',
    answer:
      'Destination customs enforce strict manufacture-date caps (for example, 8 years for Kenya KEBS, 5 years for Bangladesh, 6 years for Jamaica, and LHD requirements for GCC local plates). Every vehicle listing checks your selected port rules automatically, and our Yokohama desk verifies the exact Japanese Export Certificate registration month before issuing a Proforma Invoice.',
  },
  {
    id: 'customs-clearance-docs',
    category: 'Customs & Duties',
    question: 'Which official documents do you provide for smooth customs valuation and clearance?',
    answer:
      'Every export shipment includes an Original Bill of Lading (B/L), Japanese Export Certificate (Deregistration) with certified English translation, itemized Commercial Invoice showing FOB and freight separately for customs duty calculation, Pre-Export Inspection Certificate, and Marine Insurance Policy.',
  },
  {
    id: 'inspection-agencies',
    category: 'Inspection Certificates',
    question: 'Which inspection certificates (JEVIC, JAAI, QISJ, MAF) are issued prior to sailing?',
    answer:
      'Inspections are matched strictly to your port authority requirements—including JEVIC or QISJ roadworthiness for East & Southern Africa and the Caribbean, JAAI certification where specified, and MAF / DAFF biosecurity cleaning for New Zealand and Australia. Radiation screening is performed on all units leaving Japanese yards.',
  },
  {
    id: 'inspection-odometer',
    category: 'Inspection Certificates',
    question: 'How does PJS Ventures guarantee genuine odometer mileage and auction grades?',
    answer:
      'Mileage is cross-checked across three independent Japanese records: the original auction inspection sheet (USS, TAA, HAA, JAA), the MLIT Ministry Export Certificate showing the last two Shaken inspection odometer readings, and physical JEVIC/JAAI verification prior to vessel loading.',
  },
  {
    id: 'inspection-fail-policy',
    category: 'Inspection Certificates',
    question: 'What happens if a vehicle fails pre-export inspection or radiation screening?',
    answer:
      'No non-compliant vehicle is ever loaded onboard. If minor mechanical items, tires, or biosecurity cleaning are flagged during JEVIC/JAAI testing, our Yokohama service bay rectifies them at yard cost and re-tests—or replaces/refunds the reservation if a structural issue is discovered.',
  },
  {
    id: 'payment-methods',
    category: 'Payment Terms',
    question: 'What payment methods and bank transfer terms do you accept?',
    answer:
      'All exports settle via Telegraphic Transfer (T/T Bank Wire) or ACH directly to our verified Bank of America corporate account under beneficiary PJS Ventures (Account: 483102761013, Routing: 021000322, SWIFT: BOFAUS3N). Approved dealership bulk accounts may also arrange irrevocable Letters of Credit (L/C). Never wire funds to personal accounts.',
  },
  {
    id: 'payment-deposit-schedule',
    category: 'Payment Terms',
    question: 'How does payment timing work for Japan Yard stock vs. Port Deals?',
    answer:
      'For Japan Yard units, confirming a Proforma Invoice locks the vehicle for 48–72 hours; once your T/T wire (or approved booking deposit for auction/staging units) clears, we schedule inspection and Ro-Ro loading, with full balance required before Original Bill of Lading courier dispatch. For Port Deals (Port Balance units), you pay the booking deposit upfront and settle the Port Balance upon vessel arrival.',
  },
  {
    id: 'payment-no-hidden-fees',
    category: 'Payment Terms',
    question: 'Are there any undisclosed fees after my Proforma Invoice is issued?',
    answer:
      'Never. Your Proforma Invoice itemizes vehicle FOB value, ocean freight, pre-export inspection, and optional marine transit insurance to the exact dollar. Port Deals also display exact deposit vs. arrival balance splits upfront.',
  },
  {
    id: 'shipping-roro-vs-container',
    category: 'Shipping & Documents',
    question: 'Should I choose Ro-Ro Vessel or 20ft Container shipping?',
    answer:
      'Ro-Ro (Roll-on/Roll-off) is the most economical weekly option for drivable passenger cars, SUVs, and commercial vans. A sealed 20ft or 40ft container is ideal for high-value luxury vehicles, multi-unit dealer consolidation (2–3 compact cars per 40ft), or routes without direct Ro-Ro calls.',
  },
  {
    id: 'shipping-dhl-timeline',
    category: 'Shipping & Documents',
    question: 'When are Original Bills of Lading and Export Certificates dispatched via DHL?',
    answer:
      'Once full payment clears and the vessel departs Yokohama, Nagoya, Kobe, or Hakata, original customs documents are dispatched via DHL Express within 5–7 business days. Your courier tracking number and digital scan copies appear automatically inside your Customer Portal.',
  },
];

export function HomeFaqSection({
  selectedPort,
  onNavigate,
  onOpenInquiry,
}: HomeFaqSectionProps) {
  const [activeCategory, setActiveCategory] = useState<FaqCategory>('All Topics');
  const [openIds, setOpenIds] = useState<string[]>([
    'customs-cif-vs-duty',
    'inspection-agencies',
    'payment-methods',
  ]);

  const filteredFaqs = useMemo(() => {
    if (activeCategory === 'All Topics') return HOME_FAQ_ITEMS;
    return HOME_FAQ_ITEMS.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allVisibleOpen =
    filteredFaqs.length > 0 && filteredFaqs.every((item) => openIds.includes(item.id));

  const handleToggleExpandAll = () => {
    const visibleIds = filteredFaqs.map((item) => item.id);
    if (allVisibleOpen) {
      setOpenIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setOpenIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  return (
    <section
      id="faq"
      aria-labelledby="homepage-faq-heading"
      className="bg-white border-t border-slate-200"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Editorial Summary & Export Reference */}
          <div className="lg:col-span-4 space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#B91C1C]">
                Importer Knowledge Base
              </p>
              <h2
                id="homepage-faq-heading"
                className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight [text-wrap:balance]"
              >
                Frequently Asked Questions
              </h2>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Clear answers on customs duties, JEVIC / JAAI pre-export inspections, corporate wire payment terms, and DHL document dispatch before you reserve a vehicle.
              </p>
            </div>

            {/* Active Port Quick Compliance Snapshot */}
            <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl divide-y divide-slate-200">
              <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-500">Selected Port</span>
                <span className="font-semibold text-slate-950 text-right">
                  {selectedPort.portName}, {selectedPort.country}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-500">Mandatory Inspection</span>
                <span className="font-mono font-semibold text-slate-900 text-right">
                  {selectedPort.mandatoryInspection}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-500">Est. Maritime Transit</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums text-right">
                  {selectedPort.transitDays}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-500">Official Settlement</span>
                <span className="font-mono font-semibold text-slate-900 text-right">
                  T/T Bank Wire · L/C
                </span>
              </div>
            </div>

            {/* Direct Action Links */}
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={onOpenInquiry}
                className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Ask Our Export Desk
              </button>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'page', slug: 'bank-information' })}
                  className="inline-flex items-center gap-1 font-medium text-slate-800 hover:text-[#B91C1C] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <span>Bank Details</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'page', slug: 'help-center' })}
                  className="inline-flex items-center gap-1 font-medium text-slate-800 hover:text-[#B91C1C] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <span>Full Help Center</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Topic Filter + Accordion List */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Filter FAQ by import topic"
                className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg overflow-x-auto"
              >
                {FAQ_CATEGORIES.map((category) => {
                  const isActive = activeCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveCategory(category)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-slate-950 font-semibold shadow-sm'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleToggleExpandAll}
                className="self-start sm:self-auto px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-[#B91C1C] bg-white border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {allVisibleOpen ? 'Collapse All' : 'Expand All'}
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
              {filteredFaqs.map((item, idx) => {
                const isOpen = openIds.includes(item.id);
                const panelId = `faq-panel-${item.id}`;
                const buttonId = `faq-trigger-${item.id}`;
                const indexLabel = String(idx + 1).padStart(2, '0');

                return (
                  <div key={item.id} className="bg-white">
                    <h3 className="m-0">
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(item.id)}
                        className="w-full px-5 py-4 sm:px-6 sm:py-5 text-left flex items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B91C1C]"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-semibold text-[#B91C1C] tabular-nums">
                              {indexLabel}.
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-600">
                              {item.category}
                            </span>
                          </div>
                          <p className="font-display text-sm sm:text-base font-bold text-slate-950 leading-snug">
                            {item.question}
                          </p>
                        </div>

                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 shrink-0 mt-1.5 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#B91C1C]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </h3>

                    {isOpen && (
                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        className="px-5 pb-5 sm:px-6 sm:pb-6 pt-0 text-sm text-slate-600 leading-relaxed"
                      >
                        <div className="pt-2 border-t border-slate-100 max-w-3xl">
                          {item.answer}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
