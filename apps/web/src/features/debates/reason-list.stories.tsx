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

/** Each reason with who gave it, the step they chose and how long ago. */
export const Reasons: Story = {
  play: async ({ canvasElement }) => {
    const items = within(canvasElement).getAllByRole('listitem');
    await expect(items).toHaveLength(REASONS.length);
    await expect(items[0]).toHaveTextContent(/^Sam CarterMostly CakenowThe sponge says cake/);
    // Without a name on record, a reason is from "Someone".
    await expect(items[2]).toHaveTextContent(/^SomeoneDefinitely Cake5h/);
    await expect(items[4]).toHaveTextContent(/^Alex KimMostly Pie3d/);
  },
};

export const Empty: Story = { args: { reasons: [] } };
