import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Copy, Trash2, X } from 'lucide-react';
import { calculateVehicleCif, DESTINATION_PORTS } from '../data/ports';
import {
  CustomerProfile,
  DestinationPort,
  InquirySubmission,
  PortalQuery,
  ShippingMethod,
  Vehicle,
} from '../types/vehicle';
import { useCurrency } from '../utils/currency';

interface InquiryDrawerProps {
  isOpen: boolean;
  vehicles: Vehicle[];
  selectedPort: DestinationPort;
  shippingMethod: ShippingMethod;
  includeInsurance: boolean;
  customerProfile?: CustomerProfile | null;
  customerEmail?: string | null;
  customerName?: string | null;
  onChangePort: (port: DestinationPort) => void;
  onChangeShippingMethod: (method: ShippingMethod) => void;
  onRemoveVehicle: (vehicleId: string) => void;
  onClearVehicles: () => void;
  onSubmitProformaQuery: (
    query: Omit<PortalQuery, 'id' | 'referenceId' | 'status' | 'createdAt'>
  ) => PortalQuery;
  onClose: () => void;
}

export function InquiryDrawer({
  isOpen,
  vehicles,
  selectedPort,
  shippingMethod,
  includeInsurance,
  customerProfile,
  customerEmail,
  customerName,
  onChangePort,
  onChangeShippingMethod,
  onRemoveVehicle,
  onClearVehicles,
  onSubmitProformaQuery,
  onClose,
}: InquiryDrawerProps) {
  const [buyerName, setBuyerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneWhatsApp, setPhoneWhatsApp] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmed, setConfirmed] = useState<
    (InquirySubmission & { fixedPortLabel?: string; isPortBalanceOrder?: boolean }) | null
  >(null);
  const [copied, setCopied] = useState(false);
  const { currency, formatPrice } = useCurrency();

  useEffect(() => {
    const resolvedName = customerProfile?.fullName || customerName || '';
    const resolvedCompany = customerProfile?.companyName || '';
    const resolvedEmail = customerProfile?.email || customerEmail || '';
    const resolvedPhone = customerProfile?.phoneWhatsApp || '';
    if (resolvedName) setBuyerName((prev) => prev || resolvedName);
    if (resolvedCompany) setCompanyName((prev) => prev || resolvedCompany);
    if (resolvedEmail) setEmail((prev) => prev || resolvedEmail);
    if (resolvedPhone) setPhoneWhatsApp((prev) => prev || resolvedPhone);
  }, [customerProfile, customerEmail, customerName]);

  if (!isOpen) return null;

  const isPortBalanceUnit = (v: Vehicle) =>
    v.availability === 'Port Balance' && Boolean((v.portBalancePort || '').trim());

  const allPortBalance =
    vehicles.length > 0 && vehicles.every((v) => isPortBalanceUnit(v));

  const fixedPorts = Array.from(
    new Set(
      vehicles
        .filter(isPortBalanceUnit)
        .map((v) => (v.portBalancePort || '').trim())
        .filter(Boolean)
    )
  );
  const fixedMethods = Array.from(
    new Set(
      vehicles
        .filter(isPortBalanceUnit)
        .map((v) => v.portShippingMethod || 'Ro-Ro Vessel')
    )
  );

  const resolvedPortBalanceMethod: ShippingMethod =
    fixedMethods[0] || 'Ro-Ro Vessel';
  const resolvedPortLabel = allPortBalance
    ? fixedPorts.join(' / ') || `${selectedPort.portName}, ${selectedPort.country}`
    : `${selectedPort.portName}, ${selectedPort.country}`;
  const resolvedShippingMethod: ShippingMethod = allPortBalance
    ? resolvedPortBalanceMethod
    : shippingMethod;

  const totals = vehicles.reduce(
    (acc, v) => {
      if (isPortBalanceUnit(v) && typeof v.portBalanceUsd === 'number' && v.portBalanceUsd > 0) {
        const deposit = typeof v.depositUsd === 'number' ? v.depositUsd : 0;
        return {
          fob: acc.fob + v.fobUsd,
          freight: acc.freight,
          inspection: acc.inspection,
          insurance: acc.insurance,
          cif: acc.cif + v.portBalanceUsd,
          deposit: acc.deposit + deposit,
          originalCif: acc.originalCif + deposit + v.portBalanceUsd,
        };
      }
      const c = calculateVehicleCif(v, selectedPort, shippingMethod, includeInsurance);
      return {
        fob: acc.fob + c.fobUsd,
        freight: acc.freight + c.freightUsd,
        inspection: acc.inspection + c.inspectionFeeUsd,
        insurance: acc.insurance + c.insuranceUsd,
        cif: acc.cif + c.totalCifUsd,
        deposit: acc.deposit,
        originalCif: acc.originalCif + c.totalCifUsd,
      };
    },
    { fob: 0, freight: 0, inspection: 0, insurance: 0, cif: 0, deposit: 0, originalCif: 0 }
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (vehicles.length === 0) {
      setErrorMsg('Please add at least one vehicle to generate a Proforma Invoice.');
      return;
    }
    if (!buyerName.trim() || !email.trim() || !phoneWhatsApp.trim()) {
      setErrorMsg('Please complete your name, email address, and WhatsApp or phone number.');
      return;
    }

    setErrorMsg('');
    const createdQuery = onSubmitProformaQuery({
      type: 'Proforma Cart',
      buyerName: buyerName.trim(),
      companyName: companyName.trim() || 'Private Importer',
      email: email.trim(),
      phoneWhatsApp: phoneWhatsApp.trim(),
      destinationPort: resolvedPortLabel,
      shippingMethod: resolvedShippingMethod,
      subject: allPortBalance
        ? `Port Balance Claim (${vehicles.length} Unit${vehicles.length > 1 ? 's' : ''}): ${vehicles
            .map((v) => `${v.make} ${v.model}`)
            .join(' + ')}`
        : `${vehicles.length} Unit${vehicles.length > 1 ? 's' : ''}: ${vehicles
            .map((v) => `${v.make} ${v.model}`)
            .join(' + ')}`,
      vehicleRefs: vehicles.map((v) => v.stockNo),
      estimatedCifUsd: totals.cif,
      notes: notes.trim() || 'Proforma Invoice requested via multi-unit inquiry cart.',
    });

    const submission: InquirySubmission & {
      fixedPortLabel?: string;
      isPortBalanceOrder?: boolean;
    } = {
      referenceId: createdQuery.referenceId,
      buyerName: buyerName.trim(),
      companyName: companyName.trim() || 'Private Importer',
      email: email.trim(),
      phoneWhatsApp: phoneWhatsApp.trim(),
      port: selectedPort,
      shippingMethod: resolvedShippingMethod,
      fixedPortLabel: resolvedPortLabel,
      isPortBalanceOrder: allPortBalance,
      includeInsurance,
      vehicles: [...vehicles],
      totalFobUsd: totals.fob,
      totalFreightUsd: totals.freight + totals.inspection,
      totalInsuranceUsd: totals.insurance,
      totalCifUsd: totals.cif,
      notes: notes.trim(),
      submittedAt: new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    };

    setConfirmed(submission);
    onClearVehicles();
  };

  const handleCopySummary = () => {
    if (!confirmed) return;
    const destText =
      confirmed.fixedPortLabel ||
      `${confirmed.port.portName}, ${confirmed.port.country}`;
    const lines = [
      `Pjs Venture — ${confirmed.isPortBalanceOrder ? 'Port Balance Claim' : 'Proforma Invoice'} Request ${confirmed.referenceId}`,
      `Buyer: ${confirmed.buyerName} (${confirmed.companyName})`,
      `Destination: ${destText} (${confirmed.shippingMethod})`,
      `Vehicles: ${confirmed.vehicles.map((v) => `${v.year} ${v.make} ${v.model} [${v.stockNo}]`).join('; ')}`,
      `${confirmed.isPortBalanceOrder ? 'Remaining Balance Due' : 'Total Est. CIF'}: ${formatPrice(confirmed.totalCifUsd, { showCode: true })}${
        currency !== 'USD' ? ` (USD $${confirmed.totalCifUsd.toLocaleString()})` : ''
      }`,
    ].join('\n');
    navigator.clipboard?.writeText(lines);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStartNew = () => {
    setConfirmed(null);
    setBuyerName('');
    setCompanyName('');
    setEmail('');
    setPhoneWhatsApp('');
    setNotes('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Proforma Invoice and Export Inquiry"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">
              Proforma Invoice &amp; Export Inquiry
            </h2>
            <p className="text-xs text-slate-500">
              Direct dispatch desk · Yokohama Head Office
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inquiry drawer"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="p-6 flex-1 space-y-6">
          {confirmed ? (
            <div className="space-y-5">
              <div className="p-5 bg-[#F8F9FA] border border-slate-200 rounded-xl">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-mono text-xs font-semibold text-emerald-800">
                      {confirmed.referenceId} — {confirmed.isPortBalanceOrder ? 'Port Balance Claim Sent' : 'Proforma Request Confirmed'}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-950">
                      Thank you, {confirmed.buyerName}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      Our Yokohama export coordinator has reserved your vehicle selection for 48 hours and prepared your{' '}
                      {confirmed.isPortBalanceOrder ? 'B/L Consignee Transfer & Port Balance Invoice' : 'CIF Proforma Invoice'}{' '}
                      for {confirmed.fixedPortLabel || `${confirmed.port.portName}, ${confirmed.port.country}`}.
                    </p>
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Reference Number</span>
                  <span className="font-mono font-semibold text-slate-950">{confirmed.referenceId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    {confirmed.isPortBalanceOrder ? 'Dispatched To Port (Fixed)' : 'Destination Port'}
                  </span>
                  <span className="font-medium text-slate-900">
                    {confirmed.fixedPortLabel || `${confirmed.port.portName}, ${confirmed.port.country}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Shipping Method</span>
                  <span className="font-medium text-slate-900">{confirmed.shippingMethod}</span>
                </div>
                <div className="pt-3 border-t border-slate-200">
                  <span className="block text-xs font-semibold text-slate-500 mb-2">
                    Reserved Stock Units
                  </span>
                  <ul className="space-y-1.5">
                    {confirmed.vehicles.map((v) => (
                      <li key={v.id} className="flex justify-between text-xs">
                        <span className="text-slate-800 font-medium">
                          {v.year} {v.make} {v.model} ({v.stockNo})
                        </span>
                        <span className="font-mono text-slate-700 tabular-nums">
                          {isPortBalanceUnit(v) && v.portBalanceUsd
                            ? `Balance ${formatPrice(v.portBalanceUsd)}`
                            : `FOB ${formatPrice(v.fobUsd)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="pt-3 border-t border-slate-200 space-y-1">
                  <div className="flex justify-between items-baseline">
                    <span className="font-semibold text-slate-950">
                      {confirmed.isPortBalanceOrder ? 'Remaining Balance to Clear' : 'Total Estimated CIF'}
                    </span>
                    <span className="font-mono text-lg font-bold text-[#B91C1C] tabular-nums">
                      {formatPrice(confirmed.totalCifUsd, { showCode: true })}
                    </span>
                  </div>
                  {currency !== 'USD' && (
                    <p className="text-[11px] font-mono text-slate-500 text-right tabular-nums">
                      Base export settlement: USD ${confirmed.totalCifUsd.toLocaleString()}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copied ? 'Copied Reference' : 'Copy Summary'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStartNew}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  Start New Inquiry
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Selected Vehicles */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-sm font-bold text-slate-950">
                    Selected Vehicles ({vehicles.length})
                  </h3>
                  {vehicles.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearVehicles}
                      className="text-xs font-medium text-slate-500 hover:text-[#B91C1C] cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {vehicles.length === 0 ? (
                  <div className="p-6 text-center bg-[#F8F9FA] border border-dashed border-slate-300 rounded-xl">
                    <p className="text-sm font-medium text-slate-700">
                      Your inquiry list is empty.
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Select &ldquo;Add to Quote&rdquo; on any vehicle card to calculate combined shipping and request a Proforma Invoice.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {vehicles.map((v) => {
                      const unitIsPb = isPortBalanceUnit(v);
                      const c = calculateVehicleCif(v, selectedPort, shippingMethod, includeInsurance);
                      const unitMethod = unitIsPb
                        ? v.portShippingMethod || 'Ro-Ro Vessel'
                        : shippingMethod;
                      const unitPriceLabel =
                        unitIsPb && v.portBalanceUsd
                          ? `Balance ${formatPrice(v.portBalanceUsd)}`
                          : `CIF ${formatPrice(c.totalCifUsd)}`;
                      return (
                        <li
                          key={v.id}
                          className="p-3 bg-[#F8F9FA] border border-slate-200 rounded-lg flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-slate-950 truncate">
                              {v.year} {v.make} {v.model}
                            </p>
                            <p className="font-mono text-xs text-slate-500 truncate">
                              {v.stockNo} · {unitIsPb ? v.portBalancePort : v.yardPort} · {unitMethod} · {unitPriceLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveVehicle(v.id)}
                            aria-label={`Remove ${v.make} ${v.model}`}
                            className="p-1.5 text-slate-400 hover:text-[#B91C1C] rounded cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Port & Subtotal */}
              {vehicles.length > 0 && (
                <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-xl space-y-3">
                  {allPortBalance ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="block text-[11px] font-semibold text-slate-500">
                            Dispatched To Port (Fixed)
                          </span>
                          <span className="mt-0.5 block font-semibold text-slate-950">
                            {resolvedPortLabel}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] font-semibold text-slate-500">
                            Shipping Method (Fixed)
                          </span>
                          <span className="mt-0.5 block font-semibold text-slate-950">
                            {fixedMethods.join(' / ')}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200 space-y-1.5 text-xs">
                        {totals.deposit > 0 && (
                          <>
                            <div className="flex justify-between text-slate-600">
                              <span>Original Shipped CIF</span>
                              <span className="font-mono line-through text-slate-400 tabular-nums">
                                {formatPrice(totals.originalCif)}
                              </span>
                            </div>
                            <div className="flex justify-between text-emerald-800">
                              <span>Prior Buyer Deposit Paid</span>
                              <span className="font-mono font-medium tabular-nums">
                                {formatPrice(totals.deposit, { negate: true })}
                              </span>
                            </div>
                          </>
                        )}
                        <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline text-sm font-bold text-slate-950">
                          <span>Remaining Balance to Clear</span>
                          <span className="font-mono text-base text-[#B91C1C] tabular-nums">
                            {formatPrice(totals.cif, { showCode: true })}
                          </span>
                        </div>
                        {currency !== 'USD' && (
                          <p className="text-[11px] font-mono text-slate-500 text-right tabular-nums">
                            Base export invoice: USD ${totals.cif.toLocaleString()}
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className={fixedPorts.length > 0 ? '' : 'sm:col-span-2'}>
                          <label htmlFor="drawer-port" className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Destination Port
                          </label>
                          <select
                            id="drawer-port"
                            value={selectedPort.id}
                            onChange={(e) => {
                              const found = DESTINATION_PORTS.find((p) => p.id === e.target.value);
                              if (found) onChangePort(found);
                            }}
                            className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900"
                          >
                            {DESTINATION_PORTS.map((port) => (
                              <option key={port.id} value={port.id}>
                                {port.portName}, {port.country}
                              </option>
                            ))}
                          </select>
                        </div>
                        {fixedPorts.length === 0 ? (
                          <div>
                            <label htmlFor="drawer-method" className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Shipping Method
                            </label>
                            <select
                              id="drawer-method"
                              value={shippingMethod}
                              onChange={(e) => onChangeShippingMethod(e.target.value as ShippingMethod)}
                              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900"
                            >
                              <option value="Ro-Ro Vessel">Ro-Ro Vessel</option>
                              <option value="Container (20ft)">Container (20ft)</option>
                            </select>
                          </div>
                        ) : (
                          <div>
                            <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Port Deal Dispatch (Fixed)
                            </span>
                            <p className="px-2.5 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-md text-slate-900 truncate">
                              {fixedPorts.join(' / ')} · {fixedMethods.join(' / ')}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-200 space-y-1.5 text-xs">
                        <div className="flex justify-between text-slate-600">
                          <span>Total FOB</span>
                          <span className="font-mono tabular-nums">{formatPrice(totals.fob)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Ocean Freight &amp; Inspection</span>
                          <span className="font-mono tabular-nums">
                            {formatPrice(totals.freight + totals.inspection)}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Marine Cargo Insurance</span>
                          <span className="font-mono tabular-nums">{formatPrice(totals.insurance)}</span>
                        </div>
                        <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline text-sm font-bold text-slate-950">
                          <span>Estimated Total CIF</span>
                          <span className="font-mono text-base text-[#B91C1C] tabular-nums">
                            {formatPrice(totals.cif, { showCode: true })}
                          </span>
                        </div>
                        {currency !== 'USD' && (
                          <p className="text-[11px] font-mono text-slate-500 text-right tabular-nums">
                            Base export invoice: USD ${totals.cif.toLocaleString()}
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Buyer Contact Form */}
              <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-slate-200">
                <h3 className="font-display text-sm font-bold text-slate-950">
                  Consignee &amp; Buyer Details
                </h3>

                {errorMsg && (
                  <p role="alert" className="p-3 text-xs font-medium text-[#991B1B] bg-red-50 border border-red-200 rounded-lg">
                    {errorMsg}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="buyer-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      id="buyer-name"
                      type="text"
                      required
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="e.g. Samuel Ochieng"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="company-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Dealership / Company
                    </label>
                    <input
                      id="company-name"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="buyer-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Email Address *
                    </label>
                    <input
                      id="buyer-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="buyer-phone" className="block text-xs font-medium text-slate-700 mb-1">
                      WhatsApp / Phone *
                    </label>
                    <input
                      id="buyer-phone"
                      type="tel"
                      required
                      value={phoneWhatsApp}
                      onChange={(e) => setPhoneWhatsApp(e.target.value)}
                      placeholder="+254 700 000 000"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="buyer-notes" className="block text-xs font-medium text-slate-700 mb-1">
                    Inspection or Consignee Notes
                  </label>
                  <textarea
                    id="buyer-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Specify consignee name for Bill of Lading or preferred inspection agency..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors cursor-pointer"
                >
                  Confirm &amp; Generate Proforma Request
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
