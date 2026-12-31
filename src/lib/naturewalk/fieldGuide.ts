export interface GuideRealm {
  id: string;
  name: string;
  symbol: string;
  climate:
    | 'Forests & Groves'
    | 'Highlands, Ice & Stone'
    | 'Arid & Volcanic'
    | 'Wetlands & Rivers'
    | 'Coasts & Open Sea';
  musicMode: string;
  weather: string;
  inhabitants: string;
  equation: string;
  description: string;
}

export interface GuideSystem {
  name: string;
  category: string;
  locations: string;
  equation: string;
  summary: string;
}

export const GUIDE_REALMS: GuideRealm[] = [
  // Forests & Groves
  {
    id: 'pines',
    name: 'Whispering Pines',
    symbol: '▲',
    climate: 'Forests & Groves',
    musicMode: 'D MAJ9',
    weather: 'Mist, Fog, Rain, Falling Leaves, Snow Flurry, Blizzard',
    inhabitants:
      'Woodland fox, night owl, woodpeckers, wrens, meadow asters, fireflies',
    equation: 'f(p) = fbm(p + fbm(p)); rₙ = r₀ · 0.66ⁿ',
    description:
      'Needle-carpeted boreal conifers with fractal L-system branches, dynamic canopy snow, and a trotting fox.',
  },
  {
    id: 'clearing',
    name: 'Forest Clearing',
    symbol: '◈',
    climate: 'Forests & Groves',
    musicMode: 'F LYDIAN',
    weather: 'Snow Flurry, Blizzard, Fog, Heat Lightning',
    inhabitants:
      'Forest stag, Boids night flock, hawks, meadow asters, lavender, luna moths',
    equation: 'v_i = sep + ali + coh; r(θ) = a·e^(bθ)',
    description:
      'Pine-ringed moonlit woodland glade with a grazing stag, wildflower meadow, and a mossy stone circle.',
  },
  {
    id: 'birch',
    name: 'Autumn Birch Glade',
    symbol: '▯',
    climate: 'Forests & Groves',
    musicMode: 'G PENTATONIC',
    weather: 'Falling Leaves, Mist, Rain',
    inhabitants:
      'Woodpeckers, dusk swallows, meadow asters, fluttering autumn leaves',
    equation: 'θ̈ + γθ̇ + ω²sin(θ) = F_L',
    description:
      'Silver-barked papery birch trunks beneath golden tumbling leaves and drumming woodpeckers.',
  },
  {
    id: 'bamboo',
    name: 'Jade Bamboo Grove',
    symbol: '‖',
    climate: 'Forests & Groves',
    musicMode: 'G PENTATONIC',
    weather: 'Pollen Updraft, Mist, Rain',
    inhabitants:
      'Woodpeckers, superformula moon-lilies, intimate amber paper lanterns',
    equation: 'x(y) = δ(y/L)²·²; r(y) = r₀ + a·e^(−(y/w)²)',
    description:
      'Spaced Euler-Bernoulli arching jade bamboo culms with dark internode bands and warm paper lanterns.',
  },
  {
    id: 'redwood',
    name: 'Sequoia Cathedral',
    symbol: '╿',
    climate: 'Forests & Groves',
    musicMode: 'D MAJ9',
    weather: 'Pollen Updraft, Mist, Monsoon Shower, Rain',
    inhabitants:
      'Woodpeckers, moon-lilies, giant ferns, dappled silver canopy shafts',
    equation: 'r(θ) = r₀(1 + ε·cos(mθ))',
    description:
      'Towering fluted cinnamon-bark old-growth sequoias rising above lush bracken ferns in clear cedar night air.',
  },
  {
    id: 'fungi',
    name: 'Mushroom Grotto',
    symbol: '☂',
    climate: 'Forests & Groves',
    musicMode: 'D MAJ9',
    weather: 'Pollen Updraft, Mist, Rain',
    inhabitants:
      'Luna moths, silk-thread spores, Turing-patterned giant fungi, mycelium veins',
    equation: '∂u/∂t = D∇²u − uv² + F(1 − u)',
    description:
      'Phosphorescent damp-wood hollow lit by Gray-Scott spotted gill-caps and pulsing Lichtenberg mycelium.',
  },
  {
    id: 'ruins',
    name: 'Sunken Ruins',
    symbol: '⊓',
    climate: 'Forests & Groves',
    musicMode: 'A DORIAN',
    weather: 'Fog, Mist, Rain, Pollen Updraft',
    inhabitants: 'Catenary vines, moon-lilies, wrens, fireflies',
    equation: 'r(θ) = R₀ − λ·fbm(2p); y = a·cosh(x/a)',
    description:
      'Moss-draped voussoir stone arches and overgrown colonnades reclaimed by ferns and vines.',
  },
  {
    id: 'watchers',
    name: 'Sentinel Grove',
    symbol: '‡',
    climate: 'Forests & Groves',
    musicMode: 'A DORIAN',
    weather: 'Fog, Falling Leaves, Mist, Heat Lightning',
    inhabitants: 'Cloaked peripheral sentinels, night owl, drifting leaves',
    equation: 'du = θ(μ − u)dt + σdW',
    description:
      'Hushed twilight timber corridor watched by motionless cloaked sentinel figures at the edge of vision.',
  },

  // Highlands, Ice & Stone
  {
    id: 'downs',
    name: 'Rolling Downs',
    symbol: '⌒',
    climate: 'Highlands, Ice & Stone',
    musicMode: 'C MAJ9',
    weather: 'Mist, Pollen Updraft, Rain, Heat Lightning',
    inhabitants:
      'Phyllotaxis meadow asters, lavender, hummingbirds, dusk swallows',
    equation: 'θₙ = n·137.508°, rₙ = c√n',
    description:
      'Broad pastoral chalk hills carpeted in Thomas-cluster wildflower drifts and banking evening swallows.',
  },
  {
    id: 'moor',
    name: 'Lavender Moor',
    symbol: '❀',
    climate: 'Highlands, Ice & Stone',
    musicMode: 'D MAJ9',
    weather: 'Mist, Pollen Updraft, Rain, Heat Lightning',
    inhabitants: 'Fibonacci lavender spikes, hummingbirds, fireflies',
    equation: 's(y) = s₀·e^(−αy), θₖ = k·φ',
    description:
      'Violet upland heather ridges dotted with exponentially tapering lavender spikes and hovering hummingbirds.',
  },
  {
    id: 'peaks',
    name: 'Highland Peaks',
    symbol: '❄',
    climate: 'Highlands, Ice & Stone',
    musicMode: 'F LYDIAN',
    weather: 'Snow Flurry, Diamond Dust, Blizzard, Fog',
    inhabitants:
      'Snow-capped krummholz pines, thermal-soaring golden eagles/hawks',
    equation: 'H = Σ wₖ(1 − |n|)² / (1 + α‖∇H‖²)',
    description:
      'Musgrave ridged-multifractal granite peaks with hydraulic erosion gullies, alpine treeline, and snow caps.',
  },
  {
    id: 'cloudsea',
    name: 'Cloud-Sea Overlook',
    symbol: '☁',
    climate: 'Highlands, Ice & Stone',
    musicMode: 'F LYDIAN',
    weather: 'Snow Flurry, Diamond Dust, Blizzard, Fog',
    inhabitants:
      'Soaring hawks, snow-frosted summit spires, rolling inversion clouds',
    equation: 'y_c = A·fbm(x − vt, z)',
    description:
      'High-altitude mountain ridge perched above a slow-moving nocturnal sea of moonlit inversion clouds.',
  },
  {
    id: 'glacier',
    name: 'Glacial Crevasse',
    symbol: '❖',
    climate: 'Highlands, Ice & Stone',
    musicMode: 'A DORIAN',
    weather: 'Diamond Dust, Snow Flurry, Blizzard',
    inhabitants: 'Katabatic ice-crystal prisms, refracted cerulean ice vaults',
    equation: 'I = I₀·e^(−αd); u_k = √(g′h·sinα/C_d)',
    description:
      'Arched blue-ice glacial crevasse lit by refracted moonlight and shimmering katabatic diamond dust.',
  },
  {
    id: 'cavern',
    name: 'Limestone Cavern',
    symbol: '∩',
    climate: 'Highlands, Ice & Stone',
    musicMode: 'A DORIAN',
    weather: 'Sheltered Calm (Subterranean)',
    inhabitants:
      'Echolocating jinking cave bats, stalactites, quartz veins, cave gnats',
    equation: 'E(t) = E₀·e^(−γt); r(z) = r₀·e^(−kz)',
    description:
      'Vaulted subterranean karst dripstone hall patrolled by echolocating bats and faintly glowing mineral veins.',
  },
  {
    id: 'quarry',
    name: 'Flooded Quarry',
    symbol: '◫',
    climate: 'Highlands, Ice & Stone',
    musicMode: 'A DORIAN',
    weather: 'Mist, Rain, Fog, Heat Lightning',
    inhabitants:
      'Rim-soaring hawks, diving kingfishers, dragonflies, moon-lilies, slate lizards',
    equation: 'H = Δh·⌊h/Δh⌋ + σ·fbm(p); ‖∇H‖ ≤ tan 34°',
    description:
      'Abandoned stepped cut-granite benches, talus scree, vine-draped derrick, and a deep mineral-teal flooded pit.',
  },

  // Arid & Volcanic
  {
    id: 'canyon',
    name: 'Sandstone Canyon',
    symbol: '▥',
    climate: 'Arid & Volcanic',
    musicMode: 'B♭ LYDIAN',
    weather: 'Sandstorm, Dry Heat Lightning',
    inhabitants:
      'Thermal-soaring canyon hawks, silver-sage agaves, desert lizards',
    equation: 'q = C(ρ/g)(u* − u*t)u*²',
    description:
      'Stepped umber claystone and pale limestone mesas stained with desert varnish beneath a cool desert twilight.',
  },
  {
    id: 'dunes',
    name: 'Starlit Dunes',
    symbol: '∿',
    climate: 'Arid & Volcanic',
    musicMode: 'B♭ LYDIAN',
    weather: 'Sandstorm, Dry Heat Lightning',
    inhabitants:
      'Darting desert lizards, silver-sage agaves, singing-sand rumble',
    equation: 'H = A·sin(kx + a·sin(kx))',
    description:
      'Wind-rippled barchan silica dunes swept by Bagnold saltation dust storms and dry horizon lightning.',
  },
  {
    id: 'saltflats',
    name: 'Mirror Salt Flats',
    symbol: '⬡',
    climate: 'Arid & Volcanic',
    musicMode: 'F LYDIAN',
    weather: 'Sandstorm, Dry Heat Lightning',
    inhabitants:
      'Skimming coastal terns, reflective hexagonal Voronoi salt crusts',
    equation: 'd(p) = min ‖p − cᵢ‖',
    description:
      'Vast polygonal alkali playa mirroring the moon and constellations across an unbroken horizon.',
  },
  {
    id: 'steppe',
    name: 'Whispering Steppe',
    symbol: '≋',
    climate: 'Arid & Volcanic',
    musicMode: 'C MAJ9',
    weather: 'Sandstorm, Dry Heat Lightning, Pollen Updraft',
    inhabitants:
      'Dusk swallows, meadow asters, tallgrass sedge waves, distant beacon fire',
    equation: 'Δp = u·y¹·³⁵·sin(kx − ωt)',
    description:
      'Wide-open tallgrass prairie rippling in traveling wind waves beneath a wide starry dome.',
  },
  {
    id: 'caldera',
    name: 'Obsidian Caldera',
    symbol: '△',
    climate: 'Arid & Volcanic',
    musicMode: 'B♭ LYDIAN',
    weather: 'Volcanic Embers, Tephra Ash Fall, Dry Heat Lightning',
    inhabitants:
      'Bingham lava fissures, Kelvin-Helmholtz flame plumes, micro-ember streaks',
    equation: 'v(r) ∝ 1 − (r/R)ⁿ; w_s = √(4gdρ_p/3C_dρ_a)',
    description:
      'Cracked black basalt basin with slow-creeping incandescent magma, blackbody embers, and settling ash.',
  },

  // Wetlands & Rivers
  {
    id: 'springs',
    name: 'Geothermal Springs',
    symbol: '♨',
    climate: 'Wetlands & Rivers',
    musicMode: 'C MAJ9',
    weather: 'Fog, Mist, Rain, Pollen Updraft',
    inhabitants: 'Ballistic hydrothermal geysers, travertine mineral terraces',
    equation: 'T = μ + σξ; y = v₀t − ½gt²',
    description:
      'Steaming turquoise sinter basins and periodic ballistic geyser plumes pulsing on a stochastic oscillator.',
  },
  {
    id: 'willow',
    name: 'Weeping Willow Marsh',
    symbol: '⧜',
    climate: 'Wetlands & Rivers',
    musicMode: 'G PENTATONIC',
    weather: 'Fog, Mist, Rain, Pollen Updraft',
    inhabitants:
      'Floating Fibonacci lotuses, moon-lilies, dragonflies, diving kingfishers',
    equation: 'z(s) = −k·s²; βₖ ∈ {24°, 50°, 74°}',
    description:
      'Curtain-bough weeping willows overhanging a still backwater dotted with floating lotuses and dragonflies.',
  },
  {
    id: 'bayou',
    name: 'Cypress Bayou',
    symbol: '≈',
    climate: 'Wetlands & Rivers',
    musicMode: 'G PENTATONIC',
    weather: 'Fog, Mist, Rain, Monsoon Shower, Pollen Updraft',
    inhabitants:
      'Gliding alligator, ballistic-leaping frogs, kingfishers, dragonflies, lotuses, water striders',
    equation: 'x_s(t) = A_s·sin(ks − ωt); F = F₀ + (1−F₀)(1−cosθ)⁵',
    description:
      'Southern blackwater cypress knees draped in Spanish moss with a planar water mirror, gator, and leaping frogs.',
  },
  {
    id: 'jungleriver',
    name: 'Emerald Jungle River',
    symbol: '∫',
    climate: 'Wetlands & Rivers',
    musicMode: 'G PENTATONIC',
    weather: 'Monsoon Shower, Mist',
    inhabitants:
      'Diving kingfishers, hummingbirds, dragonflies, floating lotuses, moon-lilies',
    equation: 'θ(s) = θ₀·cos(2πs/L)',
    description:
      'Meandering tropical rainforest channel draped in hanging lianas and swept by warm monsoon showers.',
  },
  {
    id: 'waterfall',
    name: 'Misty Waterfall Gorge',
    symbol: '║',
    climate: 'Wetlands & Rivers',
    musicMode: 'D MAJ9',
    weather: 'Monsoon Shower, Mist',
    inhabitants:
      'Diving kingfishers, dragonflies, mossy gorge cliffs, plunge pool',
    equation: 'y = h₀ − ½gt²; J₀(kr)e^(−γt)',
    description:
      'Sheer moss-covered cataract walls framing a plunging silver waterfall and mist-filled plunge basin.',
  },

  // Coasts & Open Sea
  {
    id: 'cove',
    name: 'Moonlit Cove',
    symbol: '◠',
    climate: 'Coasts & Open Sea',
    musicMode: 'C MAJ9',
    weather: 'Sea Spray, Ocean Storm, Fog, Rain',
    inhabitants:
      'Soaring night heron, wave-skimming coastal terns, Gerstner ocean surf',
    equation: 'P = P₀ − Σ QᵢAᵢDᵢ·sin(kᵢ·x − ωᵢt)',
    description:
      'Crescent shingle shoreline where mathematical Gerstner waves roll ashore beneath a gliding night heron.',
  },
  {
    id: 'seastacks',
    name: 'Tidal Sea Stacks',
    symbol: '⟁',
    climate: 'Coasts & Open Sea',
    musicMode: 'D MAJ9',
    weather: 'Sea Spray, Ocean Storm, Fog, Rain',
    inhabitants:
      'Wave-skimming terns, wave-cut basalt monoliths, whitecap spray',
    equation: 'r(y) = r₀(1 − 0.34·e^(−(y−3)²))',
    description:
      'Wave-cut basalt sea stacks and tidal arches battered by salt spray and breaking ocean swells.',
  },
  {
    id: 'lagoon',
    name: 'Coral Lagoon',
    symbol: '◉',
    climate: 'Coasts & Open Sea',
    musicMode: 'C MAJ9',
    weather: 'Sea Spray, Mist, Pollen Updraft',
    inhabitants:
      'Undulating manta ray, pulsating moon jellyfish, 5 reef coral species (staghorn, brain, table, tube, sea fans), terns, lotuses',
    equation: 'y = A|x|¹·³sin(kz − ωt); I_c ∝ |det(J_∇h)|⁻¹',
    description:
      'Caustic-lit turquoise reef atoll inhabited by a gliding batoid manta ray and bioluminescent jellyfish.',
  },
  {
    id: 'ocean',
    name: 'Open Ocean',
    symbol: '〰',
    climate: 'Coasts & Open Sea',
    musicMode: 'F LYDIAN',
    weather: 'Ocean Storm, Sea Spray, Heat Lightning',
    inhabitants:
      'Breaching humpback whale, porpoising dolphin pod, dynamic-soaring albatross',
    equation: 'η = Σ Aᵢcos(kᵢx − ωᵢt), ω = √(gk)',
    description:
      'Boundless pelagic night swells where humpback whales breach, dolphins porpoise, and albatross soar.',
  },
];

