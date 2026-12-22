import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useAccountSync } from './hooks/useAccountSync';
import { useThemeSync } from './hooks/useThemeSync';
import { warmUpBot } from './lib/botClient';
import { sound } from './lib/sound';
import { AnalysisPage } from './pages/AnalysisPage';
import { CustomizePage } from './pages/CustomizePage';
import { DashboardPage } from './pages/DashboardPage';
import { GamePage } from './pages/GamePage';
import { HomePage } from './pages/HomePage';
import { LearnPage } from './pages/LearnPage';
import { OnlinePage } from './pages/OnlinePage';
import { OpeningPage } from './pages/OpeningPage';
import { PlayPage } from './pages/PlayPage';
import { ProfilePage } from './pages/ProfilePage';
import { PuzzlesPage } from './pages/PuzzlesPage';
import { TacticPage } from './pages/TacticPage';
import { useAuth } from './store/useAuth';

export default function App() {
  const { effectiveMode } = useThemeSync();
  useAccountSync();

  useEffect(() => {
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    warmUpBot();
    void useAuth.getState().init();
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  return (
    <Routes>
      <Route element={<AppShell effectiveMode={effectiveMode} />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/play" element={<PlayPage />} />
        <Route path="/game" element={<GamePage />} />
        <Route path="/online" element={<OnlinePage />} />
        <Route path="/puzzles" element={<PuzzlesPage />} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/learn/openings/:id" element={<OpeningPage />} />
        <Route path="/learn/tactics/:id" element={<TacticPage />} />
        <Route path="/analysis" element={<AnalysisPage />} />
        <Route path="/analysis/:id" element={<AnalysisPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/customize" element={<CustomizePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
