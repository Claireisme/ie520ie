import fs from "node:fs";

const areasPath = new URL("../data/seed/areas.seed.json", import.meta.url);
const baselinePath = new URL(
  "../data/seed/baseline-v0-inputs.json",
  import.meta.url
);
const placesPath = new URL("../data/seed/places.seed.json", import.meta.url);
const gardaMapPath = new URL(
  "../data/seed/garda-division-area-map.v1.json",
  import.meta.url
);
const postcodeBoundaryPath = new URL(
  "../data/raw/boundaries/dublin-postcode-boundaries-autoaddress.geojson",
  import.meta.url
);

const baselineTemplate = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
const existingPlaces = JSON.parse(fs.readFileSync(placesPath, "utf8"));
const postcodeBoundaryIndex = loadPostcodeBoundaryIndex(postcodeBoundaryPath);
const deprecatedPlaceQueries = new Set([
  "cabonnell",
  "cabonnell dublin",
  "kiliney",
  "kiliney dublin"
]);

const districts = [
  district("1", "Dublin 1", 48, 42, 56, 0.36, "62", "D.M.R. North Central Garda Division", [
    [-6.274, 53.346],
    [-6.239, 53.346],
    [-6.236, 53.357],
    [-6.252, 53.362],
    [-6.279, 53.357],
    [-6.274, 53.346]
  ]),
  district("2", "Dublin 2", 74, 70, 80, 0.44, "61", "D.M.R. South Central Garda Division", [
    [-6.274, 53.336],
    [-6.244, 53.336],
    [-6.239, 53.346],
    [-6.274, 53.346],
    [-6.286, 53.341],
    [-6.274, 53.336]
  ]),
  district("3", "Dublin 3", 66, 62, 72, 0.3, "63", "D.M.R. Northern Garda Division", [
    [-6.239, 53.346],
    [-6.19, 53.338],
    [-6.17, 53.354],
    [-6.19, 53.365],
    [-6.205, 53.355],
    [-6.236, 53.357],
    [-6.239, 53.346]
  ]),
  district("4", "Dublin 4", 84, 82, 88, 0.43, "65", "D.M.R. Eastern Garda Division", [
    [-6.244, 53.318],
    [-6.198, 53.318],
    [-6.17, 53.324],
    [-6.17, 53.334],
    [-6.183, 53.334],
    [-6.207, 53.344],
    [-6.244, 53.336],
    [-6.244, 53.318]
  ]),
  district("5", "Dublin 5", 72, 68, 78, 0.29, "63", "D.M.R. Northern Garda Division", [
    [-6.19, 53.365],
    [-6.16, 53.355],
    [-6.16, 53.365],
    [-6.18, 53.392],
    [-6.17, 53.395],
    [-6.215, 53.384],
    [-6.19, 53.365]
  ]),
  district("6", "Dublin 6", 78, 74, 84, 0.31, "61", "D.M.R. South Central Garda Division", [
    [-6.274, 53.305],
    [-6.244, 53.305],
    [-6.244, 53.336],
    [-6.274, 53.336],
    [-6.274, 53.305]
  ]),
  district("6w", "Dublin 6W", 73, 69, 79, 0.29, "64", "D.M.R. Southern Garda Division", [
    [-6.34, 53.294],
    [-6.286, 53.294],
    [-6.286, 53.325],
    [-6.309, 53.325],
    [-6.35, 53.316],
    [-6.34, 53.294]
  ]),
  district("7", "Dublin 7", 62, 58, 68, 0.37, "62", "D.M.R. North Central Garda Division", [
    [-6.316, 53.349],
    [-6.279, 53.349],
    [-6.279, 53.365],
    [-6.301, 53.377],
    [-6.327, 53.368],
    [-6.316, 53.349]
  ]),
  district("8", "Dublin 8", 38, 35, 50, 0.35, "61", "D.M.R. South Central Garda Division", [
    [-6.327, 53.348],
    [-6.286, 53.341],
    [-6.274, 53.325],
    [-6.309, 53.325],
    [-6.318, 53.34],
    [-6.327, 53.348]
  ]),
  district("9", "Dublin 9", 61, 56, 68, 0.28, "62", "D.M.R. North Central Garda Division", [
    [-6.279, 53.357],
    [-6.215, 53.384],
    [-6.235, 53.405],
    [-6.305, 53.405],
    [-6.327, 53.368],
    [-6.301, 53.377],
    [-6.279, 53.357]
  ]),
  district("10", "Dublin 10", 47, 43, 54, 0.27, "64", "D.M.R. Southern Garda Division", [
    [-6.395, 53.325],
    [-6.309, 53.325],
    [-6.318, 53.34],
    [-6.37, 53.35],
    [-6.41, 53.345],
    [-6.395, 53.325]
  ]),
  district("11", "Dublin 11", 53, 49, 59, 0.27, "66", "D.M.R. Western Garda Division", [
    [-6.352, 53.365],
    [-6.305, 53.405],
    [-6.3, 53.435],
    [-6.365, 53.438],
    [-6.391, 53.424],
    [-6.342, 53.405],
    [-6.352, 53.365]
  ]),
  district("12", "Dublin 12", 55, 51, 61, 0.28, "64", "D.M.R. Southern Garda Division", [
    [-6.37, 53.294],
    [-6.34, 53.294],
    [-6.35, 53.316],
    [-6.309, 53.325],
    [-6.395, 53.325],
    [-6.37, 53.294]
  ]),
  district("13", "Dublin 13", 79, 75, 85, 0.3, "63", "D.M.R. Northern Garda Division", [
    [-6.16, 53.365],
    [-6.14, 53.365],
    [-6.14, 53.392],
    [-6.18, 53.392],
    [-6.16, 53.365]
  ]),
  district("14", "Dublin 14", 82, 78, 88, 0.3, "65", "D.M.R. Eastern Garda Division", [
    [-6.286, 53.255],
    [-6.215, 53.255],
    [-6.198, 53.318],
    [-6.244, 53.305],
    [-6.274, 53.305],
    [-6.286, 53.294],
    [-6.286, 53.255]
  ]),
  district("15", "Dublin 15", 69, 66, 74, 0.34, "66", "D.M.R. Western Garda Division", [
    [-6.43, 53.365],
    [-6.352, 53.365],
    [-6.342, 53.405],
    [-6.391, 53.424],
    [-6.452, 53.405],
    [-6.43, 53.365]
  ]),
  district("16", "Dublin 16", 80, 76, 86, 0.29, "65", "D.M.R. Eastern Garda Division", [
    [-6.34, 53.235],
    [-6.286, 53.255],
    [-6.286, 53.294],
    [-6.34, 53.294],
    [-6.36, 53.255],
    [-6.34, 53.235]
  ]),
  district("17", "Dublin 17", 57, 53, 63, 0.27, "63", "D.M.R. Northern Garda Division", [
    [-6.17, 53.395],
    [-6.105, 53.395],
    [-6.105, 53.423],
    [-6.16, 53.435],
    [-6.22, 53.405],
    [-6.17, 53.395]
  ]),
  district("18", "Dublin 18", 83, 80, 88, 0.3, "65", "D.M.R. Eastern Garda Division", [
    [-6.245, 53.215],
    [-6.16, 53.225],
    [-6.16, 53.285],
    [-6.198, 53.318],
    [-6.215, 53.255],
    [-6.245, 53.215]
  ]),
  district("20", "Dublin 20", 58, 54, 64, 0.27, "66", "D.M.R. Western Garda Division", [
    [-6.43, 53.34],
    [-6.37, 53.35],
    [-6.318, 53.34],
    [-6.316, 53.349],
    [-6.352, 53.365],
    [-6.43, 53.365],
    [-6.43, 53.34]
  ]),
  district("22", "Dublin 22", 50, 46, 56, 0.27, "64", "D.M.R. Southern Garda Division", [
    [-6.49, 53.285],
    [-6.395, 53.285],
    [-6.395, 53.325],
    [-6.43, 53.34],
    [-6.52, 53.325],
    [-6.49, 53.285]
  ]),
  district("24", "Dublin 24", 52, 48, 58, 0.27, "64", "D.M.R. Southern Garda Division", [
    [-6.46, 53.22],
    [-6.34, 53.235],
    [-6.36, 53.255],
    [-6.34, 53.294],
    [-6.395, 53.285],
    [-6.49, 53.285],
    [-6.46, 53.22]
  ])
];

const eircodeRoutingKeys = [
  eircodeRoutingKey(
    "a94",
    "A94 Blackrock",
    82,
    78,
    86,
    0.28,
    "65",
    "D.M.R. Eastern Garda Division",
    [
      [-6.205, 53.285],
      [-6.158, 53.282],
      [-6.132, 53.302],
      [-6.148, 53.326],
      [-6.198, 53.318],
      [-6.215, 53.298],
      [-6.205, 53.285]
    ]
  ),
  eircodeRoutingKey(
    "a96",
    "A96 Dun Laoghaire",
    85,
    80,
    88,
    0.28,
    "65",
    "D.M.R. Eastern Garda Division",
    [
      [-6.18, 53.215],
      [-6.08, 53.228],
      [-6.075, 53.286],
      [-6.12, 53.308],
      [-6.158, 53.282],
      [-6.18, 53.215]
    ]
  ),
  eircodeRoutingKey(
    "k78",
    "K78 Lucan",
    63,
    58,
    70,
    0.27,
    "66",
    "D.M.R. Western Garda Division",
    [
      [-6.52, 53.325],
      [-6.43, 53.34],
      [-6.43, 53.365],
      [-6.485, 53.382],
      [-6.57, 53.37],
      [-6.58, 53.338],
      [-6.52, 53.325]
    ]
  )
];

const generatedAreas = [...districts, ...eircodeRoutingKeys];
const resolvedAreas = generatedAreas.map((area) =>
  resolveAreaGeometry(area, postcodeBoundaryIndex)
);

const dublinLocalities = [
  ["abbey street", "Abbey Street, Dublin", 53.3489, -6.2607],
  ["adamstown", "Adamstown, County Dublin", 53.3389, -6.4689],
  ["artane", "Artane, Dublin", 53.3848, -6.2138],
  ["ashtown", "Ashtown, Dublin", 53.3757, -6.3316],
  ["balbriggan", "Balbriggan, County Dublin", 53.6085, -6.1821],
  ["baldoyle", "Baldoyle, Dublin", 53.3988, -6.1253],
  ["balgriffin", "Balgriffin, Dublin", 53.414, -6.182],
  ["ballinteer", "Ballinteer, Dublin", 53.2742, -6.2534],
  ["ballsbridge", "Ballsbridge, Dublin", 53.3287, -6.2303],
  ["ballyboden", "Ballyboden, Dublin", 53.2801, -6.304],
  ["ballybough", "Ballybough, Dublin", 53.3573, -6.2451],
  ["ballybrack", "Ballybrack, County Dublin", 53.2538, -6.1362],
  ["ballycullen", "Ballycullen, Dublin", 53.2735, -6.3374],
  ["ballyfermot", "Ballyfermot, Dublin", 53.3428, -6.3548],
  ["ballymun", "Ballymun, Dublin", 53.3981, -6.2643],
  ["ballymount", "Ballymount, Dublin", 53.3235, -6.3593],
  ["beaumont", "Beaumont, Dublin", 53.3914, -6.2248],
  ["blackrock", "Blackrock, Dublin", 53.3015, -6.1741],
  ["blanchardstown", "Blanchardstown, Dublin", 53.3871, -6.3755],
  ["bluebell", "Bluebell, Dublin", 53.3333, -6.3336],
  ["booterstown", "Booterstown, County Dublin", 53.3068, -6.199],
  ["cabinteely", "Cabinteely, County Dublin", 53.2602, -6.1507],
  ["clonliffe", "Clonliffe, Dublin", 53.3639, -6.2515],
  ["cabinteely village", "Cabinteely Village, County Dublin", 53.2605, -6.1497],
  ["cabra", "Cabra, Dublin", 53.3652, -6.293],
  ["castleknock", "Castleknock, Dublin", 53.3748, -6.3634],
  ["chapelizod", "Chapelizod, Dublin", 53.3472, -6.3444],
  ["cherrywood", "Cherrywood, County Dublin", 53.2458, -6.1452],
  ["christchurch", "Christ Church, Dublin", 53.3435, -6.2711],
  ["churchtown", "Churchtown, Dublin", 53.2948, -6.2576],
  ["city centre", "Dublin City Centre", 53.3498, -6.2603],
  ["clondalkin", "Clondalkin, Dublin", 53.3244, -6.3972],
  ["clongriffin", "Clongriffin, Dublin", 53.4038, -6.1484],
  ["clonsilla", "Clonsilla, Dublin", 53.3862, -6.4242],
  ["clonskeagh", "Clonskeagh, Dublin", 53.3071, -6.2316],
  ["clontarf", "Clontarf, Dublin", 53.3629, -6.1954],
  ["coolmine", "Coolmine, Dublin", 53.3879, -6.3905],
  ["coolock", "Coolock, Dublin", 53.3891, -6.1992],
  ["crumlin", "Crumlin, Dublin", 53.3265, -6.3052],
  ["dalkey", "Dalkey, County Dublin", 53.2783, -6.1033],
  ["dame street", "Dame Street, Dublin", 53.3444, -6.2645],
  ["darndale", "Darndale, Dublin", 53.3999, -6.1759],
  ["dartry", "Dartry, Dublin", 53.3116, -6.2603],
  ["dollymount", "Dollymount, Dublin", 53.3689, -6.1653],
  ["donabate", "Donabate, County Dublin", 53.4874, -6.151],
  ["donaghmede", "Donaghmede, Dublin", 53.3989, -6.1616],
  ["donnybrook", "Donnybrook, Dublin", 53.3217, -6.2376],
  ["donnycarney", "Donnycarney, Dublin", 53.373, -6.2105],
  ["drimnagh", "Drimnagh, Dublin", 53.3296, -6.3197],
  ["drumcondra", "Drumcondra, Dublin", 53.3702, -6.2555],
  ["dublin airport", "Dublin Airport", 53.4264, -6.2499],
  ["dun laoghaire", "Dun Laoghaire, Dublin", 53.2942, -6.1349],
  ["dundrum", "Dundrum, Dublin", 53.2907, -6.2573],
  ["east wall", "East Wall, Dublin", 53.3545, -6.2307],
  ["fairview", "Fairview, Dublin", 53.3634, -6.239],
  ["finglas", "Finglas, Dublin", 53.3892, -6.2978],
  ["firhouse", "Firhouse, Dublin", 53.2813, -6.338],
  ["foxrock", "Foxrock, Dublin", 53.2639, -6.1762],
  ["garristown", "Garristown, County Dublin", 53.5653, -6.3842],
  ["glasnevin", "Glasnevin, Dublin", 53.3756, -6.2683],
  ["glencullen", "Glencullen, County Dublin", 53.2211, -6.2316],
  ["glenageary", "Glenageary, County Dublin", 53.2811, -6.1264],
  ["goatstown", "Goatstown, Dublin", 53.2924, -6.2314],
  ["grand canal dock", "Grand Canal Dock, Dublin", 53.3413, -6.2385],
  ["grangegorman", "Grangegorman, Dublin", 53.3563, -6.2798],
  ["greenhills", "Greenhills, Dublin", 53.3077, -6.3371],
  ["harold's cross", "Harold's Cross, Dublin", 53.3263, -6.2812],
  ["harolds cross", "Harold's Cross, Dublin", 53.3263, -6.2812],
  ["howth", "Howth, County Dublin", 53.3855, -6.0659],
  ["ifsc", "IFSC, Dublin", 53.3496, -6.2432],
  ["inchicore", "Inchicore, Dublin", 53.337, -6.3242],
  ["irishtown", "Irishtown, Dublin", 53.3354, -6.2188],
  ["islandbridge", "Islandbridge, Dublin", 53.3473, -6.3094],
  ["kilbarrack", "Kilbarrack, Dublin", 53.391, -6.152],
  ["killiney", "Killiney, County Dublin", 53.2553, -6.1132],
  ["killester", "Killester, Dublin", 53.3735, -6.2044],
  ["kilmainham", "Kilmainham, Dublin", 53.3419, -6.307],
  ["kilmacud", "Kilmacud, County Dublin", 53.2852, -6.2166],
  ["kilnamanagh", "Kilnamanagh, Dublin", 53.3125, -6.369],
  ["kimmage", "Kimmage, Dublin", 53.3218, -6.2971],
  ["kinsealy", "Kinsealy, County Dublin", 53.4243, -6.1695],
  ["knocklyon", "Knocklyon, Dublin", 53.2806, -6.3233],
  ["leopardstown", "Leopardstown, County Dublin", 53.2668, -6.2056],
  ["loughlinstown", "Loughlinstown, County Dublin", 53.2432, -6.1334],
  ["lucan", "Lucan, County Dublin", 53.3543, -6.4486],
  ["malahide", "Malahide, County Dublin", 53.4508, -6.1544],
  ["marino", "Marino, Dublin", 53.3705, -6.2256],
  ["milltown", "Milltown, Dublin", 53.3134, -6.2457],
  ["monkstown", "Monkstown, County Dublin", 53.2931, -6.1534],
  ["mount merrion", "Mount Merrion, County Dublin", 53.2889, -6.2167],
  ["mulhuddart", "Mulhuddart, Dublin", 53.4022, -6.3988],
  ["north strand", "North Strand, Dublin", 53.3582, -6.2392],
  ["oldbawn", "Oldbawn, Dublin", 53.2838, -6.3695],
  ["ongar", "Ongar, Dublin", 53.3971, -6.4415],
  ["palmerstown", "Palmerstown, Dublin", 53.3506, -6.3777],
  ["phibsborough", "Phibsborough, Dublin", 53.3609, -6.2737],
  ["portmarnock", "Portmarnock, County Dublin", 53.4237, -6.1373],
  ["portobello", "Portobello, Dublin", 53.3319, -6.2675],
  ["raheny", "Raheny, Dublin", 53.3793, -6.1778],
  ["ranelagh", "Ranelagh, Dublin", 53.3256, -6.2552],
  ["rathcoole", "Rathcoole, County Dublin", 53.2838, -6.4729],
  ["rathfarnham", "Rathfarnham, Dublin", 53.3006, -6.283],
  ["rathgar", "Rathgar, Dublin", 53.3145, -6.2754],
  ["rathmines", "Rathmines, Dublin", 53.3206, -6.2633],
  ["ringsend", "Ringsend, Dublin", 53.3419, -6.2263],
  ["rush", "Rush, County Dublin", 53.5224, -6.0933],
  ["saggart", "Saggart, County Dublin", 53.2804, -6.444],
  ["sallynoggin", "Sallynoggin, County Dublin", 53.2792, -6.1405],
  ["sandymount", "Sandymount, Dublin", 53.3286, -6.2111],
  ["sandycove", "Sandycove, County Dublin", 53.2873, -6.1171],
  ["sandyford", "Sandyford, Dublin", 53.2773, -6.2146],
  ["santry", "Santry, Dublin", 53.3953, -6.2473],
  ["shankill", "Shankill, County Dublin", 53.2354, -6.1247],
  ["skerries", "Skerries, County Dublin", 53.5828, -6.1083],
  ["smithfield", "Smithfield, Dublin", 53.3489, -6.2782],
  ["stoneybatter", "Stoneybatter, Dublin", 53.3545, -6.2847],
  ["sutton", "Sutton, Dublin", 53.3897, -6.1105],
  ["swords", "Swords, County Dublin", 53.4597, -6.2181],
  ["tallaght", "Tallaght, Dublin", 53.2848, -6.39],
  ["temple bar", "Temple Bar, Dublin", 53.3456, -6.2642],
  ["terenure", "Terenure, Dublin", 53.3097, -6.2867],
  ["the liberties", "The Liberties, Dublin", 53.3422, -6.2751],
  ["trinity college dublin", "Trinity College Dublin", 53.3438, -6.2546],
  ["tyrrelstown", "Tyrrelstown, Dublin", 53.419, -6.3936],
  ["walkinstown", "Walkinstown, Dublin", 53.3182, -6.3314],
  ["whitehall", "Whitehall, Dublin", 53.3847, -6.2448],
  ["windy arbour", "Windy Arbour, Dublin", 53.3014, -6.2468]
];

