import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { LeanSlider } from './lean-slider';

const meta = {
  title: 'Debates/LeanSlider',
  component: LeanSlider,
  args: {
    thingName: 'Boston cream pie',
    sideA: 'Cake',
    sideB: 'Pie',
    lean: null,
    leanVotes: { definitely_a: 12, mostly_a: 14, undecided: 4, mostly_b: 6, definitely_b: 9 },
    onChange: fn(),
  },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof LeanSlider>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Not voted: tapping the waiting handle in the middle votes "Can't decide". */
export const NotVoted: Story = {
  play: async ({ canvasElement, args }) => {
    const slider = within(canvasElement).getByRole('slider');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Not voted yet');
    await userEvent.click(slider);
    await waitFor(() => expect(args.onChange).toHaveBeenCalledWith('undecided'));
  },
};

/**
 * Voted: the handle and the user's bar are marked. (Arrowing along it is covered end to end,
 * where key presses move a real slider.)
 */
export const Voted: Story = {
  args: { lean: 'definitely_b' },
  play: async ({ canvasElement }) => {
    const slider = within(canvasElement).getByRole('slider');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Definitely Pie');
    await expect(slider).toHaveValue('4');
  },
};

export const NoVotes: Story = {
  args: {
    leanVotes: { definitely_a: 0, mostly_a: 0, undecided: 0, mostly_b: 0, definitely_b: 0 },
  },
};
