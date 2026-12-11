import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AddThingForm } from './add-thing-form';

describe('AddThingForm', () => {
  it('submits the trimmed name with the side picked, then clears the field', async () => {
    const onSubmit = vi.fn(async () => {});
    render(<AddThingForm sideA="Cake" sideB="Pie" onSubmit={onSubmit} />);

    const input = screen.getByLabelText('Add something: is it Cake or Pie?');
    await userEvent.type(input, '  Pop-Tart  ');
    await userEvent.click(screen.getByRole('button', { name: 'It’s Pie' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Pop-Tart', side: 'b' });
    expect(input).toHaveValue('');
  });

  it("doesn't submit on Enter, since that picks no side", async () => {
    const onSubmit = vi.fn(async () => {});
    render(<AddThingForm sideA="Cake" sideB="Pie" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByRole('textbox'), 'Quiche{Enter}');

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows a validation error and does not submit an empty name', async () => {
    const onSubmit = vi.fn(async () => {});
    render(<AddThingForm sideA="Cake" sideB="Pie" onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'It’s Cake' }));

    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
