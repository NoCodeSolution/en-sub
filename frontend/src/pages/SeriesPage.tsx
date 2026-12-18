import { useState } from 'react'
import { Link } from 'react-router-dom'
import { VioletSelect } from '@/components/ui/select-control'
import { EPISODE_CATALOG, SERIES_ITEMS } from '../data/mockCatalog'

export function SeriesPage() {
  const [season, setSeason] = useState('2')
  const episodes = EPISODE_CATALOG[Number(season)] ?? EPISODE_CATALOG[2] ?? []

  return (
    <>
      <div className="page-title">
        <div>
          <span className="eyebrow">Long-form stories</span>
          <h1>Series</h1>
          <p>Find your next world to spend a little more time in.</p>
        </div>
        <span className="tag">Этап 2 · Curated series</span>
      </div>

      <section className="series-feature">
        <div
          className="series-feature__image"
          role="img"
          aria-label="A moody restaurant kitchen at night"
        />
        <div className="series-feature__copy">
          <span className="eyebrow">Featured series · Drama</span>
          <h2>The Bear</h2>
          <p>
            A gifted chef returns to Chicago to take over his family&apos;s restaurant. A
            tense, intimate story about craft, grief and the people who keep showing up.
          </p>
          <div className="series-meta">
            <span>3 seasons</span>
            <i />
            <span>30–45 min</span>
            <i />
            <span>English · B2–C1</span>
          </div>
          <Link className="btn btn-primary" to="/library">
            Continue S2 · E4 <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Continue watching</h2>
            <p>Pick up where the last episode ended.</p>
          </div>
          <Link className="text-link" to="/library">
            View all →
          </Link>
        </div>
        <div className="series-grid">
          {SERIES_ITEMS.map((show) => (
            <Link className="series-card" to="/library" key={show.title}>
              <div className={`series-card__art ${show.poster}`}>
                <span className="series-card__progress" style={{ ['--progress' as string]: `${show.progress}%` }} />
                <span className="series-card__kicker">{show.kicker}</span>
              </div>
              <div className="series-card__copy">
                <h3>{show.title}</h3>
                <p>{show.meta}</p>
                <small>{show.sub}</small>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="series-detail panel" id="seriesEpisodes">
        <div className="series-detail__intro">
          <span className="eyebrow">Episode guide</span>
          <h2>The Bear</h2>
          <p className="muted">
            Подключение сезонов из TMDB появится на этапе 2 — сейчас показан статичный пример из дизайн-прототипа.
          </p>
          <Link className="text-link" to="/player">
            Open player →
          </Link>
        </div>
        <div className="series-detail__episodes">
          <div className="episode-browser__head">
            <div>
              <h2 id="seriesSeasonLabel">Season {season}</h2>
              <p className="muted">{episodes.length} episodes</p>
            </div>
            <div className="season-control">
              <label id="seriesSeasonPickerLabel" htmlFor="seriesSeasonPicker">Season</label>
              <VioletSelect
                id="seriesSeasonPicker"
                labelId="seriesSeasonPickerLabel"
                ariaLabel="Season"
                value={season}
                options={[
                  { value: '1', label: 'Season 1' },
                  { value: '2', label: 'Season 2' },
                  { value: '3', label: 'Season 3' },
                ]}
                onChange={setSeason}
              />
            </div>
          </div>
          <div className="episode-list episode-list--compact">
            {episodes.map(([title, summary, duration], index) => (
              <Link className="episode-card" to="/player" key={title}>
                <span
                  className="episode-card__thumb"
                  style={{
                    display: 'block',
                    background: `linear-gradient(135deg, hsl(${262 + (index + 1) * 7} 20% 28%), #15151d)`,
                  }}
                >
                  <span>
                    S{season} · E{index + 1}
                  </span>
                </span>
                <span className="episode-card__text">
                  <strong>{title}</strong>
                  <small>{summary}</small>
                  <span className="episode-card__duration">{duration}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
