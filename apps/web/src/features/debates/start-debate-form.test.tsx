import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { StartDebateForm } from './start-debate-form';

describe('StartDebateForm', () => {
  it('submits both trimmed sides and clears the fields', async () => {
    const onSubmit = vi.fn(async () => {});
    render(<StartDebateForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('First side'), ' Hot dog ');
    await userEvent.type(screen.getByLabelText('Second side'), 'Sandwich');
    await userEvent.click(screen.getByRole('button', { name: 'Start debate' }));

    expect(onSubmit).toHaveBeenCalledWith({ sideA: 'Hot dog', sideB: 'Sandwich' });
    expect(screen.getByLabelText('First side')).toHaveValue('');
  });

  it('refuses the same side twice', async () => {
    const onSubmit = vi.fn(async () => {});
    render(<StartDebateForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('First side'), 'Pie');
    await userEvent.type(screen.getByLabelText('Second side'), 'pie');
    await userEvent.click(screen.getByRole('button', { name: 'Start debate' }));

    expect(await screen.findByText('Pick two different sides')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
