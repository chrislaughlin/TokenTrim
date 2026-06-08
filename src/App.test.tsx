import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('shows cleaned output and updates savings for pasted text', async () => {
    render(<App />);

    const input = screen.getByLabelText('Raw log input');
    expect((input as HTMLTextAreaElement).value).toContain('npm run test');

    fireEvent.change(input, {
      target: {
        value: '❯ npm test\n2026-06-08 19:10:10 Running...\nError: boom'
      }
    });

    const preview = screen.getByLabelText('Cleaned output preview');

    await waitFor(() => {
      expect(preview.textContent).toContain('boom');
      expect(preview.textContent).not.toContain('2026-06-08 19:10:10');
    });

    expect(screen.getByRole('button', { name: /copy cleaned output/i })).toBeInTheDocument();
    expect(screen.getByText(/score/i)).toBeInTheDocument();
  });
});
