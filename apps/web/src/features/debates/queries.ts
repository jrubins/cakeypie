import {
  DebateSchema,
  ORIGINAL_DEBATE,
  StatsSchema,
  ThingSchema,
  type CreateDebate,
  type CreateThing,
  type Side,
  type Thing,
  debateSlug,
} from '@app/shared';
import { queryOptions, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { notFound } from '@tanstack/react-router';
import { ApiRequestError, apiRequest } from '@/lib/api';

export const debatesQueryOptions = queryOptions({
  queryKey: ['debates'],
  queryFn: () => apiRequest('/debates', DebateSchema.array()),
});

export const debateQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ['debates', slug],
    queryFn: () => apiRequest(`/debates/${encodeURIComponent(slug)}`, DebateSchema),
  });

/**
 * The original Cake or Pie debate. Loaded on its own because the debates list is capped and
 * ranked, so it may not include the original.
 */
export const originalDebateQueryOptions = debateQueryOptions(
  debateSlug(ORIGINAL_DEBATE.sideA, ORIGINAL_DEBATE.sideB),
);

export const thingsQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ['debates', slug, 'things'],
    queryFn: () => apiRequest(`/debates/${encodeURIComponent(slug)}/things`, ThingSchema.array()),
  });

export const statsQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ['debates', slug, 'stats'],
    queryFn: () => apiRequest(`/debates/${encodeURIComponent(slug)}/stats`, StatsSchema),
  });

export function useStartDebate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDebate) =>
      apiRequest('/debates', DebateSchema, { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: (debate) => {
      queryClient.setQueryData(debateQueryOptions(debate.slug).queryKey, debate);
      return queryClient.invalidateQueries({ queryKey: debatesQueryOptions.queryKey, exact: true });
    },
  });
}

/** Puts the API's copy of a thing into the debate's list, then refreshes the counts. */
function afterVote(queryClient: QueryClient, slug: string, thing: Thing) {
  queryClient.setQueryData(thingsQueryOptions(slug).queryKey, (things) =>
    things?.some((t) => t.id === thing.id)
      ? things.map((t) => (t.id === thing.id ? thing : t))
      : [thing, ...(things ?? [])],
  );
  // The debate, its stats and the debates list all show counts this vote changed.
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: debatesQueryOptions.queryKey, exact: true }),
    queryClient.invalidateQueries({ queryKey: debateQueryOptions(slug).queryKey, exact: true }),
    queryClient.invalidateQueries({ queryKey: statsQueryOptions(slug).queryKey }),
  ]);
}

export function useAddThing(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateThing) =>
      apiRequest(`/debates/${encodeURIComponent(slug)}/things`, ThingSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: (thing) => afterVote(queryClient, slug, thing),
  });
}

/** Casts, changes or (with `side: null`) withdraws the signed-in user's vote. */
export function useVote(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ thingId, side }: { thingId: number; side: Side | null }) =>
      side
        ? apiRequest(`/things/${thingId}/vote`, ThingSchema, {
            method: 'PUT',
            body: JSON.stringify({ side }),
          })
        : apiRequest(`/things/${thingId}/vote`, ThingSchema, { method: 'DELETE' }),
    onSuccess: (thing) => afterVote(queryClient, slug, thing),
  });
}

/**
 * Loads a debate for a route: a debate that doesn't exist becomes the router's not-found
 * page rather than an error.
 */
export async function ensureDebate(queryClient: QueryClient, slug: string) {
  try {
    return await queryClient.ensureQueryData(debateQueryOptions(slug));
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) notFound({ throw: true });
    throw error;
  }
}
