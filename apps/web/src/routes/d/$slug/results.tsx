import { createFileRoute } from '@tanstack/react-router';
import { ensureDebateWith, thingsQueryOptions } from '@/features/debates/queries';
import { DebateResultsPage } from '@/pages/debate-results-page';

export const Route = createFileRoute('/d/$slug/results')({
  loader: ({ context, params }) =>
    ensureDebateWith(
      context.queryClient,
      params.slug,
      context.queryClient.ensureQueryData(thingsQueryOptions(params.slug)),
    ),
  component: DebateResultsPage,
});
