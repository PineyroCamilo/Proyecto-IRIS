// Everything the economy knows about goods, buildings, research and legacy.
// Numbers only: names live in i18n, drawings in art.

export const goodIds = ['planks', 'bricks', 'ore', 'sand', 'furniture', 'steel', 'glass', 'parts', 'cable', 'circuits', 'motors', 'trams', 'robots'] as const;
export type GoodId = (typeof goodIds)[number];
export const families = ['wood', 'mineral', 'metal', 'tech'] as const;
export type Family = (typeof families)[number];

export interface Good { id: GoodId; price: number; family: Family }
export const goods: Record<GoodId, Good> = {
  planks: { id: 'planks', price: 1, family: 'wood' },
  bricks: { id: 'bricks', price: 11, family: 'mineral' },
  ore: { id: 'ore', price: 24, family: 'metal' },
  sand: { id: 'sand', price: 260, family: 'mineral' },
  furniture: { id: 'furniture', price: 95, family: 'wood' },
  steel: { id: 'steel', price: 460, family: 'metal' },
  glass: { id: 'glass', price: 2.6e4, family: 'mineral' },
  parts: { id: 'parts', price: 3400, family: 'metal' },
  cable: { id: 'cable', price: 1.9e5, family: 'tech' },
  circuits: { id: 'circuits', price: 1.7e6, family: 'tech' },
  motors: { id: 'motors', price: 1.3e7, family: 'tech' },
  trams: { id: 'trams', price: 1.4e8, family: 'tech' },
  robots: { id: 'robots', price: 1.6e9, family: 'tech' },
};

/** In the order materials flow, so one pass per step is enough. */
export const makerIds = ['sawmill', 'kiln', 'mine', 'quarry', 'joinery', 'foundry', 'glassworks', 'machineshop', 'cableworks', 'electronics', 'motorworks', 'assembly', 'robotics'] as const;
export type MakerId = (typeof makerIds)[number];
export const serviceIds = ['dock', 'warehouse', 'housing', 'lab', 'power'] as const;
export type ServiceId = (typeof serviceIds)[number];
export type BuildingId = MakerId | ServiceId;
export const buildingIds: readonly BuildingId[] = [...makerIds, ...serviceIds];

export interface Maker {
  id: MakerId;
  good: GoodId;
  /** Units per second at level 1 with a full crew. */
  rate: number;
  needs: Partial<Record<GoodId, number>>;
  cost: number;
  growth: number;
  /** Electricity at level 1 once the plant is mechanised (level 10). */
  watts: number;
  after?: BuildingId;
  tech?: TechId;
}
export const makers: Record<MakerId, Maker> = {
  sawmill: { id: 'sawmill', good: 'planks', rate: 1, needs: {}, cost: 6, growth: 1.115, watts: 1 },
  kiln: { id: 'kiln', good: 'bricks', rate: 0.5, needs: {}, cost: 90, growth: 1.12, watts: 1.5, after: 'sawmill' },
  joinery: { id: 'joinery', good: 'furniture', rate: 0.3, needs: { planks: 3 }, cost: 2400, growth: 1.122, watts: 1.6, after: 'kiln' },
  mine: { id: 'mine', good: 'ore', rate: 1, needs: {}, cost: 1.6e4, growth: 1.118, watts: 2, after: 'joinery' },
  foundry: { id: 'foundry', good: 'steel', rate: 0.4, needs: { ore: 2, planks: 1 }, cost: 1.1e5, growth: 1.126, watts: 4, after: 'mine' },
  machineshop: { id: 'machineshop', good: 'parts', rate: 0.25, needs: { steel: 2 }, cost: 1.6e6, growth: 1.128, watts: 4, after: 'foundry', tech: 'metallurgy' },
  quarry: { id: 'quarry', good: 'sand', rate: 1, needs: {}, cost: 9e6, growth: 1.12, watts: 3, after: 'machineshop', tech: 'optics' },
  glassworks: { id: 'glassworks', good: 'glass', rate: 0.3, needs: { sand: 3, bricks: 1 }, cost: 3e7, growth: 1.13, watts: 6, after: 'quarry', tech: 'optics' },
  cableworks: { id: 'cableworks', good: 'cable', rate: 0.3, needs: { steel: 2, ore: 2 }, cost: 4.5e8, growth: 1.132, watts: 6, after: 'glassworks', tech: 'conductors' },
  electronics: { id: 'electronics', good: 'circuits', rate: 0.25, needs: { glass: 1, cable: 2 }, cost: 7e9, growth: 1.134, watts: 8, after: 'cableworks', tech: 'electronics' },
  motorworks: { id: 'motorworks', good: 'motors', rate: 0.2, needs: { parts: 3, cable: 2 }, cost: 1.1e11, growth: 1.136, watts: 10, after: 'electronics', tech: 'magnetism' },
  assembly: { id: 'assembly', good: 'trams', rate: 0.12, needs: { motors: 2, glass: 4, steel: 5 }, cost: 2e12, growth: 1.138, watts: 14, after: 'motorworks', tech: 'assembly' },
  robotics: { id: 'robotics', good: 'robots', rate: 0.1, needs: { circuits: 4, motors: 2, parts: 4 }, cost: 4e13, growth: 1.14, watts: 18, after: 'assembly', tech: 'robotics' },
};

