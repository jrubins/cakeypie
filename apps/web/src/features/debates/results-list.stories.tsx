import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, userEvent, within } from 'storybook/test';
import { ResultsList } from './results-list';
import { makeThing } from './thing-fixtures';

const meta = {
  title: 'Debates/ResultsList',
  component: ResultsList,
  args: {
    // Newest first, as the API lists them.
    things: [
      makeThing(5, 'Trifle'),
      makeThing(4, 'Banoffee pie', [3, 3, 1, 4, 3], { lean: 'undecided' }),
      makeThing(3, 'Jaffa Cake', [18, 27, 4, 14, 12], { lean: 'mostly_a' }),
      makeThing(2, 'Pork pie', [0, 1, 0, 3, 18], { lean: 'definitely_b' }),
      makeThing(1, 'Cheesecake', [22, 5, 1, 2, 1]),
    ],
    sideA: 'Cake',
    sideB: 'Pie',
    renderThing: (thing) => <p>Full card for {thing.name}</p>,
  },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof ResultsList>;

export default meta;
type Story = StoryObj<typeof meta>;

const rowNames = (canvasElement: HTMLElement) =>
  within(within(canvasElement).getByRole('list', { name: 'Results' }))
    .getAllByRole('button')
    // Each row starts with the thing's name.
    .map((row) => row.firstElementChild?.firstElementChild?.textContent);

/** Most votes first; the order can change, and a row opens into the full card. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(rowNames(canvasElement)).toEqual([
      'Jaffa Cake',
      'Cheesecake',
      'Pork pie',
      'Banoffee pie',
      'Trifle',
    ]);

    await userEvent.click(canvas.getByRole('button', { name: 'Closest call' }));
    await expect(rowNames(canvasElement)[0]).toBe('Banoffee pie');

    const row = canvas.getByRole('button', { name: /^Pork pie/ });
    await expect(row).toHaveTextContent('you: Definitely Pie');
    await userEvent.click(row);
    await expect(row).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(canvas.getByText('Full card for Pork pie')).toBeVisible());
  },
};