export const GUIDE_FLORA_TERRAIN: GuideSystem[] = [
  {
    name: 'Vogel-Spiral Phyllotaxis Meadow Asters',
    category: 'Botanical Flower',
    locations:
      'Rolling Downs, Forest Clearing, Steppe, Birch Glade, Whispering Pines',
    equation: 'rₙ = c√n, θₙ = n · 137.508°; x(t) = δt¹·⁸',
    summary:
      'Golden-angle domed pollen discs, 10 cupped Bézier ray petals, and Euler-Bernoulli curved stems swaying in GPU wind.',
  },
  {
    name: 'Fibonacci-Whorled Lavender & Heather Spikes',
    category: 'Botanical Flower',
    locations: 'Lavender Moor, Rolling Downs, Forest Clearing',
    equation: 's(y) = s₀·e^(−αy), θₖ = k · 137.508°',
    summary:
      'Silvery-sage basal rosettes topped with 4 raceme stalks whose violet florets taper exponentially toward the apex.',
  },
  {
    name: 'Gielis Superformula Cupped Moon-Lilies',
    category: 'Botanical Flower',
    locations:
      'Willow Marsh, Bamboo Grove, Sunken Ruins, Sequoia Cathedral, Jungle River, Flooded Quarry',
    equation: 'r(θ) = (|cos(mθ/4)|ⁿ² + |sin(mθ/4)|ⁿ³)^(−1/n₁)',
    summary:
      '6-lobed polar superformula corollas extruded along a recurved trumpet profile with luminous golden anthers inside.',
  },
  {
    name: 'Multi-Tier Fibonacci Water-Lilies / Lotuses',
    category: 'Botanical Flower',
    locations: 'Cypress Bayou, Willow Marsh, Jungle River, Coral Lagoon',
    equation: 'βₖ ∈ {24°, 50°, 74°}, θ = k · 137.508°',
    summary:
      '3 nested Fibonacci petal whorls around a golden stamen crown floating on notched circular water pads.',
  },
  {
    name: 'Thomas Cluster Wildflower Drifts',
    category: 'Spatial Ecology',
    locations: 'All terrestrial flower biomes',
    equation: 'X ~ Σ N(cᵢ, σ²I)',
    summary:
      'Parent colony centers with Box-Muller Gaussian daughter tufts so flowers grow in organic drifts rather than uniform noise.',
  },
  {
    name: '18 Native Botanical Tree Species & Layered Leaf Sprays',
    category: 'Botanical Trees',
    locations: 'All vegetated biomes (18 instanced species)',
    equation:
      'rₚ² = Σ r_c²; x(y) = δ(y/L)²·²; r(y) = r₀ + A·e^(−ky)(1 + ε·cos(mθ))',
    summary:
      'Includes weeping willows with tapering curtain ribbons, double-ringed bamboo culms with twig leaf fans, cathedral-buttress bayou cypresses with arching water roots & lacy Spanish moss, tiered old-growth sequoias, lenticel-banded silver birches, leaning coastal palms, wind-sculpted cliff cypresses, plank-buttress jungle banyans, stilt-root mangroves, umbrella acacias, spiral-grained junipers, moonlit sakura, sprawling live oaks, autumn maples, and golden subalpine larches.',
  },
  {
    name: '5 Reef Coral Morphologies (Staghorn, Brain, Table, Tube & Sea Fan)',
    category: 'Marine Flora',
    locations: 'Coral Lagoon',
    equation: 'r(θ,φ) = r₀ + A·sin(k·fbm(p)); L-system branching',
    summary:
      '3-level antler staghorn coral with glowing tips, Turing-grooved brain coral domes, tiered scalloped table corals, fluted organ-pipe tube clusters, and current-swaying gorgonian sea fans.',
  },
  {
    name: 'Sunken Ruins Sanctuary Architecture',
    category: 'Terrain / Landmarks',
    locations: 'Sunken Ruins',
    equation: 'r(θ) = R₀ − λ·fbm(2p); Doric fluting r = r₀(1−0.09|cos 6θ|)',
    summary:
      'Fluted colonnade arches with plinths and capitals, diagonally snapped columns with fallen drums, carved monolithic obelisks, crumbling ashlar window walls, and a 3-tier circular sanctuary altar.',
  },
  {
    name: 'GPU Upward-Normal Canopy Snow Deposition',
    category: 'Shader / Flora',
    locations:
      'Highland Peaks, Cloud-Sea, Glacier (permanent) + Pines & Clearing (live snowfall)',
    equation:
      's(n, y, S) = smoothstep(0.32, 0.78, n_y) · clamp(S + smoothstep(9.5, 14.8, y), 0, 1)',
    summary:
      'Zero-CPU shader placing moonlit snow on upper-facing boughs at alpine elevations and dynamically during snowstorms.',
  },
  {
    name: 'GPU Traveling Wind Wave',
    category: 'Shader / Physics',
    locations: 'All forests, bamboo, grasses, ferns, wildflowers',
    equation: 'Δp = u · y¹·³⁵ · sin(kx − ωt)',
    summary:
      'Vertex-shader traveling gust wave bending stems, bamboo culms, and tree canopies with zero CPU overhead.',
  },
  {
    name: 'Musgrave Ridged Multifractal & Hydraulic Erosion',
    category: 'Terrain Geomorphology',
    locations: 'Highland Peaks, Cloud-Sea Overlook, Distant 360° Horizon Ring',
    equation: 'H = Σ wₖ(1 − |n|)² / (1 + α‖∇H‖²)',
    summary:
      'Sharp alpine arêtes, eroded valleys, elevation-driven treeline/krummholz pines, granite ribs, and snow caps.',
  },
  {
    name: 'Stepped Quarry Benches & Angle-of-Repose Talus',
    category: 'Terrain Geomorphology',
    locations: 'Flooded Rock Quarry',
    equation: 'H = Δh · ⌊h / Δh⌋ + σ·fbm(p); ‖∇H‖ ≤ tan 34°',
    summary:
      'Quantized cut-stone granite terraces with vertical blast-joint cleavage, stacked blocks, and natural scree slopes.',
  },
  {
    name: 'Oriented Bruun Shoreline, Swash Foam & Intertidal Pools',
    category: 'Coastal Geomorphology',
    locations:
      'Moonlit Cove, Spray-Swept Headlands, Pelagic Deep, Coral Lagoon',
    equation: 'h(d) = −A·d²/³; wave_dir = −n_seaward',
    summary:
      'Seaward-oriented equilibrium bathymetry extending seamlessly to the ocean horizon, inward-rolling Gerstner surf with rhythmic swash lace, wet-sand foreshore gleam, and 14 carved rocky tidal pools with glassy caustics and sea anemones.',
  },
  {
    name: 'Biogeographical Constrained Hamiltonian Walk',
    category: 'Procedural World Order',
    locations: 'Global 29-Biome Loop & 3D Tabletop Map',
    equation: 'Warnsdorff Hamiltonian cycle + valid 2-opt climate mixing',
    summary:
      'Every visit generates a fresh 29-biome loop that strictly enforces coastal, volcanic, alpine, and wetland boundaries — ensuring open ocean flows to/from beaches and caldera lava never borders water or lush forests.',
  },
];

