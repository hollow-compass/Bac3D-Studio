import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { enregistrerServiceWorker } from './pwa';
import { initLang } from './lib/i18n';

initLang();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);

enregistrerServiceWorker();
