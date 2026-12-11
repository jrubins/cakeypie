import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { LiveBadge } from './live-badge';

const meta = {
  title: 'Debates/LiveBadge',
  component: LiveBadge,
  args: { voteCount: 148 },
} satisfies Meta<typeof LiveBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Live')).toBeVisible();
  },
};

/** When the count goes up (here, by a button standing in for a refresh), it says so. */
export const NewVotes: Story = {
  render: function Render(args) {
    const [count, setCount] = useState(args.voteCount);
    return (
      <div className="space-y-2">
        <LiveBadge voteCount={count} />
        <button type="button" className="text-sm underline" onClick={() => setCount((n) => n + 3)}>
          Three more votes
        </button>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Three more votes' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('3 new votes just now');
  },
};
