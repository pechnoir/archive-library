import { createRoot } from 'react-dom/client';
import '@fontsource/michroma';
import '@fontsource-variable/geist';
import './styles.css';
import { App } from './App';
import { loadState } from './store';

void loadState().then(() => createRoot(document.getElementById('root')!).render(<App />));
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js');
