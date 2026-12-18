import { cn } from 'cn'
import { useMemo, useState } from 'react'
import { MovieCard } from '../components/catalog/MovieCard'
import { DISCOVER_TITLES } from '../data/mockCatalog'

const GENRES = ['All titles', 'Sci-Fi', 'Adventure', 'Fantasy', 'Comedy', 'Mystery'] as const

export function DiscoverPage() {
  const [activeGenre, setActiveGenre] = useState<string>('All titles')
  const [sort, setSort] = useState('Recommended')

  const visibleTitles = useMemo(() => {
    const filtered = DISCOVER_TITLES.filter(
      (item) => activeGenre === 'All titles' || item.genre === activeGenre,
    )
    if (sort === 'Title A–Z') {
      return [...filtered].sort((a, b) => a.title.localeCompare(b.title))
    }
    return filtered
  }, [activeGenre, sort])

  return (
    <>
      <div className="page-title">
        <div>
          <span className="eyebrow">Find your next story</span>
          <h1>Discover</h1>
          <p>Browse by mood, genre or the kind of story you want tonight.</p>
        </div>
        <span className="tag">Этап 2 · Демо-каталог</span>
      </div>

      <div className="panel" style={{ marginBottom: 22 }}>
        <div className="section-head">
          <div>
            <h2>Explore genres</h2>
            <p>Choose a lane and see where it takes you.</p>
          </div>
        </div>
        <div className="actions">
          {GENRES.map((genre) => (
            <button
              key={genre}
              type="button"
              className={cn('btn btn-ghost filter', activeGenre === genre && 'active')}
              onClick={() => setActiveGenre(genre)}
            >
              {genre}
            </button>
          ))}
        </div>
      </div>

      <div className="section-head">
        <div>
          <h2>All stories</h2>
          <p>{visibleTitles.length} titles found · демо-витрина, подключение TMDB на этапе 2</p>
        </div>
        <select
          className="control"
          style={{ width: 150 }}
          value={sort}
          onChange={(event) => setSort(event.currentTarget.value)}
          aria-label="Сортировка демо-каталога"
        >
          <option>Recommended</option>
          <option>Title A–Z</option>
        </select>
      </div>

      <div id="discoverGrid">
        <div className="shelf">
          {visibleTitles.map((item) => (
            <MovieCard key={item.slug} item={item} />
          ))}
        </div>
      </div>
    </>
  )
}
