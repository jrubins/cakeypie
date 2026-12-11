import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { SplitBar } from './split-bar';

const meta = {
  title: 'Debates/SplitBar',
  component: SplitBar,
  args: { aVotes: 26, bVotes: 15, sideA: 'Cake', sideB: 'Pie' },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof SplitBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('img', { name: '63% Cake, 37% Pie' }),
    ).toBeVisible();
  },
};

/** With each side's share written above it. */
export const Labelled: Story = {
  args: { labelled: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('63% Cake')).toBeVisible();
  },
};

/** Nobody has picked a side yet: an empty track. */
export const NoSides: Story = {
  args: { aVotes: 0, bVotes: 0, labelled: true },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('img', { name: 'No sides picked yet' }),
    ).toBeVisible();
  },
};
