import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { VoteReason } from './vote-reason';

const meta = {
  title: 'Debates/VoteReason',
  component: VoteReason,
  args: { reason: null, side: 'a', ask: true, onSave: fn(() => Promise.resolve()) },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof VoteReason>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Asks why; skipping leaves a link to come back to it. */
export const Asking: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Skip' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Say why you voted that way' }));
    await userEvent.type(canvas.getByLabelText(/Why\?/), '  Pastry on top  ');
    await expect(canvas.getByText('13 / 280')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Save reason' }));
    await expect(args.onSave).toHaveBeenCalledWith('Pastry on top');
  },
};

/** Voted earlier without a reason: a link offers to add one. */
export const NotAsked: Story = {
  args: { ask: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Say why you voted that way' }));
    await expect(canvas.getByLabelText(/Why\?/)).toBeVisible();
  },
};

/** A reason that's too long can't be saved. */
export const TooLong: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByLabelText(/Why\?/);
    await userEvent.click(box);
    await userEvent.paste('x'.repeat(281));
    await expect(box).toHaveAttribute('aria-invalid', 'true');
    await expect(canvas.getByRole('button', { name: 'Save reason' })).toBeDisabled();
  },
};

/** A given reason, which the user can edit. */
export const Given: Story = {
  args: { reason: 'The sponge says cake. The custard filling makes me hesitate.', side: 'b' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Edit your reason' }));
    await expect(canvas.getByLabelText(/Why\?/)).toHaveValue(
      'The sponge says cake. The custard filling makes me hesitate.',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(canvas.getByRole('button', { name: 'Edit your reason' })).toBeVisible();
  },
};
