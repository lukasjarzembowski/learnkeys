/**
 * The app shell: a very small "router" that picks a screen from the part of the
 * address after "#", e.g. #/session or #/settings.
 */
import { useEffect, useState } from 'preact/hooks';
import { CheckScreen } from './check';
import { Home } from './home';
import { SessionScreen } from './session';
import { SettingsScreen } from './settings';
import { StatsScreen } from './stats';
import { getSaveError, useProgress } from './store';

function useRoute(): string {
  const [route, setRoute] = useState(location.hash.replace(/^#/, '') || '/');
  useEffect(() => {
    const on = () => setRoute(location.hash.replace(/^#/, '') || '/');
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function App() {
  const route = useRoute();
  useProgress();
  const error = getSaveError();
  let screen;
  if (route.startsWith('/session')) screen = <SessionScreen />;
  else if (route.startsWith('/settings')) screen = <SettingsScreen />;
  else if (route.startsWith('/stats')) screen = <StatsScreen />;
  else if (route.startsWith('/check')) screen = <CheckScreen />;
  else screen = <Home />;
  return (
    <div class="app">
      {error && <div class="banner error">{error}</div>}
      {screen}
    </div>
  );
}
