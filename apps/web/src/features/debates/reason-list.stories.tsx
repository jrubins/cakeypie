import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ReasonList } from './reason-list';
import { REASONS, STORY_NOW } from './reason-fixtures';

const meta = {
  title: 'Debates/ReasonList',
  component: ReasonList,
  args: { reasons: REASONS, sideA: 'Cake', sideB: 'Pie', now: STORY_NOW },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof ReasonList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each reason with the step its voter chose and how long ago, never who gave it. */
export const Reasons: Story = {
  play: async ({ canvasElement }) => {
    const items = within(canvasElement).getAllByRole('listitem');
    await expect(items).toHaveLength(REASONS.length);
    await expect(items[0]).toHaveTextContent(/^Mostly CakeThe sponge says cake.*now$/);
    await expect(items[4]).toHaveTextContent(/^Mostly Pie.*3d$/);
  },
};

export const Empty: Story = { args: { reasons: [] } };
