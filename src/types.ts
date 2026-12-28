export type Cat = 'pants' | 'jackets' | 'hoodies' | 'tops' | 'skirts' | 'shoes' | 'acc';
export type Gender = 'm' | 'w' | 'u';

/** Kompaktes Katalogformat, erzeugt von scripts/catalog.mjs */
export interface Item {
  id: string; s: string; t: string; b?: string;
  c: Cat; k: string; g: Gender;
  /** Preis in EUR, vorheriger Preis */
  p: number; w?: number;
  /** Größen verfügbar / ausverkauft */
  z: string[]; x?: string[];
  /** Kleidungsmaße je Größe in cm, siehe scripts/measure.mjs */
  m?: Record<string, number[]>;
  /** Weit über normalem Baggy: m = Maße belegen es, n = Shop nennt es so (scripts/mega.mjs) */
  v?: 'm' | 'n';
  /** Muster und Materialien, auffälligstes zuerst */
  a?: string[];
  /** Stile, Farben, Bilder, online seit */
  y: string[]; f: string[]; i: string[]; n: string;
}
export interface Shop { id: string; name: string; host: string; city: string; zone: 'eu' | 'import'; used?: boolean; updated?: string }
export interface Catalog { updated: string; fx?: Record<string, number>; shops: Shop[]; items: Item[] }

export interface Profile {
  alpha: string[]; bottoms: string[]; waist: string[]; shoes: string[];
  gender: 'all' | 'm' | 'w'; budget: number;
  /** Maße der Lieblingsteile in cm, liegend gemessen */
  body?: Partial<Record<'waist' | 'thigh' | 'hem' | 'length' | 'chest' | 'topLength', number>>;
}
export interface Own { id: string; name: string; c: Cat; brand: string; size: string; color: string; price: number; img: string; added: number;
  /** Fund von Vinted & Co., noch nicht gekauft */
  wish?: boolean; url?: string;
  /** Art nur geraten, noch nicht bestätigt */
  open?: boolean;
  /** Freigestellt? auto = Hintergrund weg, no = Foto wie es ist, fehlt = noch nicht versucht */
  cut?: 'auto' | 'no'; ratio?: number;
  /** Originalfoto und Lage des Ausschnitts darin (Anteile x, y, Breite, Höhe) */
  raw?: string; box?: [number, number, number, number] }
/** Schnappschuss, damit Fits auch halten, wenn ein Teil aus dem Katalog fliegt */
export interface Piece {
  key: string; ref: string; own: boolean; name: string; brand: string; c: Cat; price: number;
  imgs: string[]; img: number; cut: boolean;
  /** Mitte und Breite in % der Fläche, Drehung in Grad */
  x: number; y: number; w: number; r: number; flip?: boolean;
}
export interface Fit { id: string; name: string; bg: string; pieces: Piece[]; updated: number }
export interface Fav { item: Item; at: number }
/** Gelernter Geschmack: feste Lieblingsstile plus Bewertungen */
export interface Taste { styles: string[]; up: Item[]; down: Item[] }
export interface SavedSearch { id: string; name: string; url: string }
export interface State { profile: Profile; favs: Fav[]; closet: Own[]; fits: Fit[]; taste: Taste; searches: SavedSearch[] }
