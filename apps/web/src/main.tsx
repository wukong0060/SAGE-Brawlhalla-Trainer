import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './App';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element.');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline shell only (ADR 0010): registered in production builds on http(s),
// never in the dev server and quietly skipped where service workers are absent.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const http = window.location.protocol === 'https:' || window.location.protocol === 'http:';
  if (http) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
        // The app runs the same without the offline shell.
      });
    });
  }
}
