import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AddThingForm } from './add-thing-form';

describe('AddThingForm', () => {
  it('submits the trimmed name with the step picked on the slider, then clears the form', async () => {
    const onSubmit = vi.fn(async () => {});
    render(<AddThingForm sideA="Cake" sideB="Pie" onSubmit={onSubmit} />);

    const input = screen.getByLabelText('Add something: is it Cake or Pie?');
    await userEvent.type(input, '  Pop-Tart  ');
    const slider = screen.getByRole('slider', { name: 'Pop-Tart: Cake or Pie?' });
    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: '3' } });
    fireEvent.pointerUp(slider);
    await userEvent.click(screen.getByRole('button', { name: 'Add as Mostly Pie' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Pop-Tart', lean: 'mostly_b' });
    expect(input).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Add without voting' })).toBeInTheDocument();
  });

  it('adds without a vote when the slider is left alone, on Enter too', async () => {
    const onSubmit = vi.fn(async () => {});
    render(<AddThingForm sideA="Cake" sideB="Pie" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByRole('textbox'), 'Quiche{Enter}');

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Quiche', lean: null });
  });

  it('shows a validation error and does not submit an empty name', async () => {
    const onSubmit = vi.fn(async () => {});
    render(<AddThingForm sideA="Cake" sideB="Pie" onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Add without voting' }));

    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
