import { Link } from 'react-router-dom'
import { CaptionDemo } from '../components/catalog/CaptionDemo'
import { MovieCard } from '../components/catalog/MovieCard'
import { CONTINUE_WATCHING, DISCOVER_TITLES } from '../data/mockCatalog'

export function HomePage() {
  const moodPicks = [DISCOVER_TITLES[2], DISCOVER_TITLES[3], DISCOVER_TITLES[4], DISCOVER_TITLES[5]].filter(
    (item): item is (typeof DISCOVER_TITLES)[number] => Boolean(item),
  )

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <div className="flex flex-wrap items-center gap-3">
            <span className="eyebrow">Featured tonight · Curated for you</span>
            <span className="stage-badge">Этап 2 · Демо</span>
          </div>
          <h1>
            Stories worth
            <br />
            staying up for.
          </h1>
          <div className="meta">
            <span>2017</span>
            <i className="dot" />
            <span>Sci-Fi, Drama</span>
            <i className="dot" />
            <span>2h 43m</span>
            <i className="dot" />
            <span>18+</span>
          </div>
          <p>
            A journey through memory, identity and the future. Watch with beautifully
            customizable English subtitles.
          </p>
          <div className="actions">
            <Link className="btn btn-primary" to="/library">
              ▶ &nbsp; Watch now
            </Link>
            <Link className="btn btn-ghost" to="/library">
              ＋ &nbsp; Details
            </Link>
          </div>
        </div>
        <span className="hero-note">SOFT LIQUID CINEMA · AMBIENT MOTION</span>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2>Continue watching</h2>
              <span className="stage-badge">Этап 2 · Демо</span>
            </div>
            <p>Pick up right where you left off.</p>
          </div>
          <Link className="text-link" to="/library">
            View all →
          </Link>
        </div>
        <div className="shelf">
          {CONTINUE_WATCHING.map((item) => (
            <MovieCard key={item.slug} item={item} to="/library" />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2>Picked for your mood</h2>
              <span className="stage-badge">Этап 2 · Демо</span>
            </div>
            <p>A little wonder for your next movie night.</p>
          </div>
          <Link className="text-link" to="/library">
            Explore all →
          </Link>
        </div>
        <div className="shelf">
          {moodPicks.map((item) => (
            <MovieCard key={item.slug} item={item} to="/library" />
          ))}
        </div>
      </section>

      <section className="panel grid-two">
        <div>
          <span className="eyebrow">Your subtitle space</span>
          <h2 style={{ margin: '9px 0' }}>Make every line yours.</h2>
          <p className="muted" style={{ lineHeight: 1.7 }}>
            Настройки субтитров уже работают и сохраняются на этом устройстве. Откройте
            библиотеку или плеер, чтобы смотреть реальные файлы с двойными субтитрами.
          </p>
          <Link className="btn btn-ghost" to="/settings">
            Subtitle preferences ↗
          </Link>
        </div>
        <CaptionDemo />
      </section>
    </>
  )
}
