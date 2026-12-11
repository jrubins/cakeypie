import { createFileRoute } from '@tanstack/react-router';
import { ensureDebate, thingsQueryOptions } from '@/features/debates/queries';
import { DebatePage } from '@/pages/debate-page';

export const Route = createFileRoute('/d/$slug/')({
  loader: ({ context, params }) =>
    Promise.all([
      ensureDebate(context.queryClient, params.slug),
      context.queryClient.ensureQueryData(thingsQueryOptions(params.slug)),
    ]),
  component: DebatePage,
});
