import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { tratarSessaoExpirada } from './api/hooks';
import { App } from './App';
import './index.css';

const queryClient: QueryClient = new QueryClient({
  // Qualquer 401 (sessão expirou) leva de volta ao login.
  queryCache: new QueryCache({
    onError: (e) => tratarSessaoExpirada(queryClient, e),
  }),
  mutationCache: new MutationCache({
    onError: (e) => tratarSessaoExpirada(queryClient, e),
  }),
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: true },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
