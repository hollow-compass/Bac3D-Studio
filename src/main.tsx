import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { enregistrerServiceWorker } from './pwa';

createRoot(document.getElementById('root')!).render(<App />);

enregistrerServiceWorker();
