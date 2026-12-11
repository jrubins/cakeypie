import {
  DebateSchema,
  ORIGINAL_DEBATE,
  ReasonSchema,
  StatsSchema,
  ThingSchema,
  type CreateDebate,
  type CreateThing,
  type Lean,
  type Thing,
  debateSlug,
} from '@app/shared';
import { queryOptions, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { notFound } from '@tanstack/react-router';
import { ApiRequestError, apiRequest } from '@/lib/api';

/**
 * How often a debate's pages refresh themselves while open, so other people's votes show up
 * live. TanStack Query pauses this while the browser tab is in the background.
 */
export const LIVE_REFRESH_MS = 5000;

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

/** The reasons voters gave for one thing. */
export const reasonsQueryOptions = (thingId: number) =>
  queryOptions({
    queryKey: ['things', thingId, 'reasons'],
    queryFn: () => apiRequest(`/things/${thingId}/reasons`, ReasonSchema.array()),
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

/**
 * Stops any refresh of the debate's things in flight before a vote is sent, so a refresh that
 * started before the vote can't land after it and briefly undo it.
 */
function beforeVote(queryClient: QueryClient, slug: string) {
  return queryClient.cancelQueries({ queryKey: thingsQueryOptions(slug).queryKey, exact: true });
}

/** Puts the API's copy of a thing into the debate's list, then refreshes the counts. */
function afterVote(queryClient: QueryClient, slug: string, thing: Thing) {
  queryClient.setQueryData(thingsQueryOptions(slug).queryKey, (things) =>
    things?.some((t) => t.id === thing.id)
      ? things.map((t) => (t.id === thing.id ? thing : t))
      : [thing, ...(things ?? [])],
  );
  // The debate, its stats and the debates list all show counts this vote changed, and the
  // thing's reasons may have too.
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: reasonsQueryOptions(thing.id).queryKey }),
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
    onMutate: () => beforeVote(queryClient, slug),
    onSuccess: (thing) => afterVote(queryClient, slug, thing),
  });
}

/**
 * Casts, changes or (with `lean: null`) withdraws the signed-in user's vote. A vote replaces
 * the user's reason: pass it again to keep it.
 */
export function useVote(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      thingId,
      lean,
      reason,
    }: {
      thingId: number;
      lean: Lean | null;
      reason?: string;
    }) =>
      lean
        ? apiRequest(`/things/${thingId}/vote`, ThingSchema, {
            method: 'PUT',
            body: JSON.stringify({ lean, reason }),
          })
        : apiRequest(`/things/${thingId}/vote`, ThingSchema, { method: 'DELETE' }),
    onMutate: () => beforeVote(queryClient, slug),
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

/**
 * Loads a debate for a route alongside another of its queries (already started). A missing
 * debate always becomes the not-found page, even when the other query's own 404 comes first.
 */
export async function ensureDebateWith(
  queryClient: QueryClient,
  slug: string,
  other: Promise<unknown>,
) {
  const [debate, rest] = await Promise.allSettled([ensureDebate(queryClient, slug), other]);
  if (debate.status === 'rejected') throw debate.reason;
  if (rest.status === 'rejected') throw rest.reason;
}
