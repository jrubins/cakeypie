import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, fn, userEvent, within } from 'storybook/test';
import { AddThingForm } from './add-thing-form';

const meta = {
  title: 'Debates/AddThingForm',
  component: AddThingForm,
  args: { sideA: 'Cake', sideB: 'Pie', onSubmit: fn(async () => {}) },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof AddThingForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const OtherDebate: Story = { args: { sideA: 'Hot dog', sideB: 'Sandwich' } };

/** Picking a step on the slider changes the button to add it with that vote. */
export const Picked: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole('textbox'), 'Pop-Tart');
    const slider = canvas.getByRole('slider', { name: 'Pop-Tart: Cake or Pie?' });
    await fireEvent.pointerDown(slider);
    await fireEvent.change(slider, { target: { value: '0' } });
    await fireEvent.pointerUp(slider);
    await userEvent.click(await canvas.findByRole('button', { name: 'Add as Definitely Cake' }));
    await expect(args.onSubmit).toHaveBeenCalledWith({ name: 'Pop-Tart', lean: 'definitely_a' });
  },
};

/** Adding with no name shows the shared schema's validation message. */
export const ValidationError: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Add without voting' }));
    await expect(await canvas.findByText('Name is required')).toBeInTheDocument();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};
