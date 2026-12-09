import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { I18nProvider } from './i18n';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/inventory.css';
import './styles/stockAdjust.css';
import './styles/searchUi.css';

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);
