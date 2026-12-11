import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { makeThing } from './thing-fixtures';
import { VoteReveal } from './vote-reveal';

const meta = {
  title: 'Debates/VoteReveal',
  component: VoteReveal,
  args: {
    thing: makeThing(1, 'Jaffa Cake', [18, 27, 4, 14, 12], { lean: 'mostly_a' }),
    sideA: 'Cake',
    sideB: 'Pie',
  },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof VoteReveal>;

export default meta;
type Story = StoryObj<typeof meta>;

/** How everyone voted, with the user's step picked out. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // It fades in.
    await waitFor(() =>
      expect(canvas.getByRole('img', { name: '63% Cake, 37% Pie' })).toBeVisible(),
    );
    await expect(canvas.getByText('Mostly Cake')).toHaveClass('font-semibold');
  },
};
