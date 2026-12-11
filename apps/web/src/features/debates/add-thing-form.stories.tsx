import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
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

/** Picking a side with no name shows the shared schema's validation message. */
export const ValidationError: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'It’s Cake' }));
    await expect(await canvas.findByText('Name is required')).toBeInTheDocument();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};