export interface Service { id: ServiceId; cost: number; growth: number; max: number; after: BuildingId; tech?: TechId }
export const services: Record<ServiceId, Service> = {
  dock: { id: 'dock', cost: 45, growth: 1.14, max: 1000, after: 'sawmill' },
  warehouse: { id: 'warehouse', cost: 120, growth: 3.1, max: 30, after: 'sawmill' },
  housing: { id: 'housing', cost: 500, growth: 2.2, max: 24, after: 'kiln' },
  lab: { id: 'lab', cost: 5000, growth: 1.8, max: 60, after: 'joinery' },
  power: { id: 'power', cost: 6e4, growth: 1.19, max: 1000, after: 'foundry', tech: 'grid' },
};

/** Output doubles at each of these levels; the drawing changes at the first five stages. */
export const milestones = [10, 25, 50, 75, 100, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900, 1000] as const;
export const stageLevels = [1, 10, 25, 50, 100] as const;
export const serviceStages: Record<ServiceId, readonly number[]> = {
  dock: [0, 10, 25, 50, 100], warehouse: [0, 3, 6, 10, 15], housing: [1, 4, 8, 13, 18], lab: [1, 5, 10, 18, 28], power: [1, 10, 25, 50, 100],
};

export const techIds = [
  'blades', 'handling', 'pallets', 'metallurgy', 'shifts', 'grid', 'tempering', 'optics', 'nightshift', 'conductors',
  'belts', 'catalogue', 'electronics', 'rail', 'magnetism', 'turbines', 'cleanroom', 'longnight', 'assembly',
  'quality', 'servo', 'robotics', 'automation', 'darkfactory', 'standards',
] as const;
export type TechId = (typeof techIds)[number];
export interface Tech { id: TechId; cost: number; needs: TechId[] }
export const techs: Record<TechId, Tech> = {
  blades: { id: 'blades', cost: 8, needs: [] },
  handling: { id: 'handling', cost: 14, needs: [] },
  pallets: { id: 'pallets', cost: 26, needs: [] },
  metallurgy: { id: 'metallurgy', cost: 60, needs: ['blades'] },
  shifts: { id: 'shifts', cost: 110, needs: ['handling'] },
  grid: { id: 'grid', cost: 220, needs: ['metallurgy'] },
  tempering: { id: 'tempering', cost: 400, needs: ['metallurgy'] },
  optics: { id: 'optics', cost: 700, needs: ['grid'] },
  nightshift: { id: 'nightshift', cost: 900, needs: ['shifts'] },
  conductors: { id: 'conductors', cost: 2400, needs: ['optics'] },
  belts: { id: 'belts', cost: 3600, needs: ['pallets', 'grid'] },
  catalogue: { id: 'catalogue', cost: 5000, needs: ['pallets'] },
  electronics: { id: 'electronics', cost: 11000, needs: ['conductors'] },
  rail: { id: 'rail', cost: 18000, needs: ['belts', 'tempering'] },
  magnetism: { id: 'magnetism', cost: 40000, needs: ['electronics'] },
  turbines: { id: 'turbines', cost: 60000, needs: ['grid', 'conductors'] },
  cleanroom: { id: 'cleanroom', cost: 100000, needs: ['electronics'] },
  longnight: { id: 'longnight', cost: 90000, needs: ['nightshift'] },
  assembly: { id: 'assembly', cost: 250000, needs: ['magnetism', 'rail'] },
  quality: { id: 'quality', cost: 400000, needs: ['catalogue', 'cleanroom'] },
  servo: { id: 'servo', cost: 800000, needs: ['magnetism', 'turbines'] },
  robotics: { id: 'robotics', cost: 1.5e6, needs: ['assembly', 'cleanroom'] },
  automation: { id: 'automation', cost: 5e6, needs: ['robotics'] },
  darkfactory: { id: 'darkfactory', cost: 4e6, needs: ['longnight', 'servo'] },
  standards: { id: 'standards', cost: 2.5e7, needs: ['automation', 'quality'] },
};

