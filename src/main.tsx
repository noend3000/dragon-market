import '@fontsource-variable/figtree';
import '@fontsource/gabarito/700.css';
import '@fontsource/gabarito/800.css';
import './styles/index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import { FeedbackProvider } from './components/feedback';
import { AuthProvider } from './features/auth/AuthProvider';
import { isConfigured } from './integrations/supabase/client';
import { SetupNeeded } from './pages/SetupNeeded';

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isConfigured ? (
      <QueryClientProvider client={client}>
        <FeedbackProvider><AuthProvider><BrowserRouter><App /></BrowserRouter></AuthProvider></FeedbackProvider>
      </QueryClientProvider>
    ) : <SetupNeeded />}
  </StrictMode>,
);