const places = [
  ...resolvedAreas.map((area) => ({
    query: area.id.replace("-", " "),
    label: area.name,
    lat: area.center.lat,
    lon: area.center.lon,
    source: "local_seed"
  })),
  ...localPlace("a94", "A94 Blackrock", 53.3015, -6.1741),
  ...localPlace("a96", "A96 Dun Laoghaire", 53.2942, -6.1349),
  ...localPlace("k78", "K78 Lucan", 53.3543, -6.4486),
  ...dublinLocalities.flatMap(([query, label, lat, lon]) =>
    localPlace(query, label, lat, lon)
  )
];

const retainedExistingPlaces = existingPlaces.filter(
  (place) => !deprecatedPlaceQueries.has(place.query.trim().toLowerCase())
);
const mergedPlaces = uniqueByQuery([...places, ...retainedExistingPlaces]);

const areas = {
  type: "FeatureCollection",
  metadata: {
    version: "dublin_eircode_coverage_v4_autoaddress",
    production_ready: false,
    generated_at: new Date().toISOString(),
    caveat:
      "Dublin postal-district and selected Eircode routing-key geometry is generated from the Autoaddress.ie Dublin Postcode Boundaries dataset where available; fallback polygons remain approximate and all geometry needs licence and boundary review before production."
  },
  features: resolvedAreas.map((area) => ({
    type: "Feature",
    properties: {
      id: area.id,
      name: area.name,
      type: area.type,
      score: area.prototypeScore,
      confidence: area.confidence,
      updated_at: "2026-07-25",
      sources: area.boundarySource.sources,
      source_notes: area.boundarySource.notes
    },
    geometry: area.geometry
  }))
};

