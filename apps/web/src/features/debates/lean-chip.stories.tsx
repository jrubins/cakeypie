import type { Meta, StoryObj } from '@storybook/react-vite';
import { LEANS } from '@app/shared';
import { expect, within } from 'storybook/test';
import { LeanChip } from './lean-chip';

const meta = {
  title: 'Debates/LeanChip',
  component: LeanChip,
  args: { lean: 'mostly_a', sideA: 'Cake', sideB: 'Pie' },
} satisfies Meta<typeof LeanChip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every step of the slider, coloured by its side. */
export const AllSteps: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      {LEANS.map((lean) => (
        <LeanChip key={lean} {...args} lean={lean} />
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Definitely Cake')).toBeVisible();
    await expect(canvas.getByText("Can't decide")).toBeVisible();
    await expect(canvas.getByText('Definitely Pie')).toBeVisible();
  },
};
