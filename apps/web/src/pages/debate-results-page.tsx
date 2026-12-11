import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { SignInPrompt } from '@/components/sign-in-prompt';
import {
  LIVE_REFRESH_MS,
  debateQueryOptions,
  thingsQueryOptions,
  useVote,
} from '@/features/debates/queries';
import { ResultsList } from '@/features/debates/results-list';
import { ThingCard } from '@/features/debates/thing-card';
import { ThingReasons } from '@/features/debates/thing-reasons';
import { keptReason } from '@/features/debates/vote-queue';
import { useSignInFromHere } from '@/lib/return-to';
import { useSession } from '@/lib/session';
import { DebateHeader } from './debate-header';

const route = getRouteApi('/d/$slug/results');

/**
 * The Results tab: every thing in the debate with how its votes split, live. A thing opens
 * into its full card, where the user can see the spread and reasons, or change their vote.
 */
export function DebateResultsPage() {
  const { slug } = route.useParams();
  const { data: debate } = useSuspenseQuery({
    ...debateQueryOptions(slug),
    refetchInterval: LIVE_REFRESH_MS,
  });
  const { data: things } = useSuspenseQuery({
    ...thingsQueryOptions(slug),
    refetchInterval: LIVE_REFRESH_MS,
  });
  const vote = useVote(slug);
  const { user } = useSession();
  const signIn = useSignInFromHere();

  return (
    <div className="space-y-5">
      <DebateHeader debate={debate} />
      {user ? null : <SignInPrompt message="Sign in to vote and add things." onSignIn={signIn} />}
      {vote.error ? (
        <p role="alert" className="text-destructive text-sm">
          That didn&rsquo;t work: {vote.error.message}
        </p>
      ) : null}
      {things.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nothing to vote on yet.</p>
      ) : (
        <ResultsList
          things={things}
          sideA={debate.sideA}
          sideB={debate.sideB}
          renderThing={(thing, reasonsOpen) => (
            <ThingCard
              thing={thing}
              sideA={debate.sideA}
              sideB={debate.sideB}
              onVote={(lean) =>
                user
                  ? vote.mutate({ thingId: thing.id, lean, reason: keptReason(thing, lean) })
                  : signIn()
              }
              onSaveReason={(reason) =>
                vote.mutateAsync({ thingId: thing.id, lean: thing.myLean, reason })
              }
              renderReasons={() => (
                <ThingReasons thingId={thing.id} sideA={debate.sideA} sideB={debate.sideB} />
              )}
              reasonsOpen={reasonsOpen}
            />
          )}
        />
      )}
    </div>
  );
}
