import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useThemeSync } from './hooks/useThemeSync';
import { warmUpBot } from './lib/botClient';
import { sound } from './lib/sound';
import { CustomizePage } from './pages/CustomizePage';
import { GamePage } from './pages/GamePage';
import { HomePage } from './pages/HomePage';
import { LearnPage } from './pages/LearnPage';
import { OpeningPage } from './pages/OpeningPage';
import { PlayPage } from './pages/PlayPage';
import { PuzzlesPage } from './pages/PuzzlesPage';
import { TacticPage } from './pages/TacticPage';

export default function App() {
  const { effectiveMode } = useThemeSync();

  useEffect(() => {
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    warmUpBot();
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  return (
    <Routes>
      <Route element={<AppShell effectiveMode={effectiveMode} />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/play" element={<PlayPage />} />
        <Route path="/game" element={<GamePage />} />
        <Route path="/puzzles" element={<PuzzlesPage />} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/learn/openings/:id" element={<OpeningPage />} />
        <Route path="/learn/tactics/:id" element={<TacticPage />} />
        <Route path="/customize" element={<CustomizePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
