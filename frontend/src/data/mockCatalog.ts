export interface CatalogTitle {
  slug: string
  title: string
  poster: string
  meta: string
  genre: string
  progress: number
}

export const CONTINUE_WATCHING: readonly CatalogTitle[] = [
  {
    slug: 'blade-runner',
    title: 'Blade Runner 2049',
    poster: '/posters/blade-runner.svg',
    meta: 'Sci-Fi · 2017 · 42 min left',
    genre: 'Sci-Fi',
    progress: 64,
  },
  {
    slug: 'interstellar',
    title: 'Interstellar',
    poster: '/posters/interstellar.svg',
    meta: 'Adventure · 2014 · 1h 12 min left',
    genre: 'Adventure',
    progress: 38,
  },
  {
    slug: 'the-witcher',
    title: 'The Witcher',
    poster: '/posters/witcher.svg',
    meta: 'Fantasy · Series · S1 · E4',
    genre: 'Fantasy',
    progress: 22,
  },
  {
    slug: 'dune',
    title: 'Dune: Part Two',
    poster: '/posters/dune.svg',
    meta: 'Sci-Fi · 2024 · 1h 25 min left',
    genre: 'Sci-Fi',
    progress: 52,
  },
]

export const DISCOVER_TITLES: readonly CatalogTitle[] = [
  ...CONTINUE_WATCHING,
  {
    slug: 'arrival',
    title: 'Arrival',
    poster: '/posters/arrival.svg',
    meta: 'Sci-Fi · 2016 · Not started',
    genre: 'Sci-Fi',
    progress: 0,
  },
  {
    slug: 'grand-budapest',
    title: 'The Grand Budapest Hotel',
    poster: '/posters/grand-budapest.svg',
    meta: 'Comedy · 2014 · Not started',
    genre: 'Comedy',
    progress: 0,
  },
  {
    slug: 'severance',
    title: 'Severance',
    poster: '/posters/severance.svg',
    meta: 'Mystery · Series · S2 · E3',
    genre: 'Mystery',
    progress: 42,
  },
  {
    slug: 'the-last-of-us',
    title: 'The Last of Us',
    poster: '/posters/last-of-us.svg',
    meta: 'Drama · Series · S1 · E5',
    genre: 'Drama',
    progress: 81,
  },
  {
    slug: 'the-bear',
    title: 'The Bear',
    poster: '/posters/bear.svg',
    meta: 'Drama · Series · S2 · E4',
    genre: 'Drama',
    progress: 68,
  },
]

export const SERIES_ITEMS = [
  {
    title: 'The Bear',
    poster: 'art-bear',
    meta: 'Drama · 3 seasons',
    sub: 'Honeydew · 14 min left',
    kicker: 'S2 · E4',
    progress: 68,
  },
  {
    title: 'Severance',
    poster: 'art-severance',
    meta: 'Mystery · 2 seasons',
    sub: 'Who Is Alive? · 27 min left',
    kicker: 'S2 · E3',
    progress: 42,
  },
  {
    title: 'The Last of Us',
    poster: 'art-lastofus',
    meta: 'Drama · 1 season',
    sub: 'Endure and Survive · 8 min left',
    kicker: 'S1 · E5',
    progress: 81,
  },
  {
    title: 'The Witcher',
    poster: 'art-witcher',
    meta: 'Fantasy · 3 seasons',
    sub: 'Of Banquets, Bastards and Burials',
    kicker: 'S1 · E4',
    progress: 25,
  },
] as const

export const EPISODE_CATALOG: Record<number, readonly (readonly [string, string, string])[]> = {
  1: [
    ['System', 'Carmy returns home to take over the family restaurant.', '38 min'],
    ['Hands', 'The kitchen finds its rhythm — and its limits.', '31 min'],
    ['Brigade', 'The team tries to turn chaos into a system.', '29 min'],
    ['Dogs', 'A dinner service tests every relationship.', '28 min'],
    ['Sheridan', 'Old habits surface during a difficult shift.', '31 min'],
    ['Ceres', 'A quiet moment gives way to a new problem.', '31 min'],
    ['Review', 'One service changes the future of the restaurant.', '20 min'],
    ['Braciole', 'The team decides what comes next.', '28 min'],
  ],
  2: [
    ['Beef', 'A new beginning comes with a long list of unfinished work.', '31 min'],
    ['Pasta', 'A small detail becomes a surprisingly big challenge.', '29 min'],
    ['Sundae', 'Sydney searches the city for a little inspiration.', '29 min'],
    ['Honeydew', 'Marcus finds room to grow far from home.', '32 min'],
    ['Pop', 'The restaurant starts to take shape.', '30 min'],
    ['Fishes', 'A family gathering brings old tensions to the surface.', '66 min'],
    ['Forks', 'Richie discovers what great service can mean.', '47 min'],
    ['Bolognese', 'The pressure builds as opening day gets closer.', '29 min'],
    ['Omelette', 'A final push brings the team together.', '29 min'],
    ['The Bear', 'Opening night arrives.', '40 min'],
  ],
  3: [
    ['Tomorrow', 'The team tries to find a new rhythm.', '31 min'],
    ['Next', 'A decision sends everyone in a new direction.', '28 min'],
    ['Doors', 'The dining room fills and the pressure rises.', '29 min'],
    ['Violet', 'A quiet shift reveals what has changed.', '32 min'],
    ['Children', 'The past and the future meet at the table.', '29 min'],
    ['Napkins', 'A small gesture carries unexpected weight.', '30 min'],
  ],
}
