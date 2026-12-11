import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, waitFor, fn, userEvent, within } from 'storybook/test';
import { REASONS, STORY_NOW } from './reason-fixtures';
import { ReasonList } from './reason-list';
import { makeThing } from './thing-fixtures';
import { VoteCard } from './vote-card';

const steps = [18, 27, 4, 14, 12] as const;

const meta = {
  title: 'Debates/VoteCard',
  component: VoteCard,
  args: {
    thing: makeThing(1, 'Jaffa Cake', [...steps]),
    sideA: 'Cake',
    sideB: 'Pie',
    onVote: fn(),
    onSaveReason: fn(() => Promise.resolve()),
    renderReasons: () => <ReasonList reasons={REASONS} sideA="Cake" sideB="Pie" now={STORY_NOW} />,
  },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof VoteCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Before voting, everyone's votes stay hidden; the slider picks and "Lock in" votes. */
export const NotVoted: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Jaffa Cake' })).toBeVisible();
    await expect(canvas.queryByRole('img', { name: /% Cake/ })).toBeNull();
    const slider = canvas.getByRole('slider', { name: 'Jaffa Cake: Cake or Pie?' });
    await expect(slider).toHaveAttribute('aria-valuetext', 'Not voted yet');
    // Tapping the waiting handle in the middle picks "Can't decide"; nothing is sent yet.
    await userEvent.click(slider);
    await canvas.findByRole('button', { name: "Lock in: Can't decide" });
    await expect(args.onVote).not.toHaveBeenCalled();
    await expect(canvas.queryByRole('img', { name: /% Cake/ })).toBeNull();

    // Changing their mind changes the pick; locking in votes.
    // (Keys move the handle one step, as here.)
    await fireEvent.change(slider, { target: { value: '1' } });
    await userEvent.click(await canvas.findByRole('button', { name: 'Lock in: Mostly Cake' }));
    await expect(args.onVote).toHaveBeenCalledWith('mostly_a');
  },
};

/** After voting: how everyone voted, and a box asking why. */
export const Voted: Story = {
  args: {
    thing: { ...makeThing(1, 'Jaffa Cake', [...steps], { lean: 'mostly_a' }), reasonCount: 5 },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    // The results fade in.
    await waitFor(() =>
      expect(canvas.getByRole('img', { name: '63% Cake, 37% Pie' })).toBeVisible(),
    );
    await expect(canvas.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Mostly Cake');
    await expect(canvasElement).toHaveTextContent('You said Mostly Cake. So do 26 others.');

    await userEvent.type(canvas.getByLabelText(/Why\?/), 'Sponge base.');
    await userEvent.click(canvas.getByRole('button', { name: 'Save reason' }));
    await expect(args.onSaveReason).toHaveBeenCalledWith('Sponge base.');

    await userEvent.click(canvas.getByRole('button', { name: /What others said/ }));
    await expect(canvas.getAllByRole('listitem').length).toBeGreaterThan(0);
  },
};
