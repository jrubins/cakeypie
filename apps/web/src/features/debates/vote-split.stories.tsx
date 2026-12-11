import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { VoteSplit } from './vote-split';

const meta = {
  title: 'Debates/VoteSplit',
  component: VoteSplit,
  args: { sideA: 'Cake', sideB: 'Pie', aVotes: 26, bVotes: 15 },
  decorators: [(Story) => <div className="w-80">{Story()}</div>],
} satisfies Meta<typeof VoteSplit>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Thin: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('img', { name: 'Cake 63%, Pie 37%' })).toBeInTheDocument();
  },
};

export const Labelled: Story = { args: { labelled: true } };

export const OneSided: Story = { args: { labelled: true, aVotes: 9, bVotes: 0 } };

export const NoVotes: Story = {
  args: { aVotes: 0, bVotes: 0 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('img', { name: 'No votes yet' })).toBeInTheDocument();
  },
};
