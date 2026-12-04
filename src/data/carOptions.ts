export interface CarOptionItem {
  label: string;
  whatItIs: string;
  locationInCar: string;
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
          'Adaptive Cruise Control automatically maintains a set highway speed and slows down or speeds up to keep a safe distance from the car ahead.',
        locationInCar:
          'Distance & speed buttons on steering wheel spoke; millimeter-wave radar behind front grille emblem.',
        aliases: ['acc', 'adaptive cruise', 'radar cruise', 'propilot', 'safety sense'],
      },
      {
        label: 'Air Conditioner',
        whatItIs:
          'Cabin climate cooling and heating system that regulates airflow, temperature, and humidity inside the passenger cabin.',
        locationInCar:
          'Center dashboard climate control dials or touchscreen; evaporator & blower behind dash; compressor in engine bay.',
        aliases: ['air conditioner', 'air conditioning', 'a/c', 'climate control'],
      },
      {
        label: 'Audio Player',
        whatItIs:
          'Factory or Japanese-market head unit supporting radio, CD/DVD, AUX, USB, or Bluetooth audio playback.',
        locationInCar:
          'Upper-center dashboard infotainment bay with speakers mounted in the doors and dashboard corners.',
        aliases: ['audio player', 'jbl', 'bose', 'rockford', 'apple carplay', 'audio'],
      },
      {
        label: 'Both Power Slide Door',
        whatItIs:
          'Motorized electric opening and closing on both the left and right rear passenger sliding doors via handle pull, dash button, or key fob.',
        locationInCar:
          'Left and right rear passenger sliding doors, with control switches on the driver dashboard and door pillars.',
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
          'Dedicated refrigerated cool-box compartment or auxiliary cooling unit for keeping drinks cold on long drives.',
        locationInCar:
          'Built inside the front center console armrest storage box or rear cabin cool-box compartment.',
        aliases: ['cooler', 'cool box', 'fridge'],
      },
      {
        label: 'Cruise Control',
        whatItIs:
          'Maintains a steady vehicle cruising speed on highways without needing to keep your foot on the accelerator pedal.',
        locationInCar:
          'Right-hand steering wheel spokes or a dedicated stalk mounted behind the right side of the steering wheel.',
        aliases: ['cruise control'],
      },
      {
        label: 'Double Air Conditioner',
        whatItIs:
          'Dual-zone or separate front and rear A/C cooling systems providing stronger airflow to 2nd and 3rd row passengers.',
        locationInCar:
          'Main climate controls on front center dash plus an independent rear A/C control panel mounted on the cabin ceiling or rear console.',
        aliases: [
          'double air conditioner',
          'dual rear air conditioning',
          'dual-zone climate',
          'dual zone climate',
          'rear a/c',
        ],
      },
      {
        label: 'Left Side Power Slide Door',
        whatItIs:
          'Electric motorized sliding door on the left (curbside in RHD vehicles) rear passenger entry for effortless boarding.',
        locationInCar:
          'Left-side rear passenger sliding door, with an activation switch near the steering column and inside the B-pillar.',
        aliases: ['left side power slide door', 'left power slide door'],
      },
      {
        label: 'Navigation System',
        whatItIs:
          'In-dash GPS navigation display showing maps, vehicle route data, multimedia menus, and parking camera feeds.',
        locationInCar:
          'Integrated center dashboard screen connected to a roof or dashboard GPS antenna.',
        aliases: ['navigation system', 'navigation', 't-connect display', 'navi'],
      },
      {
        label: 'Paddle Shift',
        whatItIs:
          'Fingertip gearshift levers mounted behind the steering wheel allowing manual sequential up-shifts and down-shifts.',
        locationInCar:
          'Mounted directly behind the left (-) and right (+) horizontal spokes of the steering wheel.',
        aliases: ['paddle shift', 'paddle shifters'],
      },
      {
        label: 'Power Back Door',
        whatItIs:
          'Electric motorized tailgate that opens and closes automatically at the press of a button or smart key.',
        locationInCar:
          'Rear tailgate / hatch inner edge button, driver-side dash switch, and tailgate actuator struts.',
        aliases: ['power back door', 'power tailgate', 'power rear liftgate', 'kick sensor'],
      },
      {
        label: 'Power Seat',
        whatItIs:
          'Electric seat motors that adjust seat position forward/back, height, backrest recline, and lumbar support.',
        locationInCar:
          'Adjustment levers located along the outer lower side trim of the driver and/or front passenger seat.',
        aliases: ['power seat', 'power ottoman', 'electric seat'],
      },
      {
        label: 'Power Steering',
        whatItIs:
          'Hydraulic or electric steering assist system reducing steering wheel effort during low-speed turns and parking.',
        locationInCar:
          'Steering column electric assist motor or engine-bay hydraulic steering pump connected to the front steering rack.',
        aliases: ['power steering'],
      },
      {
        label: 'Power Window All',
        whatItIs:
          'Electric window lift motors fitted across all front and rear passenger doors, controlled from the driver master switch.',
        locationInCar:
          'Master 4-window switch panel on the driver door armrest plus individual switches on each passenger door.',
        aliases: ['power window all', 'power windows', 'all power windows'],
      },
      {
        label: 'Power Window Driver',
        whatItIs:
          'Electric power window motor fitted exclusively for the driver side door (often with one-touch auto down).',
        locationInCar:
          'Single electric window switch mounted on the driver door interior armrest panel.',
        aliases: ['power window driver'],
      },
      {
        label: 'Power Window Front',
        whatItIs:
          'Electric window lift mechanisms installed on both front driver and front passenger doors.',
        locationInCar:
          'Switch panels mounted on the front left and front right interior door armrests.',
        aliases: ['power window front'],
      },
      {
        label: 'Push Start',
        whatItIs:
          'Keyless engine ignition button allowing you to start or stop the engine while keeping the smart key in your pocket.',
        locationInCar:
          'Circular Start/Stop button on the dashboard immediately beside the steering wheel column.',
        aliases: ['push start', 'smart key', 'smart entry', 'keyless start'],
      },
      {
        label: 'Steering Switch',
        whatItIs:
          'Thumb buttons integrated into the steering wheel to control audio volume, track selection, phone calls, and cluster info.',
        locationInCar:
          'Embedded into the left and right spoke faces of the driver steering wheel.',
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
          'Factory or sport-package front lower bumper lip spoiler that improves front-end stance and aerodynamics.',
        locationInCar:
          'Fitted along the lower bottom edge of the front bumper.',
        aliases: ['aero front', 'front lip', 'front spoiler'],
      },
      {
        label: 'Aero Rear',
        whatItIs:
          'Sculpted lower rear bumper skirt or diffuser valance giving the tail end a lower, sportier profile.',
        locationInCar:
          'Mounted along the bottom lower valance of the rear bumper.',
        aliases: ['aero rear', 'rear skirt', 'rear diffuser'],
      },
      {
        label: 'Aero Side',
        whatItIs:
          'Contoured aerodynamic side skirt extensions running cleanly beneath the doors along both flanks.',
        locationInCar:
          'Mounted on the lower rocker panels between the front and rear wheel arches on both sides.',
        aliases: ['aero side', 'side skirts', 'side steps'],
      },
      {
        label: 'Alloy Wheels',
        whatItIs:
          'Lightweight aluminum-alloy rims offering sharper looks, better brake cooling, and reduced unsprung weight compared to steel wheels.',
        locationInCar:
          'Mounted on all four wheel hubs inside the tires.',
        aliases: ['alloy wheels', 'alloy', 'alloys'],
      },
      {
        label: 'Grill Guard',
        whatItIs:
          'Heavy-duty front steel or stainless bull bar protecting the headlights, bumper, and radiator grille on rough roads.',
        locationInCar:
          'Bolted directly in front of the front bumper and center radiator grille.',
        aliases: ['grill guard', 'grille guard', 'bull bar'],
      },
      {
        label: 'Rear Spoiler',
        whatItIs:
          'Aerodynamic wing mounted at the rear roofline or trunk lid to reduce rear lift and add sporty styling.',
        locationInCar:
          'Top edge of the rear tailgate hatch or upper edge of the sedan trunk lid.',
        aliases: ['rear spoiler', 'roof spoiler'],
      },
      {
        label: 'Wood Combination Steering',
        whatItIs:
          'Luxury steering wheel finished with polished wood-grain trim arcs paired with leather side grips.',
        locationInCar:
          'Top and bottom grip sections of the driver steering wheel rim.',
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
          'Roof mounting feet and transverse crossbars ready to hold cargo baskets, ladders, or roof boxes.',
        locationInCar:
          'Clamped across the top roof gutters or mounted onto the roof rails.',
        aliases: ['carrier base', 'cross bars', 'roof crossbars'],
      },
      {
        label: 'Roof Box',
        whatItIs:
          'Lockable aerodynamic hardshell rooftop cargo pod providing waterproof extra luggage capacity.',
        locationInCar:
          'Mounted horizontally overhead onto roof crossbars on top of the cabin roof.',
        aliases: ['roof box'],
      },
      {
        label: 'Roof Carrier',
        whatItIs:
          'Open tubular steel or aluminum rooftop cargo rack designed for bulky luggage, commercial gear, or expedition loads.',
        locationInCar:
          'Mounted across the top roof panel via gutter or rail brackets.',
        aliases: ['roof carrier', 'roof rack'],
      },
      {
        label: 'Roof Rails',
        whatItIs:
          'Factory longitudinal rails running front-to-back along the roof edges for attaching racks or crossbars.',
        locationInCar:
          'Left and right outer edges along the length of the vehicle roof.',
        aliases: ['roof rails', 'roof rail'],
      },
      {
        label: 'Sun Roof',
        whatItIs:
          'Tilt-and-slide tinted glass roof panel that opens electrically to let in fresh air and sunlight.',
        locationInCar:
          'Forward section of the roof directly above the front seats, with overhead console switch.',
        aliases: ['sun roof', 'sunroof', 'moonroof'],
      },
      {
        label: 'Double Sun Roof',
        whatItIs:
          'Dual-panel roof setup combining a front tilt/slide sunroof with a second panoramic glass moonroof for rear passengers.',
        locationInCar:
          'Two glass panels positioned on the roof above both the 1st-row and 2nd-row seats.',
        aliases: ['double sun roof', 'twin moonroof', 'twin moonroofs', 'double sunroof'],
      },
      {
        label: 'Glass Roof',
        whatItIs:
          'Full-length fixed panoramic tinted glass roof offering wide overhead sky views with an interior sunshade.',
        locationInCar:
          'Main overhead roof surface spanning from the windshield header back over the rear seats.',
        aliases: ['glass roof', 'panoramic roof'],
      },
      {
        label: 'Fog Light',
        whatItIs:
          'Low-mounted wide-angle lamps that cut under mist, heavy rain, and dust without reflecting glare back at the driver.',
        locationInCar:
          'Recessed into the lower left and right corners of the front bumper.',
        aliases: ['fog light', 'fog lights', 'fog lamp'],
      },
      {
        label: 'HID Light',
        whatItIs:
          'High-Intensity Discharge (Xenon) projector headlamps delivering bright, crisp white-blue illumination down the road.',
        locationInCar:
          'Main left and right front headlamp housings with high-voltage ballasts mounted underneath.',
        aliases: ['hid light', 'hid', 'xenon'],
      },
      {
        label: 'LED Light',
        whatItIs:
          'Modern energy-efficient LED headlamps and daytime running lights offering instant brightness and long service life.',
        locationInCar:
          'Front headlamp assemblies, daytime running strips, and often rear tail lamp clusters.',
        aliases: ['led light', 'led headlamp', 'led headlight', 'bi-led', 'led daytime'],
      },
      {
        label: 'High Roof',
        whatItIs:
          'Factory raised roofline structure giving taller interior standing headroom and extra vertical cargo volume.',
        locationInCar:
          'Elevated upper roof shell above the cabin and rear cargo compartment (common on vans/Hiace).',
        aliases: ['high roof'],
      },
      {
        label: 'New Shape',
        whatItIs:
          'Updated generation body style or late-model facelift featuring modernized grille, headlights, bumpers, and interior trim.',
        locationInCar:
          'Full exterior body design (front fascia, lamps, quarter panels & rear taillights).',
        aliases: ['new shape', 'facelift'],
      },
      {
        label: 'Slide Glass',
        whatItIs:
          'Rear side passenger or cargo windows engineered to slide horizontally open for direct cabin ventilation.',
        locationInCar:
          'Side rear sliding doors or rear quarter glass frames on vans and commercial vehicles.',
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
          'Anti-Lock Braking System rapidly pulses brake pressure during emergency stops so the wheels do not lock up and you retain steering.',
        locationInCar:
          'Hydraulic ABS pump/modulator inside the engine bay and wheel speed sensors at all four wheel hubs.',
        aliases: ['abs', 'anti-lock braking'],
      },
      {
        label: 'Air Bag',
        whatItIs:
          'Supplemental Restraint System (SRS) cushions that deploy instantaneously upon impact to protect occupants.',
        locationInCar:
          'Steering wheel center hub, front passenger upper dashboard, and often seat sides & roof pillars.',
        aliases: ['air bag', 'airbag', 'airbags', 'srs'],
      },
      {
        label: 'Around View Monitor',
        whatItIs:
          '360-degree bird’s-eye overhead camera display stitching 4 wide-angle feeds together for tight maneuvering.',
        locationInCar:
          'Four micro-cameras in the front grille, left & right side mirrors, and rear tailgate; viewed on dash screen.',
        aliases: ['around view monitor', '360-degree', '360 degree', 'surround camera', 'view monitor'],
      },
      {
        label: 'Back Camera',
        whatItIs:
          'Rearward wide-angle camera that turns on automatically in Reverse gear with parking guide lines.',
        locationInCar:
          'Mounted above the rear license plate / tailgate handle recess; displays on the center dashboard screen.',
        aliases: ['back camera', 'reverse camera', 'reverse cam', 'rear camera'],
      },
      {
        label: 'Front Camera',
        whatItIs:
          'Forward blind-spot camera helping the driver check cross-traffic at narrow alleys or clear tight front curbs.',
        locationInCar:
          'Embedded inside the front radiator grille or beneath the front emblem.',
        aliases: ['front camera'],
      },
      {
        label: 'Side Camera',
        whatItIs:
          'Curbside wide-angle camera showing the front-left wheel area to prevent curb scraping on narrow streets.',
        locationInCar:
          'Recessed into the underside housing of the outer wing mirror.',
        aliases: ['side camera', 'blind spot'],
      },
      {
        label: 'Corner Sensor',
        whatItIs:
          'Ultrasonic bumper proximity sensors emitting faster warning beeps as you approach walls, bollards, or vehicles.',
        locationInCar:
          'Small flush-mounted circular sensor buttons set into the front and rear bumper corners.',
        aliases: ['corner sensor', 'parking sensor', 'clearance sonar'],
      },
      {
        label: 'ESC',
        whatItIs:
          'Electronic Stability Control detects skidding or loss of grip and automatically brakes individual wheels to keep the vehicle stable.',
        locationInCar:
          'Integrated into the under-hood brake control module with a yaw-rate sensor beneath the center console.',
        aliases: ['esc', 'vsc', 'stability control', 'pre-collision', 'collision mitigation', 'pre-crash'],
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
          'Automated folding or swinging passenger entry door controlled directly from the driver cockpit.',
        locationInCar:
          'Front-left passenger entry doorway (minibuses/vans) operated by a lever or switch beside the driver.',
        aliases: ['auto door'],
      },
      {
        label: 'Back Tire',
        whatItIs:
          'Dedicated full-size spare tire mounted externally on the rear tailgate or heavy-duty rear axle tire package.',
        locationInCar:
          'Bolted onto the exterior rear swing-out door carrier or mounted under the rear chassis frame.',
        aliases: ['back tire', 'spare tire'],
      },
      {
        label: 'Just Low',
        whatItIs:
          'Japanese commercial truck flat-bed specification using smaller rear tires to keep the cargo floor low and completely flat without wheel-well humps.',
        locationInCar:
          'Rear cargo deck floor and smaller-diameter dual rear wheels at the rear axle.',
        aliases: ['just low'],
      },
      {
        label: 'Half Leather Seat',
        whatItIs:
          'Sport-luxury two-tone seats featuring durable leather outer bolsters paired with breathable fabric or suede seat centers.',
        locationInCar:
          'Front driver/passenger and rear row seat cushions and backrests inside the cabin.',
        aliases: ['half leather seat', 'half leather'],
      },
      {
        label: 'Leather Seat',
        whatItIs:
          'Full genuine or perforated synthetic leather seat upholstery offering upscale comfort and easy wipe-clean maintenance.',
        locationInCar:
          'All driver and passenger seat cushions, bolsters, and headrests inside the cabin.',
        aliases: ['leather seat', 'leather seats', 'leather interior', 'nappa leather'],
      },
      {
        label: 'Same Tire',
        whatItIs:
          'Equal wheel and tire diameter fitted front and rear (versus smaller Just-Low rear tires) for higher ground clearance on rough terrain.',
        locationInCar:
          'Both front and rear wheel hubs and tires across the chassis.',
        aliases: ['same tire'],
      },
      {
        label: 'Side Lift Up Seat',
        whatItIs:
          'Japanese factory Welcab mobility seat that swivels and lowers electrically outside the doorway for wheelchair or elderly transfer.',
        locationInCar:
          'Front passenger or 2nd-row side door seat base with wired remote or side-seat control switches.',
        aliases: ['side lift up seat', 'welcab', 'lift up seat'],
      },
      {
        label: 'Sloper',
        whatItIs:
          'Factory wheelchair access conversion with a folding rear aluminum ramp and kneeling rear suspension.',
        locationInCar:
          'Rear tailgate opening and lowered cargo floor deck with integrated tie-down straps.',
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
    option.label === 'Back Camera' &&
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
      // If a legacy compound entry (e.g. "Sunroof & Roof Rails") also matched other options,
      // preserve those other option labels cleanly before removing the compound string.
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
