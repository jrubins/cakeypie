import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { REASONS, STORY_NOW } from './reason-fixtures';
import { ReasonList } from './reason-list';
import { ThingCard } from './thing-card';

const thing = {
  id: 1,
  debateId: 1,
  name: 'Boston cream pie',
  createdAt: '2026-12-11T12:00:00.000Z',
  aVotes: 26,
  bVotes: 15,
  leanVotes: { definitely_a: 12, mostly_a: 14, undecided: 4, mostly_b: 6, definitely_b: 9 },
  myVote: null,
  myLean: null,
  myReason: null,
  reasonCount: 0,
  topReasons: [],
  imageUrl: null,
  sourceUrl: null,
};

/** A slice of cake, drawn inline so the story needs no network. */
const cakeSlice = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
    <rect width="320" height="200" fill="#fbeee6"/>
    <path d="M70 150 L250 150 L250 95 L70 120 Z" fill="#f6d7a7"/>
    <path d="M70 120 L250 95 L250 80 L70 105 Z" fill="#c2185b"/>
    <path d="M70 105 L250 80 L230 60 L70 90 Z" fill="#fff6f0"/>
    <path d="M70 135 L250 118 L250 124 L70 141 Z" fill="#c2185b" opacity=".8"/>
    <circle cx="200" cy="62" r="10" fill="#d81b60"/>
  </svg>`,
)}`;

const meta = {
  title: 'Debates/ThingCard',
  component: ThingCard,
  args: {
    thing,
    sideA: 'Cake',
    sideB: 'Pie',
    onVote: fn(),
    onSaveReason: fn(() => Promise.resolve()),
    renderReasons: () => <ReasonList reasons={REASONS} sideA="Cake" sideB="Pie" now={STORY_NOW} />,
  },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof ThingCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Before voting: the handle waits in the middle, and tapping the slider votes. */
export const NotVoted: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const slider = canvas.getByRole('slider', { name: 'Boston cream pie: Cake or Pie?' });
    await expect(slider).toHaveAttribute('aria-valuetext', 'Not voted yet');
    await expect(
      canvas.getByText(
        (_, element) =>
          element?.tagName === 'P' &&
          element.textContent === '45 votes: 63% lean Cake. Where do you stand?',
      ),
    ).toBeInTheDocument();
    await userEvent.click(slider);
    await waitFor(() => expect(args.onVote).toHaveBeenCalledWith('undecided'));
  },
};

/** Right after voting: the user's step is marked, and the card asks why. */
export const Voted: Story = {
  args: { thing: { ...thing, myVote: 'a', myLean: 'mostly_a' } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(
        (_, element) =>
          element?.tagName === 'P' &&
          element.textContent === 'You said Mostly Cake. So do 13 others. Overall, 63% lean Cake.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Say why you voted that way' }));
    await userEvent.type(canvas.getByLabelText(/Why\?/), 'The sponge says cake.');
    await userEvent.click(canvas.getByRole('button', { name: 'Save reason' }));
    await expect(args.onSaveReason).toHaveBeenCalledWith('The sponge says cake.');
    await userEvent.click(canvas.getByRole('button', { name: 'Take back my vote' }));
    await expect(args.onVote).toHaveBeenCalledWith(null);
  },
};

export const VotedUndecided: Story = {
  args: { thing: { ...thing, myLean: 'undecided' } },
};

/** With the user's reason given, and everyone's reasons opened. */
export const WithReasons: Story = {
  args: {
    thing: {
      ...thing,
      myVote: 'a',
      myLean: 'mostly_a',
      myReason: 'The sponge says cake. The custard filling makes me hesitate.',
      reasonCount: REASONS.length,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Edit your reason' })).toBeVisible();
    const toggle = canvas.getByRole('button', { name: `${REASONS.length} reasons` });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText("It's literally in the name. Respect the name.")).toBeVisible();
  },
};

export const NoVotes: Story = {
  args: {
    thing: {
      ...thing,
      aVotes: 0,
      bVotes: 0,
      leanVotes: { definitely_a: 0, mostly_a: 0, undecided: 0, mostly_b: 0, definitely_b: 0 },
    },
  },
};

export const LongNames: Story = {
  args: {
    thing: { ...thing, name: 'A very long name for a dessert that people cannot agree about' },
    sideA: 'Open sandwich',
    sideB: 'Pizza',
  },
};

/** With a picture above the slider, credited to the page it came from. */
export const WithImage: Story = {
  args: {
    thing: {
      ...thing,
      name: 'Victoria sponge',
      imageUrl: cakeSlice,
      sourceUrl: 'https://www.example.com/recipes/victoria-sponge',
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('img', { name: 'Victoria sponge' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'example.com' })).toHaveAttribute(
      'href',
      'https://www.example.com/recipes/victoria-sponge',
    );
  },
};

/** A picture without a credit. */
export const WithImageNoSource: Story = {
  args: { thing: { ...thing, name: 'Victoria sponge', imageUrl: cakeSlice } },
};
