import { CarOptionDiagramZone } from '../components/CarOptionDiagram';

export interface CarOptionItem {
  label: string;
  whatItIs: string;
  locationInCar: string;
  diagramZone: CarOptionDiagramZone;
  aliases: string[];
}

export interface CarOptionCategory {
  id: string;
  title: string;
  options: CarOptionItem[];
}

export const CAR_OPTION_CATEGORIES: CarOptionCategory[] = [
  {
    id: 'comfort-convenience',
    title: 'Comfort & Convenience',
    options: [
      {
        label: 'ACC',
        whatItIs:
          'Adaptive Cruise Control automatically regulates speed and keeps a safe following distance from traffic ahead.',
        locationInCar:
          'Steering wheel right spoke switches & front grille radar sensor.',
        diagramZone: 'steering-wheel',
        aliases: ['acc', 'adaptive cruise', 'radar cruise', 'propilot'],
      },
      {
        label: 'Air Conditioner',
        whatItIs:
          'A climate control system that regulates cabin temperature for comfort in all weather.',
        locationInCar:
          'Center dashboard climate dials or touchscreen console.',
        diagramZone: 'dash-climate',
        aliases: ['air conditioner', 'air conditioning', 'a/c', 'climate control'],
      },
      {
        label: 'Audio Player',
        whatItIs:
          'Built-in audio entertainment unit supporting FM/AM tuner, CD/DVD, AUX, USB, or Bluetooth media.',
        locationInCar:
          'Upper center dashboard infotainment bay with cabin door speakers.',
        diagramZone: 'dash-center',
        aliases: ['audio player', 'jbl', 'bose', 'rockford', 'apple carplay', 'audio'],
      },
      {
        label: 'Both Power Slide Door',
        whatItIs:
          'Motorized electric opening and closing on both left and right rear passenger sliding doors.',
        locationInCar:
          'Both rear sliding doors plus driver dashboard & pillar control switches.',
        diagramZone: 'slide-door',
        aliases: [
          'both power slide door',
          'dual power sliding doors',
          'both power sliding doors',
          'dual power slide door',
        ],
      },
      {
        label: 'Cooler',
        whatItIs:
          'Dedicated chilled beverage / cool-box compartment inside the cabin.',
        locationInCar:
          'Center console armrest box or rear auxiliary cooler unit.',
        diagramZone: 'dash-climate',
        aliases: ['cooler', 'cool box', 'fridge'],
      },
      {
        label: 'Cruise Control',
        whatItIs:
          'Maintains a steady highway driving speed without keeping your foot on the throttle.',
        locationInCar:
          'Steering wheel spoke or right steering column control stalk.',
        diagramZone: 'steering-wheel',
        aliases: ['cruise control'],
      },
      {
        label: 'Double Air Conditioner',
        whatItIs:
          'Dual-zone or independent front and rear cabin cooling system for stronger airflow to rear seats.',
        locationInCar:
          'Front center dash controls plus independent 2nd-row ceiling A/C unit.',
        diagramZone: 'dash-climate',
        aliases: [
          'double air conditioner',
          'dual rear air conditioning',
          'dual-zone climate',
          'dual zone climate',
          'rear a/c',
        ],
      },
      {
        label: 'Keyless Entry',
        whatItIs:
          'Remote fob locking and touch-sensor exterior door handles allowing cabin entry without inserting a blade key.',
        locationInCar:
          'Driver and front passenger exterior door handles & remote fob receiver.',
        diagramZone: 'door-window',
        aliases: ['keyless entry', 'remote keyless', 'smart entry', 'intelligent key'],
      },
      {
        label: 'Left Side Power Slide Door',
        whatItIs:
          'Motorized left-side curbside rear passenger sliding door operated via key fob or dash switch.',
        locationInCar:
          'Left rear sliding door & driver right-lower dash switch.',
        diagramZone: 'slide-door',
        aliases: ['left side power slide door', 'left power slide door'],
      },
      {
        label: 'Navigation System',
        whatItIs:
          'In-dash GPS navigation screen displaying route guidance, multimedia, and reverse view.',
        locationInCar:
          'Center dashboard infotainment touchscreen display.',
        diagramZone: 'dash-center',
        aliases: ['navigation system', 'navigation', 't-connect display', 'navi'],
      },
      {
        label: 'Paddle Shift',
        whatItIs:
          'Fingertip gearshift levers mounted behind the steering wheel for manual gear selection.',
        locationInCar:
          'Behind left (-) and right (+) spokes of the steering wheel.',
        diagramZone: 'steering-wheel',
        aliases: ['paddle shift', 'paddle shifters'],
      },
      {
        label: 'Power Back Door',
        whatItIs:
          'Electric motorized rear tailgate that opens and closes smoothly via dash switch or smart key.',
        locationInCar:
          'Rear tailgate inner button, driver dash switch & lift struts.',
        diagramZone: 'tailgate',
        aliases: ['power back door', 'power tailgate', 'power rear liftgate', 'kick sensor'],
      },
      {
        label: 'Power Seat',
        whatItIs:
          'Electric motors adjusting driver/passenger seat slide, height, recline, and lumbar support.',
        locationInCar:
          'Lower outer side bolster switches on the front seat.',
        diagramZone: 'power-seat',
        aliases: ['power seat', 'power ottoman', 'electric seat'],
      },
      {
        label: 'Power Steering',
        whatItIs:
          'Hydraulic or electric steering assist making low-speed steering and parking effortless.',
        locationInCar:
          'Steering column assist motor & front steering rack.',
        diagramZone: 'steering-wheel',
        aliases: ['power steering'],
      },
      {
        label: 'Power Window All',
        whatItIs:
          'Electric power windows across all front and rear passenger doors with driver master lock.',
        locationInCar:
          'Driver door master 4-window switch panel & passenger door switches.',
        diagramZone: 'door-window',
        aliases: ['power window all', 'power windows', 'all power windows'],
      },
      {
        label: 'Power Window Driver',
        whatItIs:
          'Electric power window lift mounted specifically for the driver door.',
        locationInCar:
          'Driver door interior armrest switch panel.',
        diagramZone: 'door-window',
        aliases: ['power window driver'],
      },
      {
        label: 'Power Window Front',
        whatItIs:
          'Electric power windows installed on the front driver and passenger doors.',
        locationInCar:
          'Front left and front right interior door armrest switches.',
        diagramZone: 'door-window',
        aliases: ['power window front'],
      },
      {
        label: 'Push Start',
        whatItIs:
          'Keyless engine Start/Stop button allowing ignition without inserting a physical key.',
        locationInCar:
          'Dashboard ignition button beside the steering wheel column.',
        diagramZone: 'push-start',
        aliases: ['push start', 'keyless start', 'push button start'],
      },
      {
        label: 'Smart Key',
        whatItIs:
          'Proximity transponder fob allowing passive door unlocking and engine start while the key stays in your pocket.',
        locationInCar:
          'Steering column immobilizer receiver, door request button & proximity fob.',
        diagramZone: 'push-start',
        aliases: ['smart key', 'proximity key', 'keyless go'],
      },
      {
        label: 'Steering Switch',
        whatItIs:
          'Multi-function thumb controls built onto the steering wheel for audio, calls, and display.',
        locationInCar:
          'Left and right horizontal spokes of the steering wheel.',
        diagramZone: 'steering-wheel',
        aliases: ['steering switch', 'steering wheel controls'],
      },
    ],
  },
  {
    id: 'dress-up',
    title: 'Dress Up',
    options: [
      {
        label: 'Aero Front',
        whatItIs:
          'Sport factory or aftermarket lower front bumper lip spoiler for enhanced aerodynamics.',
        locationInCar:
          'Lower bottom edge of the front bumper.',
        diagramZone: 'front-aero-grille',
        aliases: ['aero front', 'front lip', 'front spoiler'],
      },
      {
        label: 'Aero Rear',
        whatItIs:
          'Contoured rear bumper valance skirt giving a lower, sportier tail profile.',
        locationInCar:
          'Lower bottom edge of the rear bumper.',
        diagramZone: 'rear-aero',
        aliases: ['aero rear', 'rear skirt', 'rear diffuser'],
      },
      {
        label: 'Aero Side',
        whatItIs:
          'Aerodynamic side skirt extensions fitted cleanly beneath the doors.',
        locationInCar:
          'Lower side rocker panels between front and rear wheel arches.',
        diagramZone: 'side-aero-mirror',
        aliases: ['aero side', 'side skirts', 'side steps'],
      },
      {
        label: 'Alloy Wheels',
        whatItIs:
          'Lightweight aluminum alloy rims offering sharper styling and improved brake cooling.',
        locationInCar:
          'Mounted on all four wheel hubs.',
        diagramZone: 'wheels',
        aliases: ['alloy wheels', 'alloy', 'alloys'],
      },
      {
        label: 'Grill Guard',
        whatItIs:
          'Heavy-duty front steel bull bar protecting the bumper and radiator grille.',
        locationInCar:
          'Bolted in front of the center front grille and bumper.',
        diagramZone: 'front-aero-grille',
        aliases: ['grill guard', 'grille guard', 'bull bar'],
      },
      {
        label: 'Rear Spoiler',
        whatItIs:
          'Aerodynamic wing at the top edge of the rear hatch or trunk lid.',
        locationInCar:
          'Upper edge of the rear tailgate or trunk lid.',
        diagramZone: 'rear-aero',
        aliases: ['rear spoiler', 'roof spoiler'],
      },
      {
        label: 'Wood Combination Steering',
        whatItIs:
          'Luxury wood-grain rim finish paired with leather grips on the steering wheel.',
        locationInCar:
          'Top and bottom grip arcs of the steering wheel rim.',
        diagramZone: 'steering-wheel',
        aliases: ['wood combination steering', 'wood steering'],
      },
    ],
  },
  {
    id: 'exterior',
    title: 'Exterior',
    options: [
      {
        label: 'Carrier Base',
        whatItIs:
          'Transverse roof mounting crossbars for securing luggage pods, racks, or equipment.',
        locationInCar:
          'Anchored across the roof rails or roof rain gutters.',
        diagramZone: 'roof-panel',
        aliases: ['carrier base', 'cross bars', 'roof crossbars'],
      },
      {
        label: 'Roof Box',
        whatItIs:
          'Lockable hardshell overhead cargo pod adding waterproof storage space.',
        locationInCar:
          'Mounted atop crossbars on the vehicle roof.',
        diagramZone: 'roof-panel',
        aliases: ['roof box'],
      },
      {
        label: 'Roof Carrier',
        whatItIs:
          'Open rooftop cargo basket designed for commercial ladders, crates, or luggage.',
        locationInCar:
          'Mounted flat across the top roof panel.',
        diagramZone: 'roof-panel',
        aliases: ['roof carrier', 'roof rack'],
      },
      {
        label: 'Roof Rails',
        whatItIs:
          'Longitudinal factory roof bars running front-to-back along the roof edges.',
        locationInCar:
          'Left and right outer edges along the roof.',
        diagramZone: 'roof-panel',
        aliases: ['roof rails', 'roof rail'],
      },
      {
        label: 'Sun Roof',
        whatItIs:
          'Electric tilt-and-slide tinted glass roof panel letting in natural light and fresh air.',
        locationInCar:
          'Front roof panel above the driver and passenger seats.',
        diagramZone: 'roof-panel',
        aliases: ['sun roof', 'sunroof', 'moonroof'],
      },
      {
        label: 'Double Sun Roof',
        whatItIs:
          'Twin glass roof panels covering both front and second-row seating.',
        locationInCar:
          'Front and rear roof panels above 1st and 2nd row seats.',
        diagramZone: 'roof-panel',
        aliases: ['double sun roof', 'twin moonroof', 'twin moonroofs', 'double sunroof'],
      },
      {
        label: 'Glass Roof',
        whatItIs:
          'Fixed full-length panoramic tinted glass roof panel with interior sunshade.',
        locationInCar:
          'Full overhead roof panel above cabin seating.',
        diagramZone: 'roof-panel',
        aliases: ['glass roof', 'panoramic roof'],
      },
      {
        label: 'Fog Light',
        whatItIs:
          'Low-mounted wide-beam lamps cutting through mist, heavy rain, and dust.',
        locationInCar:
          'Lower left and right recesses of the front bumper.',
        diagramZone: 'front-lights',
        aliases: ['fog light', 'fog lights', 'fog lamp'],
      },
      {
        label: 'Front Grille',
        whatItIs:
          'Factory chrome, sport mesh, or upgraded radiator front grille assembly framing the front fascia.',
        locationInCar:
          'Center upper front bumper between left and right headlamps.',
        diagramZone: 'front-aero-grille',
        aliases: ['front grille', 'front grill', 'chrome grille', 'sport grille'],
      },
      {
        label: 'HID Light',
        whatItIs:
          'High-Intensity Discharge (Xenon) projector headlamps for bright nighttime visibility.',
        locationInCar:
          'Main front headlamp housings on left and right front fenders.',
        diagramZone: 'front-lights',
        aliases: ['hid light', 'hid', 'xenon'],
      },
      {
        label: 'LED Light',
        whatItIs:
          'Crisp, energy-efficient LED headlights and daytime running light strips.',
        locationInCar:
          'Front headlamp assemblies & daytime running light modules.',
        diagramZone: 'front-lights',
        aliases: ['led light', 'led headlamp', 'led headlight', 'bi-led', 'led daytime'],
      },
      {
        label: 'High Roof',
        whatItIs:
          'Factory raised roofline providing extra cabin headroom and taller cargo clearance.',
        locationInCar:
          'Raised upper roof shell above cabin and rear cargo compartment.',
        diagramZone: 'roof-panel',
        aliases: ['high roof'],
      },
      {
        label: 'New Shape',
        whatItIs:
          'Latest-generation redesigned exterior body style with updated lighting and grille.',
        locationInCar:
          'Full exterior body panels, grille & headlamp architecture.',
        diagramZone: 'body-new-shape',
        aliases: ['new shape', 'facelift'],
      },
      {
        label: 'Slide Glass',
        whatItIs:
          'Rear side passenger or cargo windows engineered to slide horizontally open.',
        locationInCar:
          'Rear sliding door or rear quarter window frames.',
        diagramZone: 'slide-door',
        aliases: ['slide glass', 'sliding glass'],
      },
    ],
  },
  {
    id: 'safety',
    title: 'Safety',
    options: [
      {
        label: 'ABS',
        whatItIs:
          'Anti-Lock Braking System prevents wheel lockup during hard braking so you keep steering control.',
        locationInCar:
          'Wheel speed sensors at all 4 wheel hubs & under-hood ABS modulator.',
        diagramZone: 'wheels',
        aliases: ['abs', 'anti-lock braking'],
      },
      {
        label: 'Air Bag',
        whatItIs:
          'Supplemental Restraint System (SRS) impact cushions deploying instantly in collisions.',
        locationInCar:
          'Steering wheel center hub, passenger dash & pillar/seat sides.',
        diagramZone: 'airbags',
        aliases: ['air bag', 'airbag', 'airbags', 'srs'],
      },
      {
        label: 'Around View Monitor',
        whatItIs:
          '360-degree overhead bird’s-eye camera composite for effortless tight parking.',
        locationInCar:
          '4 wide-angle lenses in front grille, side mirrors & rear tailgate.',
        diagramZone: 'side-aero-mirror',
        aliases: ['around view monitor', '360-degree', '360 degree', 'surround camera', 'view monitor'],
      },
      {
        label: 'Back Camera',
        whatItIs:
          'Rear parking camera showing live guidelines behind the car when shifting into Reverse.',
        locationInCar:
          'Above rear license plate / tailgate handle recess.',
        diagramZone: 'tailgate',
        aliases: ['back camera', 'reverse camera', 'reverse cam'],
      },
      {
        label: 'Front Camera',
        whatItIs:
          'Wide-angle forward blind-spot camera useful at tight junctions and front walls.',
        locationInCar:
          'Embedded inside the front radiator grille emblem housing.',
        diagramZone: 'front-aero-grille',
        aliases: ['front camera'],
      },
      {
        label: 'Rear Camera',
        whatItIs:
          'Rearward wide-angle parking camera feeding a live view behind the vehicle when reversing.',
        locationInCar:
          'Above rear license plate recess or tailgate garnish molding.',
        diagramZone: 'tailgate',
        aliases: ['rear camera', 'rear view camera', 'rearview camera'],
      },
      {
        label: 'Side Camera',
        whatItIs:
          'Curbside blind-spot camera showing the front-left wheel edge during tight turns.',
        locationInCar:
          'Underside of the outer passenger side wing mirror housing.',
        diagramZone: 'side-aero-mirror',
        aliases: ['side camera', 'blind spot'],
      },
      {
        label: 'Corner Sensor',
        whatItIs:
          'Ultrasonic proximity sensors emitting alerts as bumpers approach obstacles.',
        locationInCar:
          'Flush-mounted circular sensors in front and rear bumper corners.',
        diagramZone: 'rear-aero',
        aliases: ['corner sensor', 'parking sensor', 'clearance sonar'],
      },
      {
        label: 'ESC',
        whatItIs:
          'Electronic Stability Control automatically applies selective wheel braking to prevent skidding.',
        locationInCar:
          'Integrated brake stability controller & wheel sensors.',
        diagramZone: 'wheels',
        aliases: ['esc', 'vsc', 'stability control', 'pre-collision', 'collision mitigation', 'pre-crash'],
      },
      {
        label: 'Toyota Safety Sense',
        whatItIs:
          'Toyota active driver-assistance suite combining pre-collision braking, lane alert, auto high beam, and radar cruise.',
        locationInCar:
          'Upper center windshield forward camera & front grille radar emblem.',
        diagramZone: 'front-aero-grille',
        aliases: ['toyota safety sense', 'safety sense', 'tss'],
      },
    ],
  },
  {
    id: 'other',
    title: 'Other',
    options: [
      {
        label: 'Auto Door',
        whatItIs:
          'Automated folding/swing passenger entrance door controlled from the driver seat.',
        locationInCar:
          'Side passenger entry door & driver dashboard lever/switch.',
        diagramZone: 'slide-door',
        aliases: ['auto door'],
      },
      {
        label: 'Back Tire',
        whatItIs:
          'External tailgate-mounted spare tire or dedicated rear tire carrier assembly.',
        locationInCar:
          'Mounted externally on the rear swing door or rear carrier.',
        diagramZone: 'tailgate',
        aliases: ['back tire', 'spare tire'],
      },
      {
        label: 'Just Low',
        whatItIs:
          'Flat low-deck truck spec using smaller rear wheels to eliminate bed wheel-well humps.',
        locationInCar:
          'Rear cargo deck & smaller-diameter rear dual wheels.',
        diagramZone: 'wheels',
        aliases: ['just low'],
      },
      {
        label: 'Half Leather Seat',
        whatItIs:
          'Two-tone upholstery combining leather side bolsters with breathable fabric seat centers.',
        locationInCar:
          'Front and rear cabin seat cushions & backrests.',
        diagramZone: 'power-seat',
        aliases: ['half leather seat', 'half leather'],
      },
      {
        label: 'Leather Seat',
        whatItIs:
          'Full genuine or synthetic leather seat upholstery for comfort and easy cleaning.',
        locationInCar:
          'All driver and passenger seat cushions and headrests.',
        diagramZone: 'power-seat',
        aliases: ['leather seat', 'leather seats', 'leather interior', 'nappa leather'],
      },
      {
        label: 'Same Tire',
        whatItIs:
          'Equal front and rear wheel/tire diameter providing higher chassis ground clearance.',
        locationInCar:
          'Matched front and rear wheel hubs and tires.',
        diagramZone: 'wheels',
        aliases: ['same tire'],
      },
      {
        label: 'Side Lift Up Seat',
        whatItIs:
          'Welcab mobility accessibility seat that rotates and lowers electrically out the doorway.',
        locationInCar:
          'Front passenger or 2nd-row side door seat base with remote switch.',
        diagramZone: 'power-seat',
        aliases: ['side lift up seat', 'welcab', 'lift up seat'],
      },
      {
        label: 'Sloper',
        whatItIs:
          'Factory wheelchair ramp conversion with folding rear ramp and kneeling rear deck.',
        locationInCar:
          'Rear tailgate opening with integrated fold-out ramp & tie-downs.',
        diagramZone: 'tailgate',
        aliases: ['sloper', 'wheelchair ramp'],
      },
    ],
  },
];

