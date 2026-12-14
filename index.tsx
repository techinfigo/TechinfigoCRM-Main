
import React from 'react';
import ReactDOM from 'react-dom/client';
import './services/pdf.ts'; // I6: bundle html2pdf (sets window.html2pdf) — replaces the cdnjs script
import { AuthGate } from './components/AuthGate.tsx';
import { initI18n } from './i18n.ts';
import { ErrorBoundary } from './components/common/ErrorBoundary.tsx';
import { DateRangeProvider } from './contexts/DateRangeContext.tsx';
import { registerServiceWorker } from './services/phoneAlerts.ts';

// Makes the CRM installable as a phone app and lets it receive enquiry alerts.
registerServiceWorker();

// Android/Chrome: keep the "install app" offer so we can show our own button.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as unknown as { __installPrompt?: Event }).__installPrompt = e;
  window.dispatchEvent(new Event('crm-install-available'));
});

async function main() {
  // Wait for translations to load before rendering the app
  await initI18n();

  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error("Could not find root element to mount to. Ensure an element with id='root' exists in your HTML.");
  }

  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        <DateRangeProvider>
          <AuthGate />
        </DateRangeProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
}

main().catch(err => {
  console.error("Failed to start the application:", err);
  const rootElement = document.getElementById('root');
  if (rootElement) {
      rootElement.innerHTML = `<div style="padding: 2rem; text-align: center; font-family: sans-serif; color: #b91c1c;"><h2>Application failed to start</h2><p>${err.message}</p></div>`;
  }
});