export const GUIDE_WILDLIFE: GuideSystem[] = [
  {
    name: 'Forest Stag',
    category: 'Mammal',
    locations: 'Forest Clearing',
    equation: '4-beat diagonal gait; fractal antler rₙ = r₀·0.66ⁿ',
    summary:
      'Spline torso, S-curved neck, fractal antlers, white-flagged tail, and 2-joint articulated legs.',
  },
  {
    name: 'Woodland Fox',
    category: 'Mammal',
    locations: 'Whispering Pines',
    equation:
      '2-beat diagonal trot (FL+BR / FR+BL); θ_tail = 0.24·sin(ωt − 0.8)',
    summary:
      '4 articulated 2-joint legs with charcoal socks, alert ears, white-tipped brush tail, and stop-listen head-cock pauses.',
  },
  {
    name: 'Night Owl',
    category: 'Bird',
    locations: 'Whispering Pines & Sentinel Grove',
    equation: 'Ornstein-Uhlenbeck flight; φ_bank = atan2(v²κ, g)',
    summary:
      'Traveling-wave NACA airfoil wings with banking turns and nocturnal calls.',
  },
  {
    name: 'Soaring Night Heron',
    category: 'Bird',
    locations: 'Moonlit Cove & Cypress Bayou',
    equation: 'Slow bowed wingbeats (~1.6 Hz) + coastal glide gates',
    summary:
      'Signature tucked S-curved neck, dagger bill, cambered bowed wings, and long trailing stick legs.',
  },
  {
    name: 'Drumming Woodpeckers (8)',
    category: 'Bird',
    locations: 'Whispering Pines, Sequoia Cathedral, Birch Glade, Bamboo Grove',
    equation:
      'θ(t) = A·sin(32πt)e^(−γt) [16 Hz drum] + folded-trough bounding flight',
    summary:
      'Stiff bark prop-tail, jerky vertical hitch-climbing, 16 Hz drumming with falling bark chips, and roller-coaster flight.',
  },
  {
    name: 'Diving Kingfishers (6)',
    category: 'Bird',
    locations:
      'Bayou, Willow Marsh, Jungle River, Waterfall Gorge, Flooded Quarry',
    equation:
      'Ballistic plunge y = h₀ − ½gt² + Bessel splash crown J₀(kr)e^(−γt)',
    summary:
      'Cobalt crest, spear bill, rufous breast, and folded-wing torpedo tuck triggering pooled 3D water splashes.',
  },
  {
    name: 'Thermal-Soaring Hawks / Eagles (5)',
    category: 'Bird',
    locations:
      'Sandstone Canyon, Highland Peaks, Cloud-Sea, Forest Clearing, Flooded Quarry',
    equation: 'r(t) = R₀ + a·sin(ωt), dz/dt = v_b',
    summary:
      'Broad fanned raptor tail and upward-dihedral thermal soaring with rare corrective wingbeats.',
  },
  {
    name: 'Iridescent Hummingbirds (6)',
    category: 'Bird',
    locations:
      'Jungle River, Lavender Moor, Rolling Downs (linked to real 3D blooms)',
    equation: '38 Hz figure-8 wing blur + corolla pull-back saccades',
    summary:
      'Needle bill, ruby throat, balancing tail, and linear darts between actual 3D botanical flower heads.',
  },
  {
    name: 'Coastal Terns & Dusk Swallows (12)',
    category: 'Bird',
    locations:
      'Cove, Sea Stacks, Lagoon, Salt Flats (Terns); Downs, Steppe, Birch (Swallows)',
    equation: 'Wave-trough skimming splashes & agile S-carve banking (±45°)',
    summary:
      'Deeply forked tail streamers, crescent wings, water-skim sprays, and rapid flick-flap / glide alternation.',
  },
  {
    name: 'Boids Night Flock & Woodland Wrens',
    category: 'Bird',
    locations: 'Forest Clearing sky (Boids); Pines & Trailside Perches (Wrens)',
    equation:
      'Craig Reynolds Separation + Alignment + Cohesion; ballistic flap-bound arcs',
    summary:
      'Flocking silhouettes banking into steering curvature; cocked-tail wrens flitting away when approached.',
  },
  {
    name: 'Echolocating Cave Bats',
    category: 'Mammal (Flying)',
    locations: 'Limestone Cavern',
    equation: 'High-frequency pursuit + sharp echolocation jink maneuvers',
    summary:
      'Erratic 10–12 Hz darting flight weaving between limestone stalactites and arches.',
  },
  {
    name: 'Gliding Bayou Alligator',
    category: 'Reptile',
    locations: 'Cypress Bayou',
    equation: 'Anguilliform wave x_s(t) = A_s·sin(ks − ωt)',
    summary:
      'Low U-snout, amber eye-glints, dorsal osteoderm scutes, 4 tucked swimming legs, and progressive tail undulation.',
  },
  {
    name: 'Ballistic-Leaping Bayou Frogs (4)',
    category: 'Amphibian',
    locations: 'Cypress Bayou',
    equation: 'y(t) = v_y t − ½gt² + splash ripple',
    summary:
      'Hunched torso, gold eyes, croak-throat pulse, and articulated Z-folded hind legs that snap straight in mid-air.',
  },
  {
    name: 'Bark & Desert Lizards',
    category: 'Reptile',
    locations: 'Bayou, Starlit Dunes, Flooded Quarry',
    equation: 'Lateral standing-wave S-scurry + freeze-bask head-bob',
    summary:
      'Triangular wedge head, 4 splayed legs, long whip tail, and dart-and-freeze desert behavior.',
  },
  {
    name: 'Humpback Whale & Porpoising Dolphins',
    category: 'Marine Mammal',
    locations: 'Open Ocean',
    equation:
      'GPU fluke undulation y += (z/L)²·A·sin(kz − ωt); θ = atan2(v_y, v_h)',
    summary:
      'Rolled splash-down whale breaches with pumping flukes; velocity-aligned dolphin pod with flippers and flukes.',
  },
  {
    name: 'Albatross, Moon Jellyfish & Manta Ray',
    category: 'Marine Fauna',
    locations: 'Open Ocean (Albatross); Coral Lagoon (Jellyfish & Manta)',
    equation:
      'Dynamic wave-shear soaring; GPU bell pulse & pectoral wave y = A|x|¹·³sin(kz − ωt)',
    summary:
      'Articulated soaring seabirds; 8-tentacle pulsing bioluminescent jellyfish; horned manta ray with whip tail.',
  },
  {
    name: 'Kuramoto Fireflies, Dragonflies, Luna Moths, Ants, Striders & Gnats',
    category: 'Insects',
    locations: 'Across wetlands, meadows, forests & trails',
    equation:
      'dθᵢ/dt = ωᵢ + (K/N)Σsin(θⱼ − θᵢ); Thomas attractor dx/dt = sin(y) − bx',
    summary:
      'Synchronizing firefly swarms, 18 multi-morph perching dragonflies, log-spiral luna moths, pheromone ants, burst-glide striders, and chaotic-attractor gnats.',
  },
];

