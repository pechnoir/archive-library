// Shop-Register. Neuer Shopify-Shop = eine Zeile. `gender` = Standard, falls das Produkt nichts verrät.
// zone: eu = kein Zoll · import = Zoll/Einfuhr möglich
const s = (id, name, host, city, zone, gender, styles, extra = {}) => ({ id, name, host, city, zone, gender, styles, ...extra });

export const SHOPS = [
  // Berlin
  s('prohibited', 'Prohibited', 'prohibited.shop', 'Berlin', 'eu', 'u', ['berlin']),
  s('nized', 'NiZED', 'www.nized.de', 'Berlin', 'eu', 'u', ['berlin', 'rave'], { pages: 4 }),
  s('namilia', 'Namilia', 'namilia.com', 'Berlin', 'eu', 'w', ['berlin', 'rave', 'y2k']),
  // Deutschland & EU
  s('vicinity', 'Vicinity', 'www.vicinityclo.de', 'Sindelfingen', 'eu', 'u', ['baggy']),
  s('pegador', 'Pegador', 'pegador.com', 'Emsdetten', 'eu', 'm', ['baggy'], { pages: 3 }),
  s('pesoclo', 'Peso', 'pesoclo.com', 'Düsseldorf', 'eu', 'u', []),
  s('lfdy', 'LFDY', 'lfdy.com', 'Düsseldorf', 'eu', 'u', []),
  s('6pm', '6PM', '6pmseason.com', 'Frankfurt', 'eu', 'u', []),
  s('reternity', 'Reternity', 'reternity.de', 'Delmenhorst', 'eu', 'u', []),
  s('darkxnash', 'Darkxnash', 'www.darkxnash.de', 'Karlsruhe', 'eu', 'u', ['rave'], { cap: 60 }),
  s('impericon', 'Impericon', 'www.impericon.com', 'Leipzig', 'eu', 'u', ['grunge'], { collections: ['cargo-pants', 'cargo-shorts', 'jeans', 'pants', 'bomber-jackets', 'jackets', 'belts'] }),
  s('fuga', 'Fūga Studios', 'fuga-studios.com', 'Poznań', 'eu', 'u', ['opium']),
  s('sixthjune', 'Sixth June', 'sixthjune.com', 'Paris', 'eu', 'u', [], { pages: 3 }),
  // China & Asien
  s('aelfric', 'Aelfric Eden', 'www.aelfriceden.com', 'Shenzhen', 'import', 'u', ['china', 'y2k'], { pages: 5, cap: 260 }),
  s('personsoul', 'Personsoul', 'personsoul.com', 'Hongkong', 'import', 'u', ['china', 'opium'], { pages: 3, cap: 200 }),
  s('inflation', 'Inflation', 'inflationwear.com', 'Guangzhou', 'import', 'u', ['china', 'baggy'], { pages: 3, cap: 200 }),
  s('chinasquad', 'ChinaSquad', 'chinasquad.com', 'China / New York', 'import', 'u', ['china'], { pages: 4, cap: 260, multi: true }),
  s('glitchcupids', 'Glitch Cupids', 'glitchcupids.com', 'London', 'import', 'u', ['china', 'y2k'], { pages: 4, cap: 220, multi: true }),
  // UK
  s('minga', 'Minga London', 'www.mingalondon.com', 'London', 'import', 'u', ['grunge', 'y2k'], { pages: 4, cap: 200 }),
  s('raggedpriest', 'The Ragged Priest', 'theraggedpriest.com', 'Watford', 'import', 'w', ['grunge', 'y2k'], { pages: 2 }),
  s('liquor', 'Liquor N Poker', 'liquornpoker.co.uk', 'Brierley Hill', 'import', 'm', ['baggy', 'y2k'], { pages: 3 }),
  s('criminal', 'Criminal Damage', 'www.criminaldamage.co.uk', 'London', 'import', 'u', ['baggy', 'y2k'], { pages: 2 }),
  s('disturbia', 'Disturbia', 'www.disturbia.co.uk', 'Cramlington', 'import', 'w', ['grunge'], { pages: 2 }),
  s('killstar', 'Killstar', 'www.killstar.com', 'Glasgow', 'import', 'w', ['grunge'], { pages: 2, cap: 100 }),
  s('named', 'Named Collective', 'namedcollective.com', 'London', 'import', 'w', ['y2k']),
  s('motel', 'Motel Rocks', 'www.motelrocks.com', 'Worcester', 'import', 'w', ['y2k'], { pages: 3 }),
  s('lazyoaf', 'Lazy Oaf', 'www.lazyoaf.com', 'London', 'import', 'u', []),
  s('boylondon', 'BOY London', 'boy-london.com', 'London', 'import', 'u', ['rave', 'y2k']),
  s('cyberdog', 'Cyberdog', 'www.cyberdog.net', 'London', 'import', 'u', ['rave', 'cyber'], { pages: 4 }),
  s('koi', 'Koi Footwear', 'www.koifootwear.com', 'Manchester', 'import', 'w', ['grunge', 'y2k'], { shoes: 'ukw', pages: 2 }),
  s('lamoda', 'Lamoda', 'lamoda.co.uk', 'Greenford', 'import', 'w', ['grunge', 'y2k'], { shoes: 'ukw', pages: 2, cap: 90 }),
  // USA
  s('mnml', 'mnml', 'mnml.la', 'Columbus', 'import', 'm', ['baggy'], { pages: 3, cap: 180 }),
  s('hyperdenim', 'Hyper Denim', 'hyperdenim.com', 'Torrance', 'import', 'm', ['baggy'], { pages: 2 }),
  s('edhardy', 'Ed Hardy', 'edhardyoriginals.com', 'Teterboro', 'import', 'u', ['y2k'], { pages: 2 }),
  s('vondutch', 'Von Dutch', 'vondutch.com', 'Los Angeles', 'import', 'u', ['y2k']),
  s('karlkani', 'Karl Kani', 'www.karlkani.com', 'Los Angeles', 'import', 'm', ['baggy', 'y2k']),
  s('dollskill', 'Dolls Kill', 'www.dollskill.com', 'Oakland', 'import', 'w', ['rave', 'y2k'], { pages: 3, cap: 160, multi: true }),
  s('edikted', 'Edikted', 'edikted.com', 'New Castle', 'import', 'w', ['y2k'], { pages: 5 }),
  s('osiris', 'Osiris', 'osirisshoes.com', 'Oceanside', 'import', 'u', ['y2k', 'baggy'], { shoes: 'us' }),
  // Vintage / Second Hand (Einzelstücke)
  s('thrifted', 'Thrifted', 'www.thrifted.com', 'London', 'import', 'u', ['vintage'], { multi: true, used: true, cap: 320, collections: ['y2k', 'track-jackets', 'vintage-cargo-carpenter-trousers-16-99', 'vintage-jeans-mix', 'vintage-jerseys', 'all-vintage-jeans-levis-lee-wrangler-16-99', 'vintage-leather-suede-jackets'] }),
  s('rokit', 'Rokit Vintage', 'www.rokit.co.uk', 'London', 'import', 'u', ['vintage'], { multi: true, used: true, pages: 4, cap: 200 }),
  s('messina', 'Messina Hembry', 'www.messinahembry.com', 'UK', 'import', 'u', ['vintage'], { multi: true, used: true, cap: 200, collections: ['mens-diesel-jeans', 'mens-fila-tracksuit-tops', 'mens-ellesse-tracksuit-top', 'mens-vintage-asics-tracksuit-tops', 'mens-g-star-jeans', 'mens-fila-tracksuit-bottoms'] }),
];