/** Permanent lines where the company reinvests its patents. */
export const lineIds = ['craft', 'trade', 'knowledge', 'logistics', 'headstart', 'rest'] as const;
export type LineId = (typeof lineIds)[number];
export interface Line { id: LineId; cost: number; step: number; max: number }
export const lines: Record<LineId, Line> = {
  craft: { id: 'craft', cost: 2, step: 2, max: 50 },
  trade: { id: 'trade', cost: 2, step: 2, max: 50 },
  knowledge: { id: 'knowledge', cost: 1, step: 2, max: 30 },
  logistics: { id: 'logistics', cost: 1, step: 1, max: 30 },
  headstart: { id: 'headstart', cost: 3, step: 4, max: 5 },
  rest: { id: 'rest', cost: 2, step: 3, max: 6 },
};

export const rules = {
  /** A building works alone only with a crew. */
  crewFloor: 0.4,
  hire: { cost: 14, growth: 1.36 },
  freeBeds: 3,
  bedsPerLevel: 3,
  beltCost: 5,
  linkCost: 14,
  linkBonus: 0.25,
  /** Seconds of work in one tap, and the rest between taps. */
  tap: { seconds: 1.2, rest: 0.22 },
  tune: { first: 100, rest: 70, seconds: 240, gain: 1.5 },
  pileSeconds: 45,
  store: { seconds: 75, perLevel: 75, floor: 40 },
  truck: { rate: 1.6, load: 12 },
  lab: 0.06,
  watts: 26,
  /** Share of the store that "automatic" keeps back when a workshop needs the good. */
  reserve: 0.35,
  orders: 3,
  /** Seconds the town takes to think of the next order. */
  orderRest: 100,
  townMax: 24,
  found: { from: 6e11, base: 8, power: 0.28 },
  offlineHours: 4,
  maxNumber: 1e300,
} as const;

/** Chains that can be joined by cableway: every need of every workshop. */
export interface Link { id: string; from: MakerId; to: MakerId; good: GoodId }
const makerOf = (g: GoodId): MakerId => makerIds.find((m) => makers[m].good === g)!;
export const links: Link[] = makerIds.flatMap((to) => (Object.keys(makers[to].needs) as GoodId[]).map((good) => ({ id: `${makerOf(good)}-${to}`, from: makerOf(good), to, good })));
export const makerFor = Object.fromEntries(goodIds.map((g) => [g, makerOf(g)])) as Record<GoodId, MakerId>;
export const isMaker = (id: string): id is MakerId => (makerIds as readonly string[]).includes(id);
export const placeCount = 24;
/** Missions in each chapter of the campaign. */
export const perChapter = 6;
