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
  resolveTheme,
  validateSettings,
} from './storage';

// Clear the old demo's sample data before anything reads storage.
removeLegacyDemoData();
// Apply the saved theme before the first paint, so neither dark mode nor a system-dark preference
// flashes light. "system" is resolved here as well, for the same reason.
const savedSettings = readStored(STORAGE_KEYS.settings, DEFAULT_SETTINGS, validateSettings);
const effectiveTheme = resolveTheme(
  savedSettings.theme,
  window.matchMedia('(prefers-color-scheme: dark)').matches
);
document.documentElement.dataset.theme = effectiveTheme;
document.documentElement.style.colorScheme = effectiveTheme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ConfirmProvider>
        <App />
      </ConfirmProvider>
    </ErrorBoundary>
  </StrictMode>
);
