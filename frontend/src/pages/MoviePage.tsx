import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CaptionDemo } from '../components/catalog/CaptionDemo'
import { MovieCard } from '../components/catalog/MovieCard'
import { CONTINUE_WATCHING, DISCOVER_TITLES } from '../data/mockCatalog'

export function MoviePage() {
  const [added, setAdded] = useState(false)
  const related = [CONTINUE_WATCHING[0], DISCOVER_TITLES[3], DISCOVER_TITLES[4], DISCOVER_TITLES[2]].filter(
    (item): item is (typeof DISCOVER_TITLES)[number] => Boolean(item),
  )

  return (
    <>
      <div className="detail-cover">
        <div className="detail-copy">
          <span className="eyebrow">Featured film · Editor&apos;s pick</span>
          <h1>Interstellar</h1>
          <div className="meta">
            <span>2014</span>
            <i className="dot" />
            <span>Sci-Fi, Adventure, Drama</span>
            <i className="dot" />
            <span>2h 49m</span>
            <i className="dot" />
            <span>12+</span>
          </div>
          <p>
            A team of explorers travels through a wormhole in space in an attempt to ensure
            humanity&apos;s survival. A cinematic journey best experienced with carefully
            styled English subtitles.
          </p>
          <div className="actions">
            <Link className="btn btn-primary" to="/player">
              ▶ &nbsp; Watch film
            </Link>
            <button
              type="button"
              className="btn btn-ghost add-list"
              onClick={() => setAdded((value) => !value)}
            >
              {added ? '✓ Added' : '＋   My List'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid-two section">
        <section className="panel">
          <div className="section-head">
            <h2>About the film</h2>
            <span className="rating">
              ★ 8.6 <small className="muted">(1.4M)</small>
            </span>
          </div>
          <p className="muted" style={{ lineHeight: 1.8 }}>
            When a global crop blight threatens humanity, a former pilot joins a team of
            researchers on a daring mission beyond the boundaries of our known universe.
            Карточка фильма статичная — подключение TMDB и выбор файла медиатеки появятся на этапе 2.
          </p>
          <div className="meta">
            <span>Director: Christopher Nolan</span>
            <i className="dot" />
            <span>English audio</span>
            <i className="dot" />
            <span>English CC</span>
          </div>
        </section>
        <section className="panel">
          <h2>Subtitle experience</h2>
          <p className="muted" style={{ lineHeight: 1.7, margin: '10px 0 14px' }}>
            Предпросмотр ваших текущих настроек субтитров в реальном времени.
          </p>
          <CaptionDemo />
          <Link className="text-link" to="/settings" style={{ display: 'inline-block', marginTop: 14 }}>
            Customize subtitles →
          </Link>
        </section>
      </div>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>More like this</h2>
            <p>Stories with a similar atmosphere.</p>
          </div>
          <Link to="/discover" className="text-link">
            Browse →
          </Link>
        </div>
        <div className="shelf">
          {related.map((item) => (
            <MovieCard key={item.slug} item={item} />
          ))}
        </div>
      </section>
    </>
  )
}