export const GUIDE_WEATHER: GuideSystem[] = [
  {
    name: 'Desert Sandstorm / Dust Storm',
    category: 'Arid',
    locations:
      'Starlit Dunes, Sandstone Canyon, Mirror Salt Flats, Whispering Steppe',
    equation: 'Bagnold Saltation: q = C(ρ/g)(u* − u*t)u*²',
    summary:
      'Near-horizontal wind-sheared ochre streaks, swirling sandstone silt, warm visibility haze, and howling desert wind.',
  },
  {
    name: 'Katabatic Diamond-Dust Ice Crystals',
    category: 'Alpine & Glacial',
    locations: 'Highland Peaks, Glacial Crevasse, Cloud-Sea Overlook',
    equation: 'u_k = √(g′h · sinα / C_d)',
    summary:
      'Sparkling silver-cyan ice prisms suspended in clear moonlit alpine air without obscuring the peaks.',
  },
  {
    name: 'Coastal Sea-Spray Squall & Ocean Storm',
    category: 'Marine',
    locations: 'Open Ocean, Moonlit Cove, Tidal Sea Stacks, Coral Lagoon',
    equation:
      'Monahan Aerosol Flux: dF/dr ∝ U₁₀^3.41; JONSWAP η = Σ Aᵢcos(kᵢx − ωᵢt)',
    summary:
      'Horizontal saline spindrift whipped off breaking wave crests, amplifying ocean swells up to 2.3×.',
  },
  {
    name: 'Stokes Snow Flurry & Log-Shear Blizzard',
    category: 'Winter',
    locations:
      'Highland Peaks, Cloud-Sea, Glacier, Forest Clearing, Whispering Pines',
    equation: 'v_t ∝ r¹ᐟ²; u(y) = (u*/κ)·ln(y/z₀) + dW',
    summary:
      'Multi-scale pendulum snow descent or high-wind blizzard shear that dynamically accumulates snow on tree canopies.',
  },
  {
    name: 'Rain Squall & Tropical Monsoon Shower',
    category: 'Precipitation',
    locations:
      'Temperate forests, meadows, coasts, wetlands, Jungle River, Waterfall Gorge, Flooded Quarry',
    equation: 'v(y) = u*·ln(y/z₀) + v_term',
    summary:
      'Logarithmic wind-sheared 3D rain streaks coupled with dynamic puddle wetness and soft rain audio.',
  },
  {
    name: 'Beer-Lambert Fog Bank & Advection Mist',
    category: 'Atmospheric',
    locations:
      'Wetlands, forests, coasts, meadows, quarry (excluded from arid/volcanic realms)',
    equation: 'τ(y) = σ₀·e^(−β(y−y₀)); ∂C/∂t + v·∇C = D∇²C',
    summary:
      'Smooth visibility envelopes calibrated per biome so giant trunks and silhouettes remain readable.',
  },
  {
    name: 'Volcanic Embers & Tephra Ash Fall',
    category: 'Volcanic',
    locations: 'Obsidian Caldera',
    equation: 'w_s = √(4gdρ_p / 3C_dρ_a)',
    summary:
      'Buoyant glowing ember sparks interleaved with slow-settling charcoal volcanic ash flakes.',
  },
  {
    name: 'Multi-Stroke Forked Heat Lightning',
    category: 'Electrical',
    locations: 'Arid deserts, plains, caldera, ocean, clearings, quarry',
    equation: 'I(t) = Σ Aₖ·exp(−(t − tₖ)/τₖ)',
    summary:
      'Recursive midpoint-displaced fractal lightning bolts high above the horizon with delayed thunder and silhouette rim-flashes.',
  },
  {
    name: 'Tumbling Autumn Leaves & Thermal Pollen Updrafts',
    category: 'Biological',
    locations:
      'Birch Glade, Pines, Sentinel Grove (Leaves); Meadows, Bamboo, Fungi, Wetlands (Pollen)',
    equation: 'θ̈ + γθ̇ + ω²sin(θ) = F_L; dz/dt = v_b + fbm(p)',
    summary:
      'Coupled pitch-roll leaf flutter and buoyant golden spore/pollen plumes drifting in stochastic OU wind.',
  },
  {
    name: 'Full-Sky Celestial Phenomena (5 Modes)',
    category: 'Celestial / Atmospheric',
    locations: 'Global Sky Dome (every 150–240s, reflected on all water)',
    equation: 'Re(Yₗᵐ(θ,φ)), e⁻⁽ⁿ·ᵈ⁾²·fbm, 22° halo & rayed aurora',
    summary:
      'Occasional full-vault spectacles: Geomagnetic Corona Aurora, Celestial Galactic Rift, Eclipse Corona with 22° iridescent halo, music-reactive Spherical Harmonic Vault, and Ionized Meteor Cascade with comet dust fan.',
  },
];

