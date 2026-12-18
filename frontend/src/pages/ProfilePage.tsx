import { useToast } from '@/components/ui/toast-context'

export function ProfilePage() {
  const { notify } = useToast()

  return (
    <>
      <div className="page-title">
        <div>
          <span className="eyebrow">Your cinema identity</span>
          <h1>Profile</h1>
          <p>A little snapshot of your viewing world.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="tag">Этап 3 · Аккаунты</span>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => notify('Редактирование профиля и аккаунты появятся на этапе 3')}
          >
            ✎ &nbsp; Edit profile
          </button>
        </div>
      </div>

      <div className="grid-two">
        <section className="panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 22 }}>
            <div className="avatar" style={{ width: 70, height: 70, fontSize: 24 }}>
              M
            </div>
            <div>
              <h2>Maksim</h2>
              <p className="muted" style={{ margin: '5px 0 0' }}>
                Personal cinema space · Free
              </p>
            </div>
          </div>
          <div className="grid-three">
            <div className="stat">
              <span>Titles watched</span>
              <strong>127</strong>
            </div>
            <div className="stat">
              <span>Watch time</span>
              <strong>420h</strong>
            </div>
            <div className="stat">
              <span>Avg. rating</span>
              <strong>8.9</strong>
            </div>
          </div>
          <div className="form-row">
            <label htmlFor="profileDisplayName">Display name</label>
            <input id="profileDisplayName" className="control" defaultValue="Maksim" disabled title="Этап 3" />
          </div>
          <div className="form-row">
            <label htmlFor="profileSubtitleLang">Subtitle language</label>
            <select id="profileSubtitleLang" className="control" disabled title="Этап 3">
              <option>English</option>
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="profileUiLang">Interface language</label>
            <select id="profileUiLang" className="control" defaultValue="Русский" disabled title="Этап 3">
              <option>English</option>
              <option>Русский</option>
            </select>
          </div>
        </section>

        <section className="panel">
          <h2>Your viewing rhythm</h2>
          <p className="muted" style={{ fontSize: 12, margin: '7px 0 20px' }}>
            Статистика просмотров и личный словарь появятся на этапах 3–4.
          </p>
          <div className="stat" style={{ marginBottom: 12 }}>
            <span>This week</span>
            <strong>4h 25m</strong>
            <small className="muted">Time with English subtitles</small>
          </div>
          <div className="stat" style={{ marginBottom: 12 }}>
            <span>Most watched genre</span>
            <strong style={{ fontSize: 20 }}>Sci-Fi</strong>
            <small className="muted">12 titles in your history</small>
          </div>
          <div className="stat">
            <span>Subtitle style</span>
            <strong style={{ fontSize: 20 }}>DM Sans · 24px</strong>
            <small className="muted">Soft dark background</small>
          </div>
        </section>
      </div>
    </>
  )
}
