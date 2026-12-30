import { ForestZone, WeatherMood } from './types';

/**
 * 10x Expanded Nocturnal & Environmental Poetry Corpus (~1,550+ curated words).
 * Stored as space-delimited lexicons and split once at module load for compact bundle size.
 */
function words(str: string): string[] {
  return str.trim().split(/\s+/).filter(Boolean);
}

export const BIOME_CORPUS: Record<
  ForestZone,
  { calm: string[]; eerie: string[] }
> = {
  pines: {
    calm: words(`
      moss cedar needle breath resin bark bough fern quiet hush pinewood
      canopy sapling loam lichen hemlock spruce fir timber thicket glade
      understory pine-cone bracken softwood shade dewdrop twilight damp
      greenwood rootlet humus frond evergreen trailhead woodland clearing
      softly needlebed pine-scent velvet shelter dusk-green boughs mossy
      hollows fern-curl sapwood heartwood grove quietude forest-floor
      pine-hush cedar-smoke leafmold dampness shadow-moss silver-bark
    `),
    eerie: words(`
      deeper again roots stride behind counted still watching tangled
      forgotten footsteps labyrinth crooked unlit swallowed dense silence
      circling unmapped narrowing hollow-trunk unseen crooked-bough
      whispered-name unmarked turning-back deeper-still lost-trail
      overgrown creeping breathless shadowed-path older-than-memory
      uncounted echoing-step watchful-darkness folded-woods stillness
    `),
  },
  clearing: {
    calm: words(`
      stone ring granite open sky hum light lichen cold monolith circle
      meadow-stone starlit-ground quartz feldspar stillness altar clearing
      zenith silver-grass pale-stone open-air night-sky axis compass
      cardinal equinox solstice alignment mineral weathered-granite
      moon-dial quiet-center stone-circle moss-ring pale-earth stillness
      standing-stone threshold meridian calm-center horizon-ring pale-light
      heather-tuft ancient-slab dew-stone silent-ground star-ring
    `),
    eerie: words(`
      turned eighth center folded waiting before listen humming-stone
      missing-pillar counted-wrong magnetic-pull remembered-place
      returned-again doorway-without-wall threshold-hum static-air
      watching-stones older-geometry unspoken-vow inverted-compass
      half-remembered-circle hollow-ring pale-witness echo-chamber
      time-slipped standing-still waiting-for-you seventh-turn
    `),
  },
  downs: {
    calm: words(`
      meadow clover slope breeze green crest soft rolling field pasture
      hillside wild-thyme yarrow chamomile grass-wave knoll contour
      sweetgrass turf hollow-vale pastureland upland ridge-line
      soft-hillock breeze-swept meadowlark dew-blade night-clover
      gentle-grade rolling-earth open-pasture green-swell heather
      wind-ripple hill-crest quiet-field silver-grassland night-breeze
      chalk-down buttercup sorrel fescue meadow-hush sweeping-slope
      soft-contour rolling-dark pasture-mist velvet-hill
    `),
    eerie: words(`
      distant lone shadow horizon drifting lone-oak far-ridge
      unbroken-darkness wind-sigh empty-hillside miles-away
      following-contour silhouetted-tree nowhere-to-hide wide-open
      watching-crest shifting-grass lone-figure far-off-hum
      endless-undulation unnamed-hill forgotten-boundary pale-rise
      drifting-shade restless-grass beyond-the-crest
    `),
  },
  peaks: {
    calm: words(`
      frost snow summit ridge crystal white aurora glacier rime alpine
      granite-spire scree-slope timberline snowfield ice-crust col
      mountain-pass starlit-peak wind-scoured firn icicle powder-drift
      high-saddle crag-face alpine-air snow-crest frozen-tarn pinnacle
      frost-flower silver-ridge sharp-air moonlit-glacier pale-summit
      cirque moraine snow-cap ice-needle clear-altitude crystalline
      thin-light mountain-hush cold-clarity starlight-on-snow
      high-pass frosted-spruce ridge-wind alpine-quiet
    `),
    eerie: words(`
      frozen altitude breathless vanished pale thin vertigo whiteout
      crevasse shear-drop numb-fingers subzero unforgiving-ridge
      lost-cairn ghost-summit howling-pass thin-oxygen ice-crack
      blue-shadow steep-abyss swallowed-tracks brittle-air
      ancient-ice endless-ascent cold-silence unblinking-stars
      wind-carved-bone snow-blind frozen-breath high-solitude
    `),
  },
  canyon: {
    calm: words(`
      strata ochre mesa cliff sandstone echo gorge carved red-rock
      butte arroyo canyon-wall iron-oxide layered-stone desert-varnish
      alcove rimrock talus-slope striated-cliff terracotta sediment
      narrow-pass dry-wash eroded-arch sunlit-memory warm-stone
      canyon-floor vermilion-band ancient-seabed wind-carved
      stepped-ledge copper-dust quiet-chasm deep-strata mineral-band
      sandstone-shelf dusk-ochre canyon-breeze stone-corridor
      weathered-pillar layered-time warm-rock dry-echo
    `),
    eerie: words(`
      narrow walls ancient watching deep bottleneck towering-slab
      crushing-height hollow-reverb shadowed-slot rockfall-hush
      labyrinth-gorge trapped-wind dry-bones slit-of-sky
      centuries-of-weight carved-by-nothing echoing-footstep
      unseen-rim dark-fissure red-silence watching-ledge
      labyrinthine-stone buried-riverbed motionless-chasm
    `),
  },
  caldera: {
    calm: words(`
      basalt ember ash magma flame warmth obsidian cinder volcanic
      fissure-glow thermal-vent pumice scoria lava-crust hearth-heat
      incandescent black-glass molten-seam orange-pulse warm-updraft
      volcanic-glass glowing-crack slow-magma ember-drift heat-shimmer
      basalt-column fumarole cinder-cone dark-stone glowing-vein
      fire-breath molten-gold crusted-flow warm-ash night-forge
      deep-hearth lava-pool glowing-ridge charcoal-crust
      igneous-wall ember-light volcanic-hush
    `),
    eerie: words(`
      molten fracture beneath glowing sulfur slow blistered-earth
      cracking-crust subterranean-pulse choked-air smoke-column
      breathing-fissure unstable-ground fever-heat seared-stone
      blackened-rim rising-choke deep-rumble ash-shroud
      unforgiving-glow ancient-wound smoking-abyss shifting-crust
      scalding-breath restless-magma burning-below
    `),
  },
  cavern: {
    calm: words(`
      crystal drip vault quartz glowworm limestone echo hush stalactite
      stalagmite calcite grotto mineral-vein subterranean-pool flowstone
      speleothem quiet-chamber damp-stone water-chime stone-arch
      cyan-gleam translucent-point underground-hush cool-air cavern-roof
      mineral-drop echoing-pool smooth-limestone deep-sanctuary
      crystal-cluster cave-pearl damp-granite quiet-vault dark-water
      silver-drip hollow-cathedral calm-underworld pale-quartz
      still-puddle stone-rib
    `),
    eerie: words(`
      underground no-sky wings blind deepest still pitch-black
      enclosed-darkness ceiling-above echolocation lost-direction
      buried-alive endless-tunnel damp-breath unseen-drop
      clicking-in-dark claustrophobic-hush swallowed-light
      no-horizon cold-sweat-stone subterranean-maze unheard-voice
      ancient-dark hollow-wingbeat below-the-roots
      forgotten-chamber stone-womb
    `),
  },
  bayou: {
    calm: words(`
      cypress moss bayou reeds lily mirror tannin ripple slow backwater
      spanish-moss water-lily cypress-knee willow-drape dark-mirror
      still-water duckweed heron-flight frog-chorus warm-humidity
      marsh-grass cattail-plume drifting-petal peat-water lantern-glow
      mudbank swamp-orchid quiet-slough submerged-root lazy-current
      evening-cicada water-strider silver-ripple mossy-limb
      southern-night humid-hush water-reflection lotus-leaf
      slow-bayou twilight-marsh
    `),
    eerie: words(`
      submerged watching scales sinking still lantern deep
      alligator-wake brackish-dark drowned-timber silt-bottom
      marsh-gas ghostly-moss tangled-roots unblinking-eyes
      sucking-mud willow-shroud stagnant-mirror drifting-wisp
      half-sunken-pier buzzing-dark humid-dread unseen-ripple
      bog-light slow-predator beneath-the-surface
      swallowed-by-reeds
    `),
  },
  steppe: {
    calm: words(`
      prairie flat stars grass beacon vast open wind sky savanna
      tallgrass feather-grass endless-plain horizon-line night-breeze
      wild-rye bluestem open-expanse starlit-plain distant-hearth
      campfire-glow wide-sky grass-ocean flatland whispering-blades
      night-horizon silver-plain gentle-gust meadow-sea open-air
      far-campfire constellation-dome quiet-steppe prairie-hush
      soft-earth wind-swept-plain endless-sky
    `),
    eerie: words(`
      endless far firelight alone horizon nowhere-landmark
      infinite-flatness tiny-flame miles-of-grass unguarded-open
      watching-sky exposed-plain wind-without-wall distant-smoke
      who-lit-the-fire empty-leagues drifting-sparks
      boundless-night vanishing-point unmeasured-distance
      solitary-beacon flat-eternity
    `),
  },
  dunes: {
    calm: words(`
      sand dune starlight ridge wind cactus dry horizon vast saguaro
      ripple-mark slip-face silica-grain desert-night dry-air
      crescent-dune barchan moonlit-sand arid-hush mesquite-thorn
      creosote-scent cool-sand clear-zenith star-arch wind-ripple
      pale-dune desert-floor quiet-expanse fine-grain ochre-sand
      midnight-desert dry-breeze sand-crest silent-erg
      sculpted-ridge warm-day-memory
    `),
    eerie: words(`
      mirage erased tracks endless silent heat shifting swallowed-path
      wind-wiped dry-throat ghost-dune wandering-sand
      no-water-ahead bleached-wood phantom-oasis shifting-crest
      buried-stone timeless-drift desiccated-silence
      unmarked-expanse lost-bearing sand-whisper
      erasing-every-step
    `),
  },
  cove: {
    calm: words(`
      tide foam shore salt swell moon driftwood surf horizon breaker
      sea-spray shingle-beach tidal-pool kelp-ribbon moon-path
      ocean-breath sandbar sea-breeze ebb-tide flood-tide salt-air
      whitecap wave-crest pebble-roll bay-water silver-surf
      coastal-mist quiet-harbor sea-foam moonlit-swell
      shoreline-hush wet-sand coastal-night ocean-rhythm
      shell-fragment tide-line
    `),
    eerie: words(`
      undertow distant sunken pilings echo returning black-water
      abyssal-shelf rotting-pier foghorn-memory pulled-outward
      dark-swell submerged-wreck cold-surf endless-ocean
      vanished-sailors salt-stung hollow-breaker receding-tide
      unseen-depth ghost-light-at-sea riptide-hush
      swallowed-by-swell
    `),
  },
  watchers: {
    calm: words(`
      tall timber frost fog canopy shadow night vines ancient-oak
      old-growth towering-trunk cathedral-woods deep-shade ivy-drape
      velvet-darkness fern-carpet hushed-grove silver-mist
      lichen-beard old-bark gnarled-limb silent-aisle moss-blanket
      midnight-canopy dense-woodland twilight-pillar
      quiet-sanctuary shadowed-glade
    `),
    eerie: words(`
      closer between listening stepped almost stay watched again
      tall-silhouette peripheral-glimpse behind-the-trunk
      dont-look-directly breathing-nearby eyes-in-the-dark
      still-when-you-turn stepping-sideways just-out-of-focus
      ancient-attention quiet-companionship unblinking-gaze
      you-were-expected leaning-closer counting-your-steps
      almost-human-shape standing-between-pines
    `),
  },
  bamboo: {
    calm: words(`
      bamboo culm internode jade-stalk green-hollow wind-clack
      paper-lantern pale-mist rustling-cane slender-grove swaying-stem
      night-cicada dew-node emerald-aisle quiet-flute green-shade
      segmented-reed soft-clatter misted-stalks bamboo-hush
      lantern-light hollow-cane drifting-jade serene-grove
    `),
    eerie: words(`
      endless-stalks knocking-in-dark hollow-knock narrowing-aisle
      swaying-all-at-once whispered-clack lost-in-green
      pale-lantern-ahead shadows-between-canes listening-hollow
      unseen-footstep tall-enclosure wind-through-reed
    `),
  },
  saltflats: {
    calm: words(`
      salt-crust hexagon mirror-flat rainwater-film starlight-underfoot
      horizon-dissolved white-polygon sky-below crystalline-plain
      zero-slope infinite-mirror still-sheet silver-salt quiet-reflection
      walking-on-stars lunar-mirror pale-expanse cloudless-floor
      salt-geometry luminous-flat serene-basin
    `),
    eerie: words(`
      no-horizon upside-down-sky vertigo-in-flatness double-moon
      nowhere-edge erased-gravity endless-white footprints-filling
      between-two-skies dissolved-ground silent-salt
      mirror-without-frame weightless-walk
    `),
  },
  willow: {
    calm: words(`
      weeping-willow drooping-bough silk-curtain backwater-mirror
      lotus-petal firefly-marsh drooping-leaf soft-drape quiet-creek
      silver-frond gentle-ripple marsh-hush hanging-canopy
      water-blossom nocturnal-pool swaying-curtain damp-clover
      tender-bough twilight-willow peaceful-slough
    `),
    eerie: words(`
      brushing-your-face tangled-curtain parted-boughs dark-water-below
      whispering-strands hidden-bank veiled-reflection sinking-edge
      lantern-in-willows slow-current shadowed-marsh
      unseen-movement behind-the-curtain
    `),
  },
  redwood: {
    calm: words(`
      redwood sequoia cathedral-trunk fluted-bark ancient-giant
      fog-shaft sword-fern needle-duff towering-crown timber-pillar
      deep-rainforest moss-column timeless-bark hushed-nave
      silver-beam coastal-mist colossal-root redwood-scent
      quiet-monolith century-ring soft-humus
    `),
    eerie: words(`
      dwarfed-below thousand-years-watching unseen-canopy
      swallowed-sky hollow-buttress ancient-silence deep-vault
      lost-scale towering-shadow unheard-wind-above
      older-than-paths breathing-giants
    `),
  },
  glacier: {
    calm: words(`
      glacial-ice sapphire-vault blue-light hexagonal-prism frost-arch
      subsurface-glow translucent-wall frozen-chamber crystal-blue
      cold-clarity ancient-ice quiet-grotto cerulean-ceiling
      ice-lens pure-frost luminous-blue frozen-time
      crystalline-hall pale-glacier
    `),
    eerie: words(`
      ice-groan shifting-weight trapped-bubbles subzero-vault
      cracking-deep blue-darkness frozen-breath enclosed-glacier
      creaking-ceiling ancient-pressure breathless-cold
      glass-labyrinth slow-collapse
    `),
  },
  springs: {
    calm: words(`
      hot-spring travertine mineral-pool turquoise-terrace warm-steam
      buoyant-vapor bubbling-basin sulfur-mist glowing-water
      limestone-rim thermal-hush milky-cyan rising-plume
      warmth-in-night stepped-pool geothermal-calm soothing-vapor
      mineral-glow quiet-hearth
    `),
    eerie: words(`
      scalding-depth rising-shroud obscured-steps hissing-vent
      opaque-turquoise breathing-earth strange-warmth
      dissolved-outline steam-curtain subterranean-heat
      bubbling-beneath pale-vapor
    `),
  },
  seastacks: {
    calm: words(`
      sea-stack basalt-pillar coastal-arch crashing-surf sea-spray
      moonlit-swell tidal-rock granite-spire salt-mist
      ocean-pillar breaker-foam rocky-cove wild-shore
      ebb-current carved-arch kelp-wash silver-spray
      coastal-wind night-tide
    `),
    eerie: words(`
      jagged-silhouette pounding-black-water swallowed-arch
      treacherous-swell cold-spray towering-stack lonely-rock
      undertow-roar vanished-shoreline dark-cleft
      storm-carved abyss-edge
    `),
  },
  ruins: {
    calm: words(`
      colonnade broken-arch mossy-pillar sunken-steps aqueduct
      ivy-drape weathered-stone forgotten-courtyard quiet-ruin
      lichen-carving standing-column shallow-water moonlit-stone
      reclaimed-wall soft-decay ancient-masonry tranquil-relic
      time-worn overgrown-arch
    `),
    eerie: words(`
      who-built-this submerged-hallway half-sunken-stair
      echo-of-voices empty-threshold nameless-city
      watching-from-archway forgotten-purpose crumbling-axis
      drowned-foundation silent-courtyard still-waiting
    `),
  },
  birch: {
    calm: words(`
      silver-birch papery-bark golden-leaf autumn-glade amber-canopy
      fluttering-gold pale-trunk crisp-air tumbling-leaves
      ochre-carpet luminous-grove slender-birch rustling-gold
      amber-breeze quiet-autumn white-barked falling-gold
      soft-crunch mellow-glade
    `),
    eerie: words(`
      eyes-on-the-bark peeling-white endless-fall pale-columns
      whispering-leaves thinning-canopy winter-approaching
      ghostly-trunks circling-leaves watching-knots
      hollow-rustle fading-gold
    `),
  },
  moor: {
    calm: words(`
      lavender-moor purple-heather wildflower-hill nocturnal-bloom
      violet-swell starry-heath drifting-moth sweet-nectar
      soft-upland indigo-blossom moorland-breeze quiet-ridge
      velvet-purple night-scent open-heath silver-petal
      gentle-slope fragrant-night
    `),
    eerie: words(`
      lost-on-the-moor misty-hollow distant-barrow endless-heather
      circling-moths pale-wisp wind-over-heath unmarked-track
      violet-darkness quiet-solitude far-away-light
      ancient-ridge hushed-moor
    `),
  },
  fungi: {
    calm: words(`
      mushroom-grotto glowing-cap spotted-gill mycelium-web
      bioluminescent-ring spore-cloud soft-phosphor damp-hollow
      velvet-stem cyan-glow magenta-cap forest-underworld
      floating-spores humid-sanctuary fungal-bloom luminous-moss
      gentle-pulse night-garden
    `),
    eerie: words(`
      breathing-spores oversized-cap alien-symmetry pulsing-gills
      sweet-decay network-beneath silent-growth watching-spots
      intoxicating-air tangled-mycelium glowing-in-dark
      strange-garden quiet-bloom
    `),
  },
  cloudsea: {
    calm: words(`
      cloud-sea overlook above-the-clouds floating-ridge milky-way
      silver-blanket island-peaks starlit-summit rolling-vapor
      celestial-shore high-quiet cloud-wave boundless-sky
      moonlit-mist-ocean thin-clarity serene-altitude
      drifting-billows summit-peace
    `),
    eerie: words(`
      nothing-below-the-clouds edge-of-the-world floating-alone
      swallowed-valleys vertigo-above-vapor infinite-night
      unreachable-peaks silent-stratosphere suspended-ridge
      only-stars-left sea-without-water
    `),
  },
  ocean: {
    calm: words(`
      pelagic-deep open-ocean rolling-swell moonlit-trough whale-song
      albatross-wing leaping-dolphin silver-whitecap bioluminescent-wake
      endless-horizon salt-spray buoyant-drift starlit-sea deep-blue
      oceanic-breath rhythmic-swell pelagic-hush night-voyage
      crest-and-trough vast-water
    `),
    eerie: words(`
      fathoms-below rogue-swell abyssal-darkness leagues-from-shore
      breaching-giant black-trough storm-squall no-land-in-sight
      deep-leviathan howling-squall swallowed-horizon endless-fathoms
      unseen-below cold-spray
    `),
  },
  jungleriver: {
    calm: words(`
      jungle-river emerald-current meandering-bend liana-drape
      giant-lily rainforest-hush warm-humidity tree-frog-chorus
      firefly-ribbon canopy-tunnel monsoon-warmth river-eddy
      lush-bank tropical-night glowing-wing soft-current
      verdant-water drifting-petal
    `),
    eerie: words(`
      tangled-canopy dark-current unseen-ripple humid-enclosure
      deep-rainforest eyes-on-the-bank overgrown-bend
      endless-meander chorus-in-darkness warm-mist
      submerged-branch jungle-whisper
    `),
  },
  lagoon: {
    calm: words(`
      coral-lagoon turquoise-shallows dancing-caustics moon-jellyfish
      manta-glide staghorn-coral crystal-water warm-atoll
      bioluminescent-reef calm-lagoon light-refraction gentle-pulse
      sand-ripple tranquil-shallows glowing-bell luminous-turquoise
      sheltered-bay serene-reef
    `),
    eerie: words(`
      drop-off-edge translucent-drifter silent-wings-below
      pulsing-in-darkness glowing-tentacle deep-reef-wall
      luminous-depth weightless-drift reef-shadow
      otherworldly-glow
    `),
  },
  waterfall: {
    calm: words(`
      waterfall-gorge plunging-cascade plunge-pool silver-curtain
      cool-spray mist-dome roaring-hush stratified-cliff
      falling-water rainbow-mist concentric-ripples mossy-ledge
      constant-rush soothing-roar vapor-veil clean-air
      luminous-foam cascading-night
    `),
    eerie: words(`
      deafening-hush swallowed-voices mist-blindness endless-fall
      cold-spray-wall deep-plunge veiled-cliffside
      trembling-stone white-curtain hidden-behind-falls
    `),
  },
  quarry: {
    calm: words(`
      cut-slate granite-bench flooded-pit mineral-teal
      talus-scree cliff-birch hanging-ivy iron-winch
      drill-scarred-wall still-quarry-pool echo-off-stone
      wet-slate-sheen reclaimed-stone mossy-ledge
      moonlit-excavation quiet-basin
    `),
    eerie: words(`
      abandoned-derrick drowned-machinery sheer-cut-drop
      deep-mineral-water echoing-drip fractured-joint
      unseen-depth cold-slate-wall hollow-workings
      stone-memory silent-pit
    `),
  },
};