const baseline = {
  ...baselineTemplate,
  generated_from: "dublin_eircode_coverage_v4_autoaddress",
  areas: resolvedAreas.map((area) => ({
    area_id: area.id,
    official_crime_signal: area.officialCrimeSignal,
    public_realm_context_signal: area.publicRealmContextSignal,
    confidence: area.baselineConfidence
  }))
};

const gardaMap = {
  version: "garda_division_area_map_v1",
  status: "manual_estimate_pending_boundary_review",
  updated_at: "2026-07-26",
  source_table_id: "CJQ06",
  source_geography: "Garda Division",
  display_geography: "Dublin postal district / Eircode routing key",
  notes: [
    "This mapping is an initial manual estimate for pipeline development.",
    "It must be replaced or validated with boundary overlap before production scoring.",
    "Confidence is intentionally low because Garda Division boundaries do not equal postal district boundaries.",
    "Coverage uses the Autoaddress.ie Dublin Postcode Boundaries dataset where available, with prototype fallback polygons only for missing routing keys."
  ],
  areas: resolvedAreas.map((area) => ({
    area_id: area.id,
    area_name: area.name,
    garda_division_code: area.gardaDivisionCode,
    garda_division_name: area.gardaDivisionName,
    match_quality: "manual_estimate_pending_boundary",
    confidence: 0.35
  }))
};

