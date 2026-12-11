import type { Meta, StoryObj } from '@storybook/react-vite';
import { HighlightCard } from './highlight-card';

const meta = {
  title: 'Debates/HighlightCard',
  component: HighlightCard,
  args: {
    title: 'Most Cake',
    tone: 'a',
    sideA: 'Cake',
    sideB: 'Pie',
    tally: { id: 1, name: 'Cheesecake', aVotes: 49, bVotes: 5 },
  },
  decorators: [(Story) => <div className="w-72">{Story()}</div>],
} satisfies Meta<typeof HighlightCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SideA: Story = {};

export const SideB: Story = {
  args: { title: 'Most Pie', tone: 'b', tally: { id: 2, name: 'Quiche', aVotes: 4, bVotes: 29 } },
};

export const Divisive: Story = {
  args: {
    title: 'Most divisive',
    tone: undefined,
    tally: { id: 3, name: 'Jaffa Cake', aVotes: 40, bVotes: 38 },
  },
};

export const NotEnoughVotes: Story = { args: { tally: null } };
