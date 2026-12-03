import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './styles.css';
import { watchForUpdates } from './update.ts';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Home-screen install and a fast, offline-ready shell. Only in real builds so dev reloads stay fresh.
// A phone app stays open for days: switch to a newly deployed version when it comes back on screen.
if (import.meta.env.PROD) watchForUpdates();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Not fatal: the dashboard still works online.
    });
  });
}