writeJson(areasPath, areas);
writeJson(baselinePath, baseline);
writeJson(placesPath, mergedPlaces);
writeJson(gardaMapPath, gardaMap);

console.log(
  `Expanded Dublin coverage to ${districts.length} postal districts, ${eircodeRoutingKeys.length} Eircode routing keys, and ${mergedPlaces.length} local search places using ${resolvedAreas.filter((area) => area.boundarySource.kind === "autoaddress").length} imported postcode boundaries.`
);

function district(
  suffix,
  name,
  prototypeScore,
  officialCrimeSignal,
  publicRealmContextSignal,
  baselineConfidence,
  gardaDivisionCode,
  gardaDivisionName,
  coordinates
) {
  return {
    id: `dublin-${suffix}`,
    name,
    type: "postal_district",
    prototypeScore,
    officialCrimeSignal,
    publicRealmContextSignal,
    baselineConfidence,
    confidence: Number((baselineConfidence + 0.06).toFixed(2)),
    gardaDivisionCode,
    gardaDivisionName,
    coordinates,
    geometry: polygonGeometry(coordinates),
    center: polygonCenter(coordinates),
    routingKey: postcodeRoutingKey(name),
    boundarySource: prototypeBoundarySource()
  };
}

function eircodeRoutingKey(
  suffix,
  name,
  prototypeScore,
  officialCrimeSignal,
  publicRealmContextSignal,
  baselineConfidence,
  gardaDivisionCode,
  gardaDivisionName,
  coordinates
) {
  return {
    id: `eircode-${suffix}`,
    name,
    type: "eircode_routing_key",
    prototypeScore,
    officialCrimeSignal,
    publicRealmContextSignal,
    baselineConfidence,
    confidence: Number((baselineConfidence + 0.06).toFixed(2)),
    gardaDivisionCode,
    gardaDivisionName,
    coordinates,
    geometry: polygonGeometry(coordinates),
    center: polygonCenter(coordinates),
    routingKey: suffix.toUpperCase(),
    boundarySource: prototypeBoundarySource()
  };
}