export const GUIDE_AUDIO_SHADER: GuideSystem[] = [
  {
    name: 'Brian Eno Polymetric Prime Tape Loops',
    category: 'Generative Music',
    locations: 'Global (6 consonant harmonic modes mapped per biome)',
    equation: 'T ∈ {5.3, 7.9, 11.3, 13.7, 19.1} s (mutually prime)',
    summary:
      '5 asynchronous prime-length loops in D Maj9, F Lydian, C Maj9, A Dorian, B♭ Lydian & G Pentatonic that never exactly repeat.',
  },
  {
    name: 'Euclidean Light Percussion & Basinski Disintegration',
    category: 'Generative Music',
    locations: 'Global (percussion silent ~70% of the time)',
    equation: 'E(3,8), E(5,13), E(4,11) via Bjorklund floor-step',
    summary:
      'Rare meditative pulses plus slow "Other Room" low-pass muffle and subtle tape-wow disintegration arcs.',
  },
  {
    name: 'Half-Float HDR ACES & Selective ASCII Corona',
    category: 'Rendering Pipeline',
    locations: 'Global WebGL Post-Process',
    equation: 'ACES(x) = x(2.51x + 0.03) / (x(2.43x + 0.59) + 0.14)',
    summary:
      '16-bit Half-Float render targets with 8-tap selective bloom around fire, lanterns, lava, and glowing wildlife.',
  },
  {
    name: 'Directional Light-Aware & Flash-Reactive 3D Outlines',
    category: 'Rendering Pipeline',
    locations: 'Global WebGL Post-Process',
    equation: 'rim = dot(n_depth, uMoonScreenDir) + hdrCorona',
    summary:
      'Hardware DepthTexture silhouettes shaded with moonlit silver rims on lit sides, dark ink creases on shadow sides, and colored bounce-rims from local lights.',
  },
  {
    name: 'Multi-Script Monospace Atlas & Centered Cell Breathing',
    category: 'Rendering Pipeline',
    locations: 'Global (7 biome-tuned script banks)',
    equation: 'OU cell-size random walk anchored at (0.5, 0.36) horizon',
    summary:
      '256-slot atlas spanning Latin, CJK nature strokes, Greek/Cyrillic, Hangul Jamo, Braille/Runes, and directional box-drawing contours.',
  },
];
