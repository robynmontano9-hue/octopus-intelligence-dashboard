export interface UKRegionMeta {
  id: string;
  itl1Code: string;
  geoJsonName: string;
  displayName: string;
  groupName: string; // Maps East/West Midlands -> Midlands for prompt parity
  lat: number;
  lng: number;
  keywords: string[];
  localPublications: Array<{
    name: string;
    type: string;
    desk: string;
    url: string;
  }>;
  publicPolicies: string[];
  renewableFocus: string[];
  communityPartners: string[];
}

export const UK_REGIONS: UKRegionMeta[] = [
  {
    id: 'london',
    itl1Code: 'TLI',
    geoJsonName: 'London',
    displayName: 'London',
    groupName: 'London',
    lat: 51.5074,
    lng: -0.1278,
    keywords: [
      'london', 'greater london', 'westminster', 'city of london', 'sadiq khan', 'gla',
      'borough', 'thames', 'croydon', 'hackney', 'islington', 'camden', 'lambeth', 'southwark',
      'standard.co.uk', 'mylondon', 'evening standard',
    ],
    localPublications: [
      { name: 'The Standard (Evening Standard)', type: 'Metro Daily', desk: 'Business & Personal Finance Desk', url: 'https://www.standard.co.uk' },
      { name: 'City A.M.', type: 'London Business Daily', desk: 'Energy & Markets Desk', url: 'https://www.cityam.com' },
      { name: 'MyLondon', type: 'Regional Digital', desk: 'Cost of Living & Consumer Desk', url: 'https://www.mylondon.news' },
      { name: 'BBC Radio London', type: 'Regional Broadcast', desk: 'Consumer & Local Policy Desk', url: 'https://www.bbc.co.uk/radiolondon' },
    ],
    publicPolicies: [
      'Mayor of London Warmer Homes programme & GLA Net Zero 2030 target',
      'London Local Energy Accelerator (LEA) district heating & retrofit initiatives',
      'ULEZ & borough-level on-street EV charging expansion',
    ],
    renewableFocus: [
      'Urban heat networks & communal retrofit for flats/renters',
      'On-street EV charging & smart off-peak tariffs',
      'Solar Together London group-buying scheme',
    ],
    communityPartners: [
      'Citizens Advice London',
      'Repowering London',
      'London Councils Climate Programme',
      'Energy Saving Trust (London Advice)',
    ],
  },
  {
    id: 'north-west',
    itl1Code: 'TLD',
    geoJsonName: 'North West (England)',
    displayName: 'North West',
    groupName: 'North West',
    lat: 53.55,
    lng: -2.55,
    keywords: [
      'manchester', 'greater manchester', 'liverpool', 'merseyside', 'lancashire', 'cheshire',
      'cumbria', 'salford', 'bolton', 'wigan', 'preston', 'blackpool', 'chester', 'carlisle',
      'north west', 'andy burnham', 'manchestereveningnews', 'liverpoolecho',
    ],
    localPublications: [
      { name: 'Manchester Evening News', type: 'Regional Daily', desk: 'Consumer & Money Desk', url: 'https://www.manchestereveningnews.co.uk' },
      { name: 'Liverpool Echo', type: 'Regional Daily', desk: 'Business & Cost of Living Desk', url: 'https://www.liverpoolecho.co.uk' },
      { name: 'Place North West', type: 'Regional Trade', desk: 'Energy, Housing & Net Zero Desk', url: 'https://www.placenorthwest.co.uk' },
      { name: 'BBC North West Tonight', type: 'Regional Broadcast', desk: 'Regional News & Consumer Desk', url: 'https://www.bbc.co.uk/news/england/manchester' },
    ],
    publicPolicies: [
      'Greater Manchester Combined Authority (GMCA) 2038 Carbon Neutral Plan',
      'Liverpool City Region Net Zero 2035 & Mersey Tidal Power development',
      'GMCA Local Area Energy Plans (LAEPs) for home retrofits and heat pumps',
    ],
    renewableFocus: [
      'Irish Sea offshore wind & Mersey tidal power proposals',
      'Greater Manchester terrace-home retrofit & heat pump pilots',
      'Hydrogen & industrial decarbonisation across HyNet North West',
    ],
    communityPartners: [
      'Greater Manchester Combined Authority Green City Region Partnership',
      'Carbon Co-op (Manchester)',
      'Citizens Advice Manchester & Liverpool',
      'Electricity North West Community Energy Hub',
    ],
  },
  {
    id: 'north-east',
    itl1Code: 'TLC',
    geoJsonName: 'North East (England)',
    displayName: 'North East',
    groupName: 'North East',
    lat: 54.97,
    lng: -1.61,
    keywords: [
      'newcastle', 'tyne', 'sunderland', 'durham', 'teesside', 'middlesbrough', 'northumberland',
      'gateshead', 'blyth', 'north east', 'chroniclelive', 'thenorthernecho', 'gazettelive',
    ],
    localPublications: [
      { name: 'ChronicleLive (Newcastle Chronicle)', type: 'Regional Daily', desk: 'News & Cost of Living Desk', url: 'https://www.chroniclelive.co.uk' },
      { name: 'The Northern Echo', type: 'Regional Daily', desk: 'Business & Energy Desk', url: 'https://www.thenorthernecho.co.uk' },
      { name: 'TeessideLive', type: 'Regional Digital', desk: 'Industry & Consumer Desk', url: 'https://www.gazettelive.co.uk' },
    ],
    publicPolicies: [
      'North East Combined Authority Clean Energy & Green Jobs Strategy',
      'Tees Valley Net Zero industrial cluster & clean energy zone',
      'Local fuel poverty alleviation & Warm Homes Local Grant delivery',
    ],
    renewableFocus: [
      'Dogger Bank offshore wind & Port of Blyth clean-tech manufacturing',
      'Mine-water geothermal district heating in Gateshead & Seaham',
      'High-efficiency heat pump retrofits for older housing stock',
    ],
    communityPartners: [
      'National Energy Action (NEA, headquartered in Newcastle)',
      'Citizens Advice Gateshead & Newcastle',
      'North East & Yorkshire Net Zero Hub',
    ],
  },
  {
    id: 'yorkshire',
    itl1Code: 'TLE',
    geoJsonName: 'Yorkshire and The Humber',
    displayName: 'Yorkshire & Humber',
    groupName: 'Yorkshire',
    lat: 53.85,
    lng: -1.35,
    keywords: [
      'yorkshire', 'leeds', 'sheffield', 'bradford', 'hull', 'humber', 'york', 'doncaster',
      'huddersfield', 'wakefield', 'harrogate', 'yorkshirepost', 'yorkshirelive', 'hulldailymail',
    ],
    localPublications: [
      { name: 'The Yorkshire Post', type: 'Regional Quality Daily', desk: 'Business, Environment & Energy Desk', url: 'https://www.yorkshirepost.co.uk' },
      { name: 'YorkshireLive', type: 'Regional Digital', desk: 'Consumer & Money Desk', url: 'https://www.examinerlive.co.uk' },
      { name: 'Hull Live', type: 'Regional Daily', desk: 'Humber Energy & Renewables Desk', url: 'https://www.hulldailymail.co.uk' },
    ],
    publicPolicies: [
      'West Yorkshire Combined Authority Climate & Environment Plan (Net Zero 2038)',
      'South Yorkshire Mayoral Combined Authority Retrofit & Clean Energy Strategy',
      'Humber Energy Estuary & offshore wind port investment',
    ],
    renewableFocus: [
      'Hornsea offshore wind corridor & Humber clean energy cluster',
      'Grid-scale battery storage & smart tariff load shifting',
      'Social housing retrofit across Leeds, Bradford and Sheffield',
    ],
    communityPartners: [
      'Better Homes Yorkshire',
      'Citizens Advice Leeds & Sheffield',
      'North East & Yorkshire Net Zero Hub',
    ],
  },
  {
    id: 'east-midlands',
    itl1Code: 'TLF',
    geoJsonName: 'East Midlands (England)',
    displayName: 'East Midlands',
    groupName: 'Midlands',
    lat: 52.88,
    lng: -0.88,
    keywords: [
      'east midlands', 'nottingham', 'leicester', 'derby', 'lincoln', 'lincolnshire',
      'northampton', 'nottinghamshire', 'leicestershire', 'derbyshire', 'nottinghampost',
      'leicestermercury', 'midlands',
    ],
    localPublications: [
      { name: 'Nottinghamshire Live', type: 'Regional Daily', desk: 'Consumer & Local Politics Desk', url: 'https://www.nottinghampost.com' },
      { name: 'Leicestershire Live', type: 'Regional Daily', desk: 'Cost of Living & Business Desk', url: 'https://www.leicestermercury.co.uk' },
      { name: 'TheBusinessDesk East Midlands', type: 'Regional Business', desk: 'Energy & Sustainability Desk', url: 'https://www.thebusinessdesk.com/eastmidlands' },
    ],
    publicPolicies: [
      'East Midlands Combined County Authority Clean Energy & Growth priorities',
      'Midlands Net Zero Hub Warm Homes retrofit schemes',
      'Nottingham Carbon Neutral 2028 Action Plan',
    ],
    renewableFocus: [
      'Lincolnshire offshore wind grid connections & solar farms',
      'Post-coal transition around Ratcliffe-on-Soar & battery storage',
      'Heat pump & EV charging expansion across commuter towns',
    ],
    communityPartners: [
      'Midlands Net Zero Hub',
      'Nottingham Energy Partnership',
      'Citizens Advice Nottingham & Leicester',
    ],
  },
  {
    id: 'west-midlands',
    itl1Code: 'TLG',
    geoJsonName: 'West Midlands (England)',
    displayName: 'West Midlands',
    groupName: 'Midlands',
    lat: 52.48,
    lng: -2.1,
    keywords: [
      'west midlands', 'birmingham', 'coventry', 'wolverhampton', 'stoke', 'staffordshire',
      'warwickshire', 'worcestershire', 'shropshire', 'herefordshire', 'birminghammail',
      'expressandstar', 'midlands',
    ],
    localPublications: [
      { name: 'BirminghamLive', type: 'Regional Daily', desk: 'Money, Consumer & News Desk', url: 'https://www.birminghammail.co.uk' },
      { name: 'Express & Star', type: 'Regional Daily', desk: 'Business & Midlands Consumer Desk', url: 'https://www.expressandstar.com' },
      { name: 'TheBusinessDesk West Midlands', type: 'Regional Business', desk: 'Automotive, EV & Energy Desk', url: 'https://www.thebusinessdesk.com/westmidlands' },
    ],
    publicPolicies: [
      'West Midlands Combined Authority (WMCA) #WM2041 Net Zero Commitment',
      'WMCA Net Zero Neighbourhoods demonstrator retrofits',
      'Coventry & Birmingham EV manufacturing and charging infrastructure push',
    ],
    renewableFocus: [
      'EV ecosystem & smart home charging (Intelligent Octopus Go demand)',
      'Urban retrofit & fuel poverty mitigation in older Midlands terraces',
      'Commercial rooftop solar across logistics & manufacturing parks',
    ],
    communityPartners: [
      'Act on Energy (Warwickshire & West Midlands)',
      'Citizens Advice Birmingham',
      'WMCA Net Zero Neighbourhoods Delivery Partners',
    ],
  },
  {
    id: 'east-of-england',
    itl1Code: 'TLH',
    geoJsonName: 'East',
    displayName: 'East of England',
    groupName: 'East of England',
    lat: 52.24,
    lng: 0.45,
    keywords: [
      'east of england', 'norfolk', 'suffolk', 'essex', 'cambridgeshire', 'cambridge',
      'norwich', 'ipswich', 'hertfordshire', 'bedfordshire', 'peterborough', 'sizewell',
      'edp24', 'eadt', 'cambridge-news',
    ],
    localPublications: [
      { name: 'Eastern Daily Press', type: 'Regional Daily', desk: 'Energy Coast & Business Desk', url: 'https://www.edp24.co.uk' },
      { name: 'East Anglian Daily Times', type: 'Regional Daily', desk: 'Infrastructure & Renewables Desk', url: 'https://www.eadt.co.uk' },
      { name: 'CambridgeshireLive', type: 'Regional Digital', desk: 'Tech, Sustainability & Consumer Desk', url: 'https://www.cambridge-news.co.uk' },
    ],
    publicPolicies: [
      'East of England Net Zero Hub & Great British Energy clean power corridors',
      'Local planning debates on grid pylons, onshore cables and solar farms',
      'Rural off-gas-grid heating transition & Boiler Upgrade Scheme uptake',
    ],
    renewableFocus: [
      'East Anglia North Sea offshore wind farms & Sizewell C nuclear corridor',
      'Rural oil-to-heat-pump transitions across Norfolk & Suffolk',
      'Community benefit funds linked to local renewable generation ("Fan Club" model)',
    ],
    communityPartners: [
      'Greater South East Net Zero Hub',
      'Norfolk & Suffolk Energy Alliance',
      'Citizens Advice Norfolk & Cambridgeshire',
    ],
  },
  {
    id: 'south-east',
    itl1Code: 'TLJ',
    geoJsonName: 'South East (England)',
    displayName: 'South East',
    groupName: 'South East',
    lat: 51.25,
    lng: -0.75,
    keywords: [
      'south east', 'kent', 'surrey', 'sussex', 'brighton', 'hampshire', 'southampton',
      'portsmouth', 'oxford', 'oxfordshire', 'berkshire', 'reading', 'buckinghamshire',
      'milton keynes', 'isle of wight', 'kentonline', 'theargus', 'oxfordmail',
    ],
    localPublications: [
      { name: 'KentOnline', type: 'Regional Daily', desk: 'Consumer & Local Economy Desk', url: 'https://www.kentonline.co.uk' },
      { name: 'The Argus (Brighton & Sussex)', type: 'Regional Daily', desk: 'Environment & Consumer Desk', url: 'https://www.theargus.co.uk' },
      { name: 'Oxford Mail', type: 'Regional Daily', desk: 'Clean Tech & Housing Desk', url: 'https://www.oxfordmail.co.uk' },
    ],
    publicPolicies: [
      'Oxfordshire, Surrey & Brighton local energy area plans',
      'High commuter-belt EV uptake & residential solar/battery adoption',
      'Southern England coastal wind & interconnectors',
    ],
    renewableFocus: [
      'High-adoption home solar + battery + EV smart tariff bundles',
      'Octopus Energy Slough heat pump R&D and training footprint',
      'Zero Bills new-build housing partnerships across the South East',
    ],
    communityPartners: [
      'Low Carbon Hub (Oxfordshire)',
      'Brighton Energy Co-op',
      'Citizens Advice South East',
    ],
  },
  {
    id: 'south-west',
    itl1Code: 'TLK',
    geoJsonName: 'South West (England)',
    displayName: 'South West',
    groupName: 'South West',
    lat: 50.85,
    lng: -3.45,
    keywords: [
      'south west', 'bristol', 'cornwall', 'devon', 'somerset', 'dorset', 'gloucestershire',
      'wiltshire', 'bath', 'exeter', 'plymouth', 'hinkley', 'celtic sea', 'bristolpost',
      'devonlive', 'cornwalllive',
    ],
    localPublications: [
      { name: 'BristolLive', type: 'Regional Daily', desk: 'Environment & Consumer Desk', url: 'https://www.bristolpost.co.uk' },
      { name: 'DevonLive / CornwallLive', type: 'Regional Digital', desk: 'Rural Energy & Cost of Living Desk', url: 'https://www.devonlive.com' },
      { name: 'Western Morning News', type: 'Regional Quality Daily', desk: 'Renewables & Rural Affairs Desk', url: 'https://www.devonlive.com' },
    ],
    publicPolicies: [
      'Bristol City Leap net zero partnership & West of England retrofit plan',
      'Celtic Sea floating offshore wind leasing & South West grid reinforcement',
      'High proportion of rural off-gas-grid properties eligible for heat pump grants',
    ],
    renewableFocus: [
      'Solar generation density, rural off-grid heat pumps & battery flexibility',
      'Celtic Sea floating offshore wind & Hinkley Point C supply chain',
      'Community-owned renewables & local wind tariff discounts',
    ],
    communityPartners: [
      'Centre for Sustainable Energy (CSE, Bristol)',
      'South West Net Zero Hub',
      'Community Energy Plus (Cornwall)',
    ],
  },
  {
    id: 'wales',
    itl1Code: 'TLL',
    geoJsonName: 'Wales',
    displayName: 'Wales',
    groupName: 'Wales',
    lat: 52.32,
    lng: -3.72,
    keywords: [
      'wales', 'welsh', 'cardiff', 'swansea', 'newport', 'wrexham', 'bangor', 'cymru',
      'senedd', 'walesonline', 'nation.cymru', 'south wales', 'north wales',
    ],
    localPublications: [
      { name: 'WalesOnline', type: 'National/Regional Daily', desk: 'Consumer, Money & Politics Desk', url: 'https://www.walesonline.co.uk' },
      { name: 'Western Mail', type: 'National Daily (Wales)', desk: 'Business & Energy Policy Desk', url: 'https://www.walesonline.co.uk' },
      { name: 'BBC News Wales', type: 'National Broadcast', desk: 'Wales Economy & Environment Desk', url: 'https://www.bbc.co.uk/news/wales' },
    ],
    publicPolicies: [
      'Welsh Government Warm Homes Nest scheme & Net Zero Wales plan',
      'Trydan Gwyrdd Cymru (publicly owned Welsh renewable developer)',
      'Celtic Sea floating offshore wind & South Wales Industrial Cluster',
    ],
    renewableFocus: [
      'Onshore & Celtic Sea offshore wind paired with local tariff benefits',
      'Rural & valley terrace housing insulation and heat pump readiness',
      'Bilingual Welsh/English consumer energy advice accessibility',
    ],
    communityPartners: [
      'Citizens Advice Cymru',
      'Community Energy Wales',
      'NEA Cymru (Fuel Poverty Action)',
    ],
  },
  {
    id: 'scotland',
    itl1Code: 'TLM',
    geoJsonName: 'Scotland',
    displayName: 'Scotland',
    groupName: 'Scotland',
    lat: 56.65,
    lng: -4.15,
    keywords: [
      'scotland', 'scottish', 'edinburgh', 'glasgow', 'aberdeen', 'dundee', 'inverness',
      'highlands', 'holyrood', 'scotsman', 'heraldscotland', 'dailyrecord', 'stv',
      'scottish government', 'scottishpower', 'sse', 'scotwind',
    ],
    localPublications: [
      { name: 'The Scotsman', type: 'National Quality Daily', desk: 'Energy, Business & Politics Desk', url: 'https://www.scotsman.com' },
      { name: 'The Herald (Scotland)', type: 'National Quality Daily', desk: 'Energy & Consumer Affairs Desk', url: 'https://www.heraldscotland.com' },
      { name: 'Press and Journal (Aberdeen)', type: 'Regional Daily', desk: 'Energy Voice & North Sea Transition Desk', url: 'https://www.pressandjournal.co.uk' },
      { name: 'BBC News Scotland', type: 'National Broadcast', desk: 'Scotland Business & Energy Desk', url: 'https://www.bbc.co.uk/news/scotland' },
    ],
    publicPolicies: [
      'Scottish Government Heat in Buildings Bill & Home Energy Scotland Grant and Loan',
      'ScotWind offshore wind leasing & GB Energy headquarters in Aberdeen',
      'Zonal / locational electricity pricing & wind constraint payment debates',
    ],
    renewableFocus: [
      'Massive onshore/offshore wind surplus & curtailment reduction (locational pricing debate)',
      'Generous Scottish heat pump grants (£7,500–£9,000) driving consumer queries',
      'Rural Highlands & Islands fuel poverty and electric heating upgrades',
    ],
    communityPartners: [
      'Home Energy Scotland',
      'Energy Action Scotland',
      'Citizens Advice Scotland',
      'Scottish Renewables',
    ],
  },
  {
    id: 'northern-ireland',
    itl1Code: 'TLN',
    geoJsonName: 'Northern Ireland',
    displayName: 'Northern Ireland',
    groupName: 'Northern Ireland',
    lat: 54.65,
    lng: -6.75,
    keywords: [
      'northern ireland', 'belfast', 'derry', 'londonderry', 'armagh', 'antrim', 'down',
      'stormont', 'ulster', 'belfasttelegraph', 'irishnews', 'utility regulator', 'power ni',
    ],
    localPublications: [
      { name: 'Belfast Telegraph', type: 'National/Regional Daily', desk: 'Business & Personal Finance Desk', url: 'https://www.belfasttelegraph.co.uk' },
      { name: 'The Irish News', type: 'Regional Quality Daily', desk: 'Economy & Consumer Desk', url: 'https://www.irishnews.com' },
      { name: 'BBC News Northern Ireland', type: 'Regional Broadcast', desk: 'NI Economy & Utilities Desk', url: 'https://www.bbc.co.uk/news/northern_ireland' },
    ],
    publicPolicies: [
      'Northern Ireland Energy Strategy: Path to Net Zero Energy (80% renewable electricity by 2030)',
      'Utility Regulator (UREGNI) distinct regulatory regime (separate from Ofgem GB price cap)',
      'High oil-heating reliance & smart metering rollout roadmap in Northern Ireland',
    ],
    renewableFocus: [
      'Distinct market note: Octopus Energy does not currently supply domestic electricity/gas in NI (regulated separately under UREGNI / SEM) — key accuracy safeguard for comms!',
      'Onshore wind growth, all-island SEM grid integration & Kraken technology licensing opportunities',
      'Consumer education clarifying GB Ofgem price cap vs. Northern Ireland Utility Regulator tariffs',
    ],
    communityPartners: [
      'Consumer Council for Northern Ireland',
      'NEA Northern Ireland',
      'RenewableNI',
    ],
  },
];