export const SITUATIONAL_WEATHER_CORPUS: Record<string, string[]> = {
  calm: words(`
    stillness clear-night breath hush unhurried calm-air poised
    night-clarity quietude suspended serene undisturbed
  `),
  'rain-squall': words(`
    raindrop squall drenched silver-streaks runoff patter downpour
    wet-stone slick-bark cloudburst rain-curtain dripping-boughs
    puddle-ripple washed-clean rain-scent petrichor pelting
    monsoon-whisper soaking-earth storm-slant
  `),
  'snow-flurry': words(`
    snowflake flurry crystalline white-drift soft-fall hushed-earth
    powder-snow frost-flake winter-hush silent-blanket ice-crystal
    feather-snow cold-lace pale-flakes drifting-white snow-quiet
    rime-frost chilled-air
  `),
  blizzard: words(`
    whiteout blizzard gale howling-snow blinding-drift subzero-gust
    snow-wall buried-trail freezing-wind horizontal-snow ice-sting
    lost-horizon storm-roar numb-cold bitter-gale wind-scoured
    swallowed-visibility furious-whiteout freezing-mist
  `),
  'fog-bank': words(`
    fog-bank shroud opaque-veil creeping-fog blind-path cotton-mist
    vanishing-trees damp-blanket muffled-sound gray-wall
    indistinct-shapes swallowed-distance fog-bound thick-vapor
    ghostly-outline softened-world low-cloud
  `),
  'mist-surge': words(`
    mist-surge vapor-drift silver-haze ground-mist floating-veil
    cool-dampness curling-fog wispy-shroud dew-cloud pearly-mist
    drifting-vapor breath-of-earth translucent-haze valley-mist
  `),
  'heat-lightning': words(`
    heat-lightning ozone static-air distant-flash silent-bolt
    electric-horizon charged-sky thunder-delay copper-flash
    ion-glow storm-pulse fractured-sky dry-thunder
  `),
  'pollen-updraft': words(`
    pollen-drift golden-dust thermal-rise spore-cloud luminous-mote
    floating-seed warm-updraft drifting-amber suspended-gold
    bioluminescent-dust night-bloom airborne-spore
  `),
  'falling-leaves': words(`
    autumn-drift tumbling-leaf dry-rustle spiraling-foliage
    detached-leaf amber-fall wind-eddying crisp-descent
    shedding-canopy fluttering-ochre seasonal-turn
  `),
  'volcanic-embers': words(`
    rising-ember cinder-rain glowing-ash thermal-spark orange-drift
    scorched-air fire-mote floating-coal incandescent-dust
    volcanic-updraft burning-fleck warm-cinder
  `),
  'ocean-storm': words(`
    rogue-swell ocean-storm whitecap-gale salt-spray towering-crest
    deep-trough howling-squall sea-lightning storm-surge pelagic-roar
    wind-torn-foam black-swell ocean-thunder
  `),
  'monsoon-shower': words(`
    monsoon-rain warm-downpour jungle-deluge canopy-drum steaming-leaf
    tropical-squall river-swell drenched-liana rain-curtain
  `),
};

