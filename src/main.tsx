import { createRoot } from 'react-dom/client';
import '@fontsource/michroma';
import '@fontsource-variable/geist';
import './styles.css';
import { App } from './App';
import { loadState } from './store';
import { startSync } from './sync';

// Android: „Teilen → Archive“ öffnet die App mit ?title=&text=&url=
if (/[?&](title|text|url)=/.test(location.search)) history.replaceState(null, '', `${location.pathname}${location.search}#/gemerkt/neu`);
void loadState().then(() => { createRoot(document.getElementById('root')!).render(<App />); startSync(); });
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js');
