import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { MostVotedChart } from './most-voted-chart';

const meta = {
  title: 'Debates/MostVotedChart',
  component: MostVotedChart,
  args: {
    sideA: 'Cake',
    sideB: 'Pie',
    tallies: [
      { id: 1, name: 'Jaffa Cake', aVotes: 40, bVotes: 38 },
      { id: 2, name: 'Cheesecake', aVotes: 49, bVotes: 5 },
      { id: 3, name: 'Boston cream pie', aVotes: 26, bVotes: 15 },
      { id: 4, name: 'Quiche', aVotes: 4, bVotes: 29 },
      { id: 5, name: 'Moon pie', aVotes: 12, bVotes: 9 },
    ],
  },
} satisfies Meta<typeof MostVotedChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithData: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('img', {
        name: 'Share of votes for Cake and Pie, for the most-voted things',
      }),
    ).toBeInTheDocument();
  },
};

/** Arrowing to a thing shows its split, its votes and the user's own vote. */
export const Tooltip: Story = {
  args: { myLeans: new Map([[1, 'mostly_a' as const]]) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const chart = canvas.getByRole('img', {
      name: 'Share of votes for Cake and Pie, for the most-voted things',
    });
    chart.focus();
    await userEvent.keyboard('{Home}');
    // The body is presentation (inert): the tooltip's own label is what's announced.
    await waitFor(() =>
      expect(canvasElement.querySelector('.ts-chart-tooltip__body')).toHaveTextContent(
        /^Jaffa Cake.*78 votes · you said Mostly Cake$/,
      ),
    );
  },
};

export const OneThing: Story = {
  args: { tallies: [{ id: 1, name: 'Pop-Tart', aVotes: 3, bVotes: 1 }] },
};

export const Empty: Story = { args: { tallies: [] } };
