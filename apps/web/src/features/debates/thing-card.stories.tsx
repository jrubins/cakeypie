import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ThingCard } from './thing-card';

const thing = {
  id: 1,
  debateId: 1,
  name: 'Boston cream pie',
  createdAt: '2026-12-11T12:00:00.000Z',
  aVotes: 26,
  bVotes: 15,
  myVote: null,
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
  args: { thing, sideA: 'Cake', sideB: 'Pie', onVote: fn() },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof ThingCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NotVoted: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Cake 26 votes' }));
    await expect(args.onVote).toHaveBeenCalledWith('a');
  },
};

/** After voting: the vote's button is pressed, and the card says how many agree. */
export const VotedWithMajority: Story = {
  args: { thing: { ...thing, myVote: 'a' } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(
        (_, element) =>
          element?.tagName === 'P' && element.textContent === 'You said Cake. So do 63% of people.',
      ),
    ).toBeInTheDocument();
    const cake = canvas.getByRole('button', { name: 'Cake 26 votes' });
    await expect(cake).toHaveAttribute('aria-pressed', 'true');
    // Pressing the vote again takes it back.
    await userEvent.click(cake);
    await expect(args.onVote).toHaveBeenCalledWith(null);
  },
};

export const VotedWithMinority: Story = { args: { thing: { ...thing, myVote: 'b' } } };

export const NoVotes: Story = { args: { thing: { ...thing, aVotes: 0, bVotes: 0 } } };

export const LongNames: Story = {
  args: {
    thing: { ...thing, name: 'A very long name for a dessert that people cannot agree about' },
    sideA: 'Open sandwich',
    sideB: 'Pizza',
  },
};

/** With a picture above the vote buttons, credited to the page it came from. */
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
