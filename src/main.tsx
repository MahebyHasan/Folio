import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { ConfirmProvider } from './components/Confirm';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  readStored,
  removeLegacyDemoData,
  validateSettings,
} from './storage';

// Clear the old demo's sample data before anything reads storage.
removeLegacyDemoData();
// Apply the saved theme before the first paint, so dark mode does not flash light.
document.documentElement.dataset.theme = readStored(
  STORAGE_KEYS.settings,
  DEFAULT_SETTINGS,
  validateSettings
).theme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ConfirmProvider>
        <App />
      </ConfirmProvider>
    </ErrorBoundary>
  </StrictMode>
);
