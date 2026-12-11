import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { makeThing } from './thing-fixtures';
import { yourTake } from './your-take';
import { YourTakeCard } from './your-take-card';

const meta = {
  title: 'Debates/YourTakeCard',
  component: YourTakeCard,
  args: {
    take: yourTake([
      makeThing(1, 'Cheesecake', [22, 5, 1, 2, 1], { lean: 'definitely_a' }),
      makeThing(2, 'Quiche', [1, 2, 0, 3, 18], { lean: 'definitely_a' }),
      makeThing(3, 'Pork pie', [0, 1, 0, 3, 18], { lean: 'mostly_b' }),
    ]),
    sideA: 'Cake',
    sideB: 'Pie',
    voteLink: (
      <a href="#vote" className="font-medium underline underline-offset-4">
        3 things left to vote on
      </a>
    ),
  },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof YourTakeCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('You agree with everyone else on 2 of 3')).toBeVisible();
    await expect(canvasElement).toHaveTextContent(
      'Your hottest take: Quiche. Only 9% of the others agree.',
    );
    await expect(canvasElement).toHaveTextContent('You lean Cake, 2 to 1.');
  },
};

/** Nothing to compare with yet. */
export const NothingToCompare: Story = {
  args: { take: yourTake([]), voteLink: undefined },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent(
      'Vote on things others have voted on to see how you compare.',
    );
  },
};
