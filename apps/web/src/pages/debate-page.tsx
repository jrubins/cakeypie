import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { AddThingForm } from '@/features/debates/add-thing-form';
import {
  debateQueryOptions,
  thingsQueryOptions,
  useAddThing,
  useVote,
} from '@/features/debates/queries';
import { ThingCard } from '@/features/debates/thing-card';
import { DebateHeader } from './debate-header';

const route = getRouteApi('/d/$slug/');

export function DebatePage() {
  const { slug } = route.useParams();
  const { data: debate } = useSuspenseQuery(debateQueryOptions(slug));
  const { data: things } = useSuspenseQuery(thingsQueryOptions(slug));
  const addThing = useAddThing(slug);
  const vote = useVote(slug);
  const failure = addThing.error ?? vote.error;

  return (
    <div className="space-y-6">
      <DebateHeader debate={debate} />
      <AddThingForm
        sideA={debate.sideA}
        sideB={debate.sideB}
        onSubmit={(values) => addThing.mutateAsync(values)}
      />
      {failure ? (
        <p role="alert" className="text-destructive text-sm">
          That didn&rsquo;t work: {failure.message}
        </p>
      ) : null}
      {things.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nothing to vote on yet. Add the first thing above.
        </p>
      ) : (
        <section aria-label="Things to vote on" className="space-y-3">
          {things.map((thing) => (
            <ThingCard
              key={thing.id}
              thing={thing}
              sideA={debate.sideA}
              sideB={debate.sideB}
              disabled={vote.isPending && vote.variables.thingId === thing.id}
              onVote={(side) => vote.mutate({ thingId: thing.id, side })}
            />
          ))}
        </section>
      )}
    </div>
  );
}
