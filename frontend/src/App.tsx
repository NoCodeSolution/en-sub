import { Navigate, Route, Routes } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { PlayerPage } from './pages/PlayerPage'

function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="app-header sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-baseline gap-3">
            <span className="text-lg font-bold tracking-tight text-foreground">
              EnSub
            </span>
            <span className="hidden text-sm text-muted-foreground sm:inline">
              Кинотеатр с интерактивными субтитрами
            </span>
          </div>
          <Badge variant="outline" className="font-normal text-muted-foreground">
            Этап 1
          </Badge>
        </div>
      </header>
      <main className="flex-1 px-4 py-5 sm:px-6">
        <Routes>
          <Route path="/" element={<Navigate to="/player" replace />} />
          <Route path="/player" element={<PlayerPage />} />
          <Route path="*" element={<Navigate to="/player" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
