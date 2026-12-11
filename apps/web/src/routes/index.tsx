import { createFileRoute } from '@tanstack/react-router';
import { debatesQueryOptions, originalDebateQueryOptions } from '@/features/debates/queries';
import { HomePage } from '@/pages/home-page';

export const Route = createFileRoute('/')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(debatesQueryOptions),
      context.queryClient.ensureQueryData(originalDebateQueryOptions),
    ]),
  component: HomePage,
});
