import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ThingCard } from './thing-card';

const thing = {
  id: 1,
  debateId: 1,
  name: 'Boston cream pie',
  createdAt: '2026-12-11T12:00:00.000Z',
  aVotes: 26,
  bVotes: 15,
  myVote: null,
};

const meta = {
  title: 'Debates/ThingCard',
  component: ThingCard,
  args: { thing, sideA: 'Cake', sideB: 'Pie', onVote: fn() },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof ThingCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NotVoted: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Cake 26 votes' }));
    await expect(args.onVote).toHaveBeenCalledWith('a');
  },
};

/** After voting: the vote's button is pressed, and the card says how many agree. */
export const VotedWithMajority: Story = {
  args: { thing: { ...thing, myVote: 'a' } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(
        (_, element) =>
          element?.tagName === 'P' && element.textContent === 'You said Cake. So do 63% of people.',
      ),
    ).toBeInTheDocument();
    const cake = canvas.getByRole('button', { name: 'Cake 26 votes' });
    await expect(cake).toHaveAttribute('aria-pressed', 'true');
    // Pressing the vote again takes it back.
    await userEvent.click(cake);
    await expect(args.onVote).toHaveBeenCalledWith(null);
  },
};

export const VotedWithMinority: Story = { args: { thing: { ...thing, myVote: 'b' } } };

export const NoVotes: Story = { args: { thing: { ...thing, aVotes: 0, bVotes: 0 } } };

export const LongNames: Story = {
  args: {
    thing: { ...thing, name: 'A very long name for a dessert that people cannot agree about' },
    sideA: 'Open sandwich',
    sideB: 'Pizza',
  },
};
