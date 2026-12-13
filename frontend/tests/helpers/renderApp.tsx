import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../../src/App';
import { AuthProvider } from '../../src/context/AuthContext';

export function renderWithRouter(
  initialEntries: string[] = ['/'],
  fetchImpl?: typeof fetch,
): RenderResult {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider apiBaseUrl="http://127.0.0.1:4000/api" fetchImpl={fetchImpl}>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
