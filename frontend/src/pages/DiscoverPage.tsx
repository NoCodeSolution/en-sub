import { cn } from 'cn'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { VioletSelect } from '@/components/ui/select-control'
import { useToast } from '@/components/ui/toast-context'
import { MovieCard } from '../components/catalog/MovieCard'
import { DISCOVER_TITLES } from '../data/mockCatalog'

const GENRES = ['All titles', 'Sci-Fi', 'Drama', 'Adventure', 'Fantasy', 'Comedy', 'Mystery'] as const

export function DiscoverPage() {
  const [activeGenre, setActiveGenre] = useState<string>('All titles')
  const [sort, setSort] = useState('Recommended')
  const [searchParams] = useSearchParams()
  const { notify } = useToast()
  const query = (searchParams.get('q') ?? '').trim().toLowerCase()

  const visibleTitles = useMemo(() => {
    const filtered = DISCOVER_TITLES.filter((item) => {
      const name = item.title.toLowerCase()
      const genreText = `${item.genre} ${item.meta}`.toLowerCase()
      const genreMatch =
        activeGenre === 'All titles' || genreText.includes(activeGenre.toLowerCase())
      const queryMatch = !query || name.includes(query) || genreText.includes(query)
      return genreMatch && queryMatch
    })
    if (sort === 'Title A–Z') {
      return [...filtered].sort((a, b) => a.title.localeCompare(b.title))
    }
    if (sort === 'Recently added') {
      return [...filtered].reverse()
    }
    return filtered
  }, [activeGenre, query, sort])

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
          <p id="resultCount" data-testid="result-count">
            {visibleTitles.length} titles found
            {query ? ` · «${query}»` : ''}
          </p>
        </div>
        <div style={{ width: 170 }}>
          <VioletSelect
            id="discoverSort"
            ariaLabel="Сортировка каталога"
            value={sort}
            options={[
              { value: 'Recommended', label: 'Recommended' },
              { value: 'Title A–Z', label: 'Title A–Z' },
              { value: 'Recently added', label: 'Recently added' },
            ]}
            onChange={(nextSort) => {
              setSort(nextSort)
              notify('Sort preference applied')
            }}
          />
        </div>
      </div>

      <div id="discoverGrid">
        {visibleTitles.length > 0 ? (
          <div className="shelf">
            {visibleTitles.map((item) => (
              <MovieCard key={item.slug} item={item} />
            ))}
          </div>
        ) : (
          <div className="empty-state">Ничего не найдено по запросу и выбранному жанру.</div>
        )}
      </div>
    </>
  )
}