function loadPostcodeBoundaryIndex(fileUrl) {
  if (!fs.existsSync(fileUrl)) {
    return new Map();
  }

  const collection = JSON.parse(fs.readFileSync(fileUrl, "utf8"));
  const index = new Map();

  for (const feature of collection.features ?? []) {
    const key = String(feature.properties?.RoutingKey ?? "").trim().toUpperCase();

    if (!key || !isSupportedGeometry(feature.geometry)) {
      continue;
    }

    index.set(key, {
      geometry: transformItmGeometryToWgs84(feature.geometry),
      descriptor: feature.properties?.Descriptor ?? key,
      localAuthority: feature.properties?.local_authority ?? null,
      countyName: feature.properties?.CountyName ?? null
    });
  }

  return index;
}

function resolveAreaGeometry(area, boundaryIndex) {
  const imported = boundaryIndex.get(area.routingKey);

  if (!imported) {
    return area;
  }

  return {
    ...area,
    geometry: imported.geometry,
    center: geometryCenter(imported.geometry),
    boundarySource: {
      kind: "autoaddress",
      sources: ["autoaddress_dublin_postcode_boundaries"],
      notes: [
        "Boundary generated from Autoaddress.ie Dublin Postcode Boundaries v1.0.0, published on Zenodo under CC BY 4.0.",
        `Routing key ${area.routingKey}; descriptor ${imported.descriptor}; local authority ${imported.localAuthority ?? "unknown"}.`,
        "Dataset is derived from data.gov.ie Small Area boundaries and Eircode Routing Key data; it is not an official An Post production boundary."
      ]
    }
  };
}

function postcodeRoutingKey(name) {
  const suffix = name.replace("Dublin", "").trim().toUpperCase();
  return suffix === "6W" ? "D6W" : `D${suffix.padStart(2, "0")}`;
}

function polygonGeometry(coordinates) {
  return {
    type: "Polygon",
    coordinates: [coordinates]
  };
}

function prototypeBoundarySource() {
  return {
    kind: "prototype",
    sources: ["prototype_seed"],
    notes: [
      "Prototype Dublin postal-district coverage expansion.",
      "Boundary is approximate and must be replaced with reviewed official or licensed geometry before production."
    ]
  };
}

function isSupportedGeometry(geometry) {
  return geometry?.type === "Polygon" || geometry?.type === "MultiPolygon";
}

function transformItmGeometryToWgs84(geometry) {
  if (geometry.type === "Polygon") {
    return {
      type: "Polygon",
      coordinates: geometry.coordinates.map(transformRingItmToWgs84)
    };
  }

  return {
    type: "MultiPolygon",
    coordinates: geometry.coordinates.map((polygon) =>
      polygon.map(transformRingItmToWgs84)
    )
  };
}

function transformRingItmToWgs84(ring) {
  return ring.map(([easting, northing]) => itmToWgs84(easting, northing));
}

