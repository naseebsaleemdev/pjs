export type CarOptionDiagramZone =
  | 'dash-climate'
  | 'dash-center'
  | 'steering-wheel'
  | 'push-start'
  | 'door-window'
  | 'power-seat'
  | 'slide-door'
  | 'tailgate'
  | 'front-lights'
  | 'front-aero-grille'
  | 'side-aero-mirror'
  | 'rear-aero'
  | 'roof-panel'
  | 'wheels'
  | 'airbags'
  | 'body-new-shape';

export function CarOptionDiagram({
  zone,
  label,
}: {
  zone: CarOptionDiagramZone;
  label: string;
}) {
  return (
    <div className="border-[1.5px] border-[#DC2626] rounded-lg bg-white p-2 overflow-hidden">
      <svg
        viewBox="0 0 240 132"
        className="w-full h-auto block"
        role="img"
        aria-label={`${label} car location diagram`}
      >
        {/* Cockpit Dashboard Drawings */}
        {(zone === 'dash-climate' ||
          zone === 'dash-center' ||
          zone === 'steering-wheel' ||
          zone === 'push-start' ||
          zone === 'airbags') && (
          <g fill="none" stroke="#64748B" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
            {/* Windshield & A-pillars */}
            <path d="M20 42 L48 16 L192 16 L220 42" />
            <path d="M18 46 Q120 30 222 46 L216 94 Q120 84 24 94 Z" />
            {/* Center console & shifter */}
            <path d="M92 90 L98 54 L142 54 L148 90 L138 122 L102 122 Z" />
            <rect x="112" y="96" width="16" height="14" rx="2" />
            <circle cx="120" cy="103" r="3" />
            {/* Center Infotainment Screen */}
            <rect x="103" y="42" width="34" height="20" rx="2.5" fill="#F8FAFC" />
            {/* Center Climate Dials */}
            <circle cx="109" cy="76" r="5" />
            <circle cx="120" cy="76" r="5" />
            <circle cx="131" cy="76" r="5" />
            {/* Driver Meter Hood & Steering Wheel (RHD Right Side) */}
            <path d="M150 44 Q176 34 202 44" />
            <circle cx="176" cy="70" r="22" strokeWidth="1.6" fill="#FFFFFF" />
            <circle cx="176" cy="70" r="17" />
            <circle cx="176" cy="70" r="6" />
            <line x1="159" y1="70" x2="170" y2="70" strokeWidth="1.8" />
            <line x1="182" y1="70" x2="193" y2="70" strokeWidth="1.8" />
            <line x1="176" y1="76" x2="176" y2="87" strokeWidth="1.8" />
            {/* Passenger Glovebox */}
            <rect x="38" y="64" width="42" height="18" rx="2" />

            {/* Zone Highlights */}
            {zone === 'dash-climate' && (
              <g>
                <circle cx="109" cy="76" r="5.5" fill="#DC2626" stroke="#991B1B" />
                <circle cx="120" cy="76" r="5.5" fill="#DC2626" stroke="#991B1B" />
                <circle cx="131" cy="76" r="5.5" fill="#DC2626" stroke="#991B1B" />
                {label.toLowerCase().includes('cooler') && (
                  <rect x="106" y="109" width="28" height="13" rx="2" fill="#DC2626" stroke="#991B1B" />
                )}
              </g>
            )}

            {zone === 'dash-center' && (
              <rect
                x="102"
                y="41"
                width="36"
                height="22"
                rx="3"
                fill="#DC2626"
                fillOpacity="0.88"
                stroke="#991B1B"
                strokeWidth="1.5"
              />
            )}

            {zone === 'steering-wheel' && (
              <g>
                <circle
                  cx="176"
                  cy="70"
                  r="22"
                  stroke="#DC2626"
                  strokeWidth="3.2"
                />
                <rect x="159" y="67" width="11" height="6" rx="1.5" fill="#DC2626" stroke="none" />
                <rect x="182" y="67" width="11" height="6" rx="1.5" fill="#DC2626" stroke="none" />
              </g>
            )}

            {zone === 'push-start' && (
              label.toLowerCase().includes('smart key') ? (
                <g>
                  <circle cx="147" cy="64" r="6" fill="#DC2626" fillOpacity="0.24" stroke="#DC2626" strokeWidth="1.4" />
                  <rect x="19" y="84" width="22" height="32" rx="4" fill="#DC2626" fillOpacity="0.92" stroke="#991B1B" strokeWidth="1.4" />
                  <circle cx="30" cy="94" r="3" fill="#FFFFFF" stroke="none" />
                  <rect x="25" y="101" width="10" height="4" rx="1" fill="#FFFFFF" stroke="none" />
                  <path d="M46 92 Q54 100 46 108 M52 88 Q62 100 52 112" stroke="#DC2626" strokeWidth="1.6" />
                </g>
              ) : (
                <g>
                  <circle cx="147" cy="64" r="6.5" fill="#DC2626" stroke="#991B1B" strokeWidth="1.4" />
                  <circle cx="147" cy="64" r="3" fill="#FFFFFF" stroke="none" />
                </g>
              )
            )}

            {zone === 'airbags' && (
              <g>
                <circle cx="176" cy="70" r="9.5" fill="#DC2626" fillOpacity="0.9" stroke="#991B1B" />
                <rect x="40" y="51" width="38" height="14" rx="3" fill="#DC2626" fillOpacity="0.9" stroke="#991B1B" />
              </g>
            )}
          </g>
        )}

        {/* Door & Power Window Switch Panel */}
        {zone === 'door-window' && (
          <g fill="none" stroke="#64748B" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M40 24 L156 24 L198 58 L198 114 L40 114 Z" fill="#FFFFFF" />
            <path d="M50 32 L150 32 L182 58 L50 58 Z" fill="#F8FAFC" />
            {/* Door handle & armrest */}
            <rect x="64" y="68" width="24" height="9" rx="2" />
            <path d="M62 84 L164 84 L164 96 L62 96 Z" />
            {/* Highlights */}
            {label.toLowerCase().includes('keyless') ? (
              <g>
                <rect
                  x="61"
                  y="65"
                  width="30"
                  height="15"
                  rx="3"
                  fill="#DC2626"
                  fillOpacity="0.9"
                  stroke="#991B1B"
                  strokeWidth="1.5"
                />
                <circle cx="84" cy="72.5" r="2.2" fill="#FFFFFF" stroke="none" />
                <path d="M96 66 Q103 72.5 96 79 M101 63 Q110 72.5 101 82" stroke="#DC2626" strokeWidth="1.6" />
              </g>
            ) : (
              <>
                <path
                  d="M50 32 L150 32 L182 58 L50 58 Z"
                  fill="#DC2626"
                  fillOpacity="0.16"
                  stroke="#DC2626"
                  strokeWidth="1.6"
                />
                <rect x="122" y="83" width="34" height="12" rx="2" fill="#DC2626" stroke="#991B1B" />
              </>
            )}
          </g>
        )}

        {/* Power Seat / Leather / Lift Up Seat */}
        {zone === 'power-seat' && (
          <g fill="none" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            {/* Seat frame */}
            <path d="M88 22 Q94 14 104 20 L108 32 L88 32 Z" />
            <path d="M84 34 L108 34 L120 82 L88 84 Z" />
            <path d="M88 84 L166 84 Q174 84 174 94 L166 102 L84 102 Z" />
            <path d="M84 104 L164 104" strokeWidth="1.6" />
            {/* Highlight */}
            {label.toLowerCase().includes('leather') ? (
              <>
                <path d="M84 34 L108 34 L120 82 L88 84 Z" fill="#DC2626" fillOpacity="0.82" stroke="#991B1B" />
                <path d="M88 84 L166 84 Q174 84 174 94 L166 102 L84 102 Z" fill="#DC2626" fillOpacity="0.82" stroke="#991B1B" />
              </>
            ) : (
              <>
                <rect x="106" y="90" width="34" height="8" rx="2" fill="#DC2626" stroke="#991B1B" />
                <path d="M148 94 L164 94 L160 89 M164 94 L160 99" stroke="#DC2626" strokeWidth="1.8" />
              </>
            )}
          </g>
        )}

        {/* Side Profile: Slide Door / Side Aero / Side Camera / Body New Shape */}
        {(zone === 'slide-door' ||
          zone === 'side-aero-mirror' ||
          zone === 'body-new-shape') && (
          <g fill="none" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            {/* Vehicle side outline */}
            <path d="M26 84 L30 58 L64 52 L92 30 L196 30 Q212 34 214 58 L216 88 L200 88 A16 16 0 0 0 168 88 L88 88 A16 16 0 0 0 56 88 L26 88 Z" />
            {/* Wheels */}
            <circle cx="72" cy="88" r="14" fill="#FFFFFF" />
            <circle cx="72" cy="88" r="7" />
            <circle cx="184" cy="88" r="14" fill="#FFFFFF" />
            <circle cx="184" cy="88" r="7" />
            {/* Windows & Doors */}
            <path d="M74 52 L94 35 L126 35 L126 54 L74 54 Z" />
            <path d="M130 35 L168 35 L168 54 L130 54 Z" />
            <path d="M172 35 L202 35 L206 54 L172 54 Z" />
            <rect x="76" y="47" width="12" height="7" rx="1.5" />

            {zone === 'slide-door' && (
              <>
                <rect
                  x="128"
                  y="34"
                  width="42"
                  height="52"
                  rx="2"
                  fill="#DC2626"
                  fillOpacity="0.24"
                  stroke="#DC2626"
                  strokeWidth="1.8"
                />
                <path d="M138 68 L160 68 M154 64 L160 68 L154 72" stroke="#DC2626" strokeWidth="2" />
              </>
            )}

            {zone === 'side-aero-mirror' && (
              label.toLowerCase().includes('camera') ? (
                <g>
                  <rect x="74" y="45" width="16" height="10" rx="2" fill="#DC2626" stroke="#991B1B" />
                  <circle cx="82" cy="57" r="3" fill="#DC2626" stroke="#FFFFFF" />
                </g>
              ) : (
                <rect
                  x="88"
                  y="83"
                  width="80"
                  height="7"
                  rx="2"
                  fill="#DC2626"
                  stroke="#991B1B"
                />
              )
            )}

            {zone === 'body-new-shape' && (
              <path
                d="M26 84 L30 58 L64 52 L92 30 L196 30 Q212 34 214 58 L216 88"
                stroke="#DC2626"
                strokeWidth="2.4"
              />
            )}
          </g>
        )}

        {/* Front Fascia: Lights / Grill Guard / Aero Front / Front Camera */}
        {(zone === 'front-lights' || zone === 'front-aero-grille') && (
          <g fill="none" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            {/* Car Front View */}
            <path d="M54 48 L68 24 L172 24 L186 48" />
            <path d="M40 62 Q44 48 64 46 L176 46 Q196 48 200 62 L202 92 L38 92 Z" />
            <rect x="44" y="92" width="20" height="14" rx="2" />
            <rect x="176" y="92" width="20" height="14" rx="2" />
            {/* Grille & Headlamps */}
            <rect x="90" y="56" width="60" height="16" rx="3" />
            <path d="M46 54 L78 58 L74 68 L44 65 Z" />
            <path d="M194 54 L162 58 L166 68 L196 65 Z" />
            {/* Lower fog lamps & bumper */}
            <circle cx="58" cy="81" r="6" />
            <circle cx="182" cy="81" r="6" />
            <rect x="82" y="78" width="76" height="10" rx="2" />

            {zone === 'front-lights' && (
              label.toLowerCase().includes('fog') ? (
                <g>
                  <circle cx="58" cy="81" r="6.5" fill="#DC2626" stroke="#991B1B" />
                  <circle cx="182" cy="81" r="6.5" fill="#DC2626" stroke="#991B1B" />
                </g>
              ) : (
                <g>
                  <path d="M46 54 L78 58 L74 68 L44 65 Z" fill="#DC2626" fillOpacity="0.88" stroke="#991B1B" />
                  <path d="M194 54 L162 58 L166 68 L196 65 Z" fill="#DC2626" fillOpacity="0.88" stroke="#991B1B" />
                </g>
              )
            )}

            {zone === 'front-aero-grille' && (
              label.toLowerCase().includes('front camera') ? (
                <circle cx="120" cy="64" r="7" fill="#DC2626" stroke="#991B1B" />
              ) : label.toLowerCase().includes('safety sense') ? (
                <g>
                  <polygon points="120,25 112,37 128,37" fill="#DC2626" stroke="#991B1B" strokeWidth="1.3" />
                  <circle cx="120" cy="64" r="6" fill="#DC2626" stroke="#991B1B" strokeWidth="1.4" />
                  <path d="M104 42 Q120 35 136 42 M98 104 Q120 97 142 104" stroke="#DC2626" strokeWidth="1.5" />
                </g>
              ) : label.toLowerCase().includes('front grille') ? (
                <g>
                  <rect x="90" y="56" width="60" height="16" rx="3" fill="#DC2626" fillOpacity="0.28" stroke="#DC2626" strokeWidth="2.2" />
                  <line x1="94" y1="61" x2="146" y2="61" stroke="#DC2626" strokeWidth="1.5" />
                  <line x1="94" y1="67" x2="146" y2="67" stroke="#DC2626" strokeWidth="1.5" />
                </g>
              ) : label.toLowerCase().includes('grill') ? (
                <rect x="82" y="53" width="76" height="36" rx="4" fill="#DC2626" fillOpacity="0.25" stroke="#DC2626" strokeWidth="2.4" />
              ) : (
                <rect x="38" y="88" width="164" height="8" rx="2" fill="#DC2626" stroke="#991B1B" />
              )
            )}
          </g>
        )}

        {/* Rear View: Tailgate / Back Camera / Back Tire / Sloper / Rear Aero / Corner Sensors */}
        {(zone === 'tailgate' || zone === 'rear-aero') && (
          <g fill="none" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            {/* Car Rear View */}
            <path d="M52 24 L188 24 L196 52 L198 94 L42 94 L44 52 Z" />
            <path d="M60 28 L180 28 L184 52 L56 52 Z" fill="#F8FAFC" />
            {/* Rear Spoiler top bar */}
            <rect x="52" y="19" width="136" height="5" rx="2" />
            {/* Taillamps */}
            <rect x="46" y="56" width="24" height="14" rx="2" />
            <rect x="170" y="56" width="24" height="14" rx="2" />
            {/* License recess & camera */}
            <rect x="96" y="64" width="48" height="18" rx="2" />
            <rect x="46" y="94" width="20" height="13" rx="2" />
            <rect x="174" y="94" width="20" height="13" rx="2" />

            {zone === 'tailgate' && (
              label.toLowerCase().includes('camera') ? (
                <circle cx="120" cy="61" r="6" fill="#DC2626" stroke="#991B1B" />
              ) : label.toLowerCase().includes('back tire') ? (
                <g>
                  <circle cx="120" cy="70" r="18" fill="#DC2626" fillOpacity="0.88" stroke="#991B1B" />
                  <circle cx="120" cy="70" r="7" fill="#FFFFFF" stroke="#991B1B" />
                </g>
              ) : label.toLowerCase().includes('sloper') ? (
                <path d="M74 88 L166 88 L184 118 L56 118 Z" fill="#DC2626" fillOpacity="0.85" stroke="#991B1B" />
              ) : (
                <rect x="56" y="27" width="128" height="58" rx="3" fill="#DC2626" fillOpacity="0.22" stroke="#DC2626" strokeWidth="2" />
              )
            )}

            {zone === 'rear-aero' && (
              label.toLowerCase().includes('spoiler') ? (
                <rect x="50" y="18" width="140" height="8" rx="2.5" fill="#DC2626" stroke="#991B1B" />
              ) : label.toLowerCase().includes('sensor') ? (
                <g>
                  <circle cx="54" cy="84" r="5" fill="#DC2626" stroke="#991B1B" />
                  <circle cx="186" cy="84" r="5" fill="#DC2626" stroke="#991B1B" />
                </g>
              ) : (
                <rect x="42" y="88" width="156" height="8" rx="2" fill="#DC2626" stroke="#991B1B" />
              )
            )}
          </g>
        )}

        {/* Roof Panel: Sun Roof / Double Sun Roof / Glass Roof / Roof Rails / Carrier / Roof Box / High Roof */}
        {zone === 'roof-panel' && (
          <g fill="none" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            {/* Elevated Car Top-3/4 */}
            <path d="M36 90 L42 66 L76 42 L176 42 L204 66 L206 90 Z" />
            <circle cx="68" cy="92" r="13" fill="#FFFFFF" />
            <circle cx="176" cy="92" r="13" fill="#FFFFFF" />
            {/* Roof surface */}
            <path d="M78 44 L172 44 L182 54 L70 54 Z" fill="#F8FAFC" />

            {label.toLowerCase().includes('double') ? (
              <g>
                <rect x="82" y="45" width="38" height="8" rx="1.5" fill="#DC2626" stroke="#991B1B" />
                <rect x="128" y="45" width="38" height="8" rx="1.5" fill="#DC2626" stroke="#991B1B" />
              </g>
            ) : label.toLowerCase().includes('roof') &&
              (label.toLowerCase().includes('rail') ||
                label.toLowerCase().includes('carrier') ||
                label.toLowerCase().includes('box') ||
                label.toLowerCase().includes('base')) ? (
              <rect x="78" y="34" width="96" height="11" rx="3" fill="#DC2626" fillOpacity="0.88" stroke="#991B1B" />
            ) : (
              <rect x="86" y="43" width="80" height="10" rx="2" fill="#DC2626" stroke="#991B1B" />
            )}
          </g>
        )}

        {/* Wheels & Brakes: Alloy Wheels / ABS / Same Tire / Just Low */}
        {zone === 'wheels' && (
          <g fill="none" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            {/* Wheel Arch */}
            <path d="M34 86 A86 68 0 0 1 206 86" strokeWidth="1.8" />
            <line x1="20" y1="112" x2="220" y2="112" strokeDasharray="3 3" />
            {/* Tire & Alloy Spokes */}
            <circle cx="120" cy="70" r="40" strokeWidth="2.2" fill="#F8FAFC" />
            <circle cx="120" cy="70" r="28" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.2" />
            <circle cx="120" cy="70" r="8" fill="#DC2626" stroke="#991B1B" />
            <line x1="120" y1="42" x2="120" y2="98" stroke="#DC2626" strokeWidth="2" />
            <line x1="92" y1="70" x2="148" y2="70" stroke="#DC2626" strokeWidth="2" />
            <line x1="100" y1="50" x2="140" y2="90" stroke="#DC2626" strokeWidth="2" />
            <line x1="140" y1="50" x2="100" y2="90" stroke="#DC2626" strokeWidth="2" />
          </g>
        )}
      </svg>
    </div>
  );
}