export const MOOD_CORPUS: Record<WeatherMood, string[]> = {
  'moonlit-mist': words(`
    pale moonlit silver-veil lunar-glow soft-haze pewter-light
    night-dew milk-light moonbeam quiet-silver
  `),
  'spore-bloom': words(`
    bioluminescence spore-glow amber-haze waking-moss phosphor
    mycelium-light nocturnal-bloom soft-radiance glowing-air
  `),
  'silver-rain': words(`
    silver-rain wet-sheen rain-washed glistening-stone slick-trail
    storm-mist dripping-canopy cool-wash
  `),
  'amber-dusk': words(`
    amber-dusk copper-sky fading-warmth twilight-gold ochre-light
    burnished-horizon late-glow russet-air
  `),
  'violet-eclipse': words(`
    violet-eclipse umbra veiled-moon plum-shadow occluded-light
    dusky-violet penumbra hushed-eclipse dark-corona
  `),
  'frost-veil': words(`
    frost-veil hoarfrost crystalline-air brittle-cold silver-rime
    ice-lace winter-breath frosted-leaf
  `),
};

export const SITUATIONAL_CONTEXT_CORPUS = {
  stillness: words(`
    listening rooted breathless unmoving paused-time heartbeat
    standing-still letting-it-settle quiet-observer suspended-step
    waiting-in-darkness hearing-the-small-things held-breath
    unrushed-moment stillness-returns
  `),
  highAltitude: words(`
    high-altitude thin-air cloudline ridge-crest above-the-trees
    summit-wind vast-drop sky-level alpine-horizon rarefied
    elevated-silence mountain-air
  `),
  subterranean: words(`
    no-sky-above vaulted-ceiling stone-over-head buried-deep
    earth-weight underground-hush drip-echo mineral-dark
    below-the-surface enclosed-space
  `),
  nearWater: words(`
    water-surface liquid-mirror reflected-moon ripple-ring
    shoreline-breath damp-air surface-tension dark-reflection
    gentle-lap water-edge
  `),
  clearNightSky: words(`
    starfield milky-way lunar-phase constellations zenith-stars
    shooting-star celestial-drift pale-crescent cosmic-quiet
    deep-firmament starlight-dust
  `),
  wildlifeNearby: words(`
    wingspan soft-rustle antlers-in-mist echolocation cricket-pulse
    frog-call firefly-sync unseen-creature gentle-flight
    nocturnal-wing quiet-forager
  `),
  act0: words(`
    slow quiet breathe soft moss drifting silver night first-step
    entering-the-path gentle-beginning dusk-settled calm-walk
    curious-quiet open-senses
  `),
  act1: words(`
    again before remember footprints closer turning almost echo
    second-pass familiar-bend déjà-vu shifted-slightly
    was-that-here-before loop-memory subtle-change
  `),
  act2: words(`
    roots circle belong stay home still mist one timeless-loop
    part-of-the-woods no-beginning-no-end eternal-walk
    folded-back quiet-permanence
  `),
};

