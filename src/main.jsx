import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ConfigProvider } from './context/ConfigContext';
import { initTapFeedback } from './utils/tapFeedback';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

document.body.classList.remove('app-booting');
initTapFeedback();

createRoot(rootElement).render(
  <StrictMode>
    <ConfigProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ConfigProvider>
  </StrictMode>,
);