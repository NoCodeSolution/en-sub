import { Navigate, Route, Routes } from 'react-router-dom'
import { PlayerPage } from './pages/PlayerPage'

function App() {
  return (
    <>
      <header className="app-header">
        <div className="app-header__brand">
          <span className="app-header__logo">EnSub</span>
          <span className="app-header__tagline">
            Кинотеатр с интерактивными субтитрами
          </span>
        </div>
      </header>
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Navigate to="/player" replace />} />
          <Route path="/player" element={<PlayerPage />} />
          <Route path="*" element={<Navigate to="/player" replace />} />
        </Routes>
      </main>
    </>
  )
}

export default App