/**
 * Classical Japanese Haikai (Basho / Buson / Shiki) & Contemporary Eco-Haiku
 * Toriawase (juxtaposition) pairs: [Macro Scene / Kigo, Micro Sensory Turn]
 * Rendered across open negative space (ma) with a ~1.25s breath cut (kire).
 */
export const HAIKU_TORIAWASE_PAIRS: Partial<
  Record<ForestZone | 'universal', [string, string][]>
> = {
  pines: [
    ['WET CEDAR BARK', 'ONE CRICKET STOPS'],
    ['DEEP PINE SHADOW', 'RESIN ON COLD AIR'],
    ['OLD NEEDLE FLOOR', 'A SINGLE OWL WING'],
  ],
  clearing: [
    ['RING OF GRANITE', 'FROST ON THE EIGHTH STONE'],
    ['OPEN STARLIT SKY', 'DEW COLD ON THE ANKLE'],
  ],
  downs: [
    ['WIDE CLOVER SLOPE', 'BREEZE BENDS ONE BLADE'],
    ['ROLLING NIGHT HILLS', 'DANDELION SEED DRIFTS'],
  ],
  peaks: [
    ['RIDGE ABOVE TREES', 'BREATH TURNS TO RIME'],
    ['GREEN AURORA VEIL', 'CRUNCH OF DRY SNOW'],
  ],
  cloudsea: [
    ['SEA OF SILVER CLOUD', 'ONLY SUMMITS LEFT'],
    ['ABOVE THE VAPOR', 'STARS WITHOUT SOUND'],
  ],
  caldera: [
    ['CRACKED BLACK BASALT', 'ASH WARM ON THE CHEEK'],
    ['SLOW MOLTEN SEAM', 'A SPARK RISES ALONE'],
  ],
  cavern: [
    ['VAULT WITHOUT SKY', 'ONE DROP COUNTS TIME'],
    ['BLIND LIMESTONE DARK', 'CYAN THREADS HANG STILL'],
  ],
  glacier: [
    ['SAPPHIRE ICE ARCH', 'A DEEP SLOW GROAN'],
    ['FROZEN BLUE VAULT', 'BREATH HANGS IN AIR'],
  ],
  springs: [
    ['TURQUOISE RIM POOL', 'STEAM HIDES THE MOON'],
    ['WARM MINERAL MIST', 'GEYSER TAKES A BREATH'],
  ],
  bayou: [
    ['DARK CYPRESS MIRROR', 'FROG-PLOP BREAKS THE MOON'],
    ['SPANISH MOSS DRAPED', 'SCALES SLIP BENEATH'],
  ],
  bamboo: [
    ['PALE BAMBOO NODES', 'A LANTERN SWINGS'],
    ['TALL JADE HOLLOW', 'HOLLOW WOOD KNOCKS ONCE'],
  ],
  redwood: [
    ['TALL REDWOOD DARK', 'A SINGLE WARM DROP'],
    ['FOG SHAFT IN TIMBER', 'FERNS DRINK THE MIST'],
  ],
  ocean: [
    ['SIX FATHOMS OF SWELL', 'WHALE-BREATH ON THE WIND'],
    ['NO LAND IN SIGHT', 'FOAM GLOWS BLUE ONCE'],
    ['DARK MID-SEA TROUGH', 'ALBATROSS SKIMS SALT'],
  ],
  jungleriver: [
    ['EMERALD RIVER BEND', 'WARM RAIN ON LILIES'],
    ['TANGLED LIANA ROOF', 'TREE-FROGS ANSWER BACK'],
  ],
  lagoon: [
    ['TURQUOISE REEF FLOOR', 'JELLY BELL CONTRACTS'],
    ['DANCING CAUSTIC NET', 'MANTA SHADOW GLIDES'],
  ],
  waterfall: [
    ['PLUNGING SILVER VEIL', 'MOSS DRINKS THE SPRAY'],
    ['ROAR OF WHITE FALLS', 'STILL POOL AT THE EDGE'],
  ],
  saltflats: [
    ['SALT-CRUST HUMMING', 'STARS UNDER BOTH FEET'],
    ['NO HORIZON LINE', 'MOON WALKS BESIDE YOU'],
  ],
  quarry: [
    ['CUT SLATE BENCHES', 'GREEN WATER FILLS THE PIT'],
    ['IRON WINCH IN IVY', 'HAWK CIRCLES THE RIM'],
    ['FERN IN BLASTED STONE', 'DRIP ECHOES TWICE'],
  ],
  birch: [
    ['PALE SILVER TRUNKS', 'ONE GOLD LEAF SPINS'],
    ['AUTUMN BIRCH AISLE', 'CRISP STEP IN AMBER'],
  ],
  universal: [
    ['NIGHT AIR COOLING', 'A MOTH FINDS LIGHT'],
    ['LONG SILENT TRAIL', 'MOON SHIFTS A HAND-WIDTH'],
    ['DISTANT HEAT FLASH', 'LEAVES STAY PERFECTLY STILL'],
    ['DARK SKY OPENING', 'ONE SHOOTING STAR'],
    ['MIST ON THE HOLLOW', 'FOOTSTEPS GROW QUIET'],
  ],
};
