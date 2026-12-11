import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { makeThing } from './thing-fixtures';
import { VoteSummary } from './vote-summary';

const meta = {
  title: 'Debates/VoteSummary',
  component: VoteSummary,
  args: { thing: makeThing(1, 'Jaffa Cake', [18, 27, 4, 14, 12]), sideA: 'Cake', sideB: 'Pie' },
  decorators: [(Story) => <p className="text-muted-foreground text-sm">{Story()}</p>],
} satisfies Meta<typeof VoteSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NotVoted: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent('75 votes: 63% lean Cake. Where do you stand?');
  },
};

export const Voted: Story = {
  args: { thing: makeThing(1, 'Jaffa Cake', [18, 27, 4, 14, 12], { lean: 'mostly_a' }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Mostly Cake')).toBeVisible();
    await expect(canvasElement).toHaveTextContent('So do 26 others. Overall, 63% lean Cake.');
  },
};