function itmToWgs84(easting, northing) {
  const a = 6378137;
  const f = 1 / 298.257222101;
  const b = a * (1 - f);
  const e2 = 1 - (b * b) / (a * a);
  const n = (a - b) / (a + b);
  const lat0 = degreesToRadians(53.5);
  const lon0 = degreesToRadians(-8);
  const e0 = 600000;
  const n0 = 750000;
  const f0 = 0.99982;
  const northingDelta = northing - n0;
  let lat = lat0 + northingDelta / (a * f0);
  let meridional = meridionalArc(lat, lat0, b, f0, n);

  while (Math.abs(northingDelta - meridional) >= 0.00001) {
    lat += (northingDelta - meridional) / (a * f0);
    meridional = meridionalArc(lat, lat0, b, f0, n);
  }

  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const tanLat = Math.tan(lat);
  const nu = (a * f0) / Math.sqrt(1 - e2 * sinLat ** 2);
  const rho =
    (a * f0 * (1 - e2)) / Math.pow(1 - e2 * sinLat ** 2, 1.5);
  const eta2 = nu / rho - 1;
  const dE = easting - e0;

  const latRad =
    lat -
    (tanLat / (2 * rho * nu)) * dE ** 2 +
    (tanLat / (24 * rho * nu ** 3)) *
      (5 + 3 * tanLat ** 2 + eta2 - 9 * tanLat ** 2 * eta2) *
      dE ** 4 -
    (tanLat / (720 * rho * nu ** 5)) *
      (61 + 90 * tanLat ** 2 + 45 * tanLat ** 4) *
      dE ** 6;
  const lonRad =
    lon0 +
    dE / (nu * cosLat) -
    ((nu / rho + 2 * tanLat ** 2) / (6 * nu ** 3 * cosLat)) * dE ** 3 +
    ((5 + 28 * tanLat ** 2 + 24 * tanLat ** 4) /
      (120 * nu ** 5 * cosLat)) *
      dE ** 5;

  return [
    Number(radiansToDegrees(lonRad).toFixed(8)),
    Number(radiansToDegrees(latRad).toFixed(8))
  ];
}

function meridionalArc(lat, lat0, b, f0, n) {
  return (
    b *
    f0 *
    ((1 + n + (5 / 4) * n ** 2 + (5 / 4) * n ** 3) * (lat - lat0) -
      (3 * n + 3 * n ** 2 + (21 / 8) * n ** 3) *
        Math.sin(lat - lat0) *
        Math.cos(lat + lat0) +
      ((15 / 8) * n ** 2 + (15 / 8) * n ** 3) *
        Math.sin(2 * (lat - lat0)) *
        Math.cos(2 * (lat + lat0)) -
      (35 / 24) *
        n ** 3 *
        Math.sin(3 * (lat - lat0)) *
        Math.cos(3 * (lat + lat0)))
  );
}

function degreesToRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

function radiansToDegrees(radians) {
  return (radians * 180) / Math.PI;
}

function localPlace(query, label, lat, lon) {
  return [
    {
      query,
      label,
      lat,
      lon,
      source: "local_seed"
    },
    {
      query: `${query} dublin`,
      label,
      lat,
      lon,
      source: "local_seed"
    }
  ];
}

function polygonCenter(coordinates) {
  const uniqueCoordinates = coordinates.slice(0, -1);
  const total = uniqueCoordinates.reduce(
    (sum, coordinate) => ({
      lon: sum.lon + coordinate[0],
      lat: sum.lat + coordinate[1]
    }),
    { lon: 0, lat: 0 }
  );

  return {
    lat: Number((total.lat / uniqueCoordinates.length).toFixed(5)),
    lon: Number((total.lon / uniqueCoordinates.length).toFixed(5))
  };
}

function geometryCenter(geometry) {
  const coordinates =
    geometry.type === "Polygon"
      ? geometry.coordinates.flat()
      : geometry.coordinates.flat(2);
  const uniqueCoordinates = coordinates.filter((coordinate, index) => {
    if (index === coordinates.length - 1) {
      return coordinates[0][0] !== coordinate[0] || coordinates[0][1] !== coordinate[1];
    }

    return true;
  });
  const total = uniqueCoordinates.reduce(
    (sum, coordinate) => ({
      lon: sum.lon + coordinate[0],
      lat: sum.lat + coordinate[1]
    }),
    { lon: 0, lat: 0 }
  );

  return {
    lat: Number((total.lat / uniqueCoordinates.length).toFixed(5)),
    lon: Number((total.lon / uniqueCoordinates.length).toFixed(5))
  };
}

function uniqueByQuery(items) {
  const seen = new Set();
  const unique = [];

  for (const item of items) {
    const key = item.query.trim().toLowerCase();

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    unique.push(item);
  }

  return unique;
}

function writeJson(fileUrl, value) {
  fs.writeFileSync(fileUrl, `${JSON.stringify(value, null, 2)}\n`);
}