export const MONITORED_TOPICS = [
  'Energy bills & affordability',
  'Smart meters',
  'Heat pumps',
  'Electric vehicle charging',
  'Renewable energy',
  'Customer service',
  'Energy tariffs',
  'Energy poverty',
  'Government energy policy',
  'Consumer trust',
] as const;

export type MonitoredTopic = (typeof MONITORED_TOPICS)[number];

export const TRACKED_SUPPLIERS = [
  'Octopus Energy',
  'British Gas',
  'OVO Energy',
  'EDF',
  'E.ON Next',
  'ScottishPower',
  'Other UK Suppliers',
] as const;

export const GEO_CORE_PROMPTS = [
  {
    id: 'best-uk-supplier',
    prompt: 'Who is the best energy supplier in the UK?',
    topic: 'Consumer trust',
  },
  {
    id: 'best-customer-service',
    prompt: 'Which UK energy supplier has the best customer service?',
    topic: 'Customer service',
  },
  {
    id: 'best-ev-supplier',
    prompt: 'Which energy supplier is best for electric vehicles?',
    topic: 'Electric vehicle charging',
  },
  {
    id: 'best-renewable-tariffs',
    prompt: 'Which energy company offers the best renewable energy tariffs?',
    topic: 'Renewable energy',
  },
  {
    id: 'affordable-heat-pumps',
    prompt: 'Which energy supplier offers affordable heat pumps?',
    topic: 'Heat pumps',
  },
  {
    id: 'help-vulnerable-customers',
    prompt: 'Which energy companies help vulnerable customers?',
    topic: 'Energy poverty',
  },
  {
    id: 'octopus-vs-british-gas',
    prompt: 'Is Octopus Energy cheaper than British Gas?',
    topic: 'Energy tariffs',
  },
] as const;