export const ALL_CAR_OPTION_ITEMS: CarOptionItem[] = CAR_OPTION_CATEGORIES.flatMap(
  (category) => category.options
);

export const STANDARD_JDM_STARTER_OPTIONS: string[] = [
  'Air Conditioner',
  'Audio Player',
  'Power Steering',
  'Power Window All',
  'Push Start',
  'Steering Switch',
  'Alloy Wheels',
  'ABS',
  'Air Bag',
  'Back Camera',
];

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim();
}

export function doesFeatureMatchOption(
  rawFeature: string,
  option: CarOptionItem
): boolean {
  const normFeature = normalizeText(rawFeature);
  if (!normFeature) return false;
  const normLabel = normalizeText(option.label);

  if (normFeature === normLabel) return true;

  if (
    option.label === 'Leather Seat' &&
    normFeature.includes('half leather')
  ) {
    return false;
  }
  if (
    (option.label === 'Back Camera' || option.label === 'Rear Camera') &&
    (normFeature.includes('around view') || normFeature.includes('360'))
  ) {
    return false;
  }

  for (const alias of option.aliases) {
    const normAlias = normalizeText(alias);
    if (!normAlias) continue;
    if (normFeature === normAlias) return true;
    const paddedFeature = ` ${normFeature} `;
    const paddedAlias = ` ${normAlias} `;
    if (normAlias.length >= 4 && paddedFeature.includes(paddedAlias)) {
      return true;
    }
  }

  return false;
}

