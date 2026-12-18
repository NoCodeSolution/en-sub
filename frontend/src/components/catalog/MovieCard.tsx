import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { CatalogTitle } from '../../data/mockCatalog'

interface MovieCardProps {
  item: CatalogTitle
  to?: string
}

export function MovieCard({ item, to = '/player' }: MovieCardProps) {
  return (
    <Link className="movie block" to={to} data-title={item.slug}>
      <div className="poster">
        <img loading="lazy" src={item.poster} alt={item.title} />
        <span className="progress" style={{ '--progress': `${item.progress}%` } as CSSProperties} />
      </div>
      <h3>{item.title}</h3>
      <small>{item.meta}</small>
    </Link>
  )
}
