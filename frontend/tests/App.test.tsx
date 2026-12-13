import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../src/App';

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('redirects signed-out visitors to the sign in page', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });
});
