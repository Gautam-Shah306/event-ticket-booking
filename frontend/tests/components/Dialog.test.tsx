import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Dialog } from '../../src/components/ui/Dialog';

function DialogHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open modal
      </button>
      <Dialog open={open} title="Confirm action" onClose={() => setOpen(false)}>
        <button type="button">First action</button>
        <button type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </Dialog>
    </div>
  );
}

describe('Dialog accessibility', () => {
  it('traps focus, closes on Escape, and restores focus to trigger', async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);

    const trigger = screen.getByRole('button', { name: 'Open modal' });
    trigger.focus();
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Confirm action' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    const closeBtn = screen.getByRole('button', { name: 'Close dialog' });
    const firstBtn = screen.getByRole('button', { name: 'First action' });
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });

    expect(dialog.contains(document.activeElement)).toBe(true);

    // Tab forward past last element wraps back inside dialog
    cancelBtn.focus();
    await user.tab();
    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab from first element wraps to last element inside dialog
    closeBtn.focus();
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(cancelBtn);
    expect(firstBtn).toBeInTheDocument();

    // Escape closes and restores focus to trigger
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });
});
