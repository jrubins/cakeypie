import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { LeanButtons } from './lean-buttons';

const meta = {
  title: 'Debates/LeanButtons',
  component: LeanButtons,
  args: { thingName: 'Jaffa Cake', sideA: 'Cake', sideB: 'Pie', lean: null, onVote: fn() },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof LeanButtons>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Before voting: the sure votes are filled in, and pressing one votes. */
export const NotVoted: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Jaffa Cake: Cake or Pie?' });
    await expect(within(group).getAllByRole('button')).toHaveLength(5);
    await userEvent.click(canvas.getByRole('button', { name: 'Mostly Pie' }));
    await expect(args.onVote).toHaveBeenCalledWith('mostly_b');
  },
};

/** After voting: the vote is pressed and the rest step back, still there to change it. */
export const Voted: Story = {
  args: { lean: 'mostly_a' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Mostly Cake' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(canvas.getByRole('button', { name: "Can't decide" }));
    await expect(args.onVote).toHaveBeenCalledWith('undecided');
  },
};