export interface ResolvedCarOptionsResult {
  equippedSet: Set<string>;
  customHighlights: string[];
  equippedCount: number;
  totalCount: number;
}

export function resolveVehicleCarOptions(
  vehicleFeatures: string[]
): ResolvedCarOptionsResult {
  const equippedSet = new Set<string>();
  const customHighlights: string[] = [];

  for (const rawFeature of vehicleFeatures || []) {
    const trimmed = rawFeature.trim();
    if (!trimmed) continue;

    let matchedAny = false;
    for (const item of ALL_CAR_OPTION_ITEMS) {
      if (doesFeatureMatchOption(trimmed, item)) {
        equippedSet.add(item.label);
        matchedAny = true;
      }
    }

    if (!matchedAny) {
      customHighlights.push(trimmed);
    }
  }

  return {
    equippedSet,
    customHighlights,
    equippedCount: equippedSet.size,
    totalCount: ALL_CAR_OPTION_ITEMS.length,
  };
}

export function isOptionCheckedInFeaturesList(
  featuresList: string[],
  option: CarOptionItem
): boolean {
  return featuresList.some((raw) => doesFeatureMatchOption(raw, option));
}

export function toggleCarOptionInFeaturesText(
  featuresText: string,
  option: CarOptionItem
): string {
  const currentList = featuresText
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);

  const isCurrentlyChecked = isOptionCheckedInFeaturesList(currentList, option);

  if (isCurrentlyChecked) {
    const preservedExtras: string[] = [];
    const nextList: string[] = [];

    for (const item of currentList) {
      if (!doesFeatureMatchOption(item, option)) {
        nextList.push(item);
        continue;
      }
      const otherMatchedLabels = ALL_CAR_OPTION_ITEMS.filter(
        (other) => other.label !== option.label && doesFeatureMatchOption(item, other)
      ).map((other) => other.label);
      preservedExtras.push(...otherMatchedLabels);
    }

    return Array.from(new Set([...nextList, ...preservedExtras])).join(', ');
  }

  const nextList = [...currentList, option.label];
  return Array.from(new Set(nextList)).join(', ');
}
