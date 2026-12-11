import { useQuery } from '@tanstack/react-query';
import { reasonsQueryOptions } from './queries';
import { ReasonList } from './reason-list';

interface ThingReasonsProps {
  thingId: number;
  sideA: string;
  sideB: string;
}

/** Loads and lists the reasons voters gave for one thing. */
export function ThingReasons({ thingId, sideA, sideB }: ThingReasonsProps) {
  const { data, error } = useQuery(reasonsQueryOptions(thingId));
  if (error) {
    return (
      <p role="alert" className="text-destructive text-sm">
        Couldn&rsquo;t load the reasons: {error.message}
      </p>
    );
  }
  if (!data) return <p className="text-muted-foreground text-sm">Loading reasons…</p>;
  return <ReasonList reasons={data} sideA={sideA} sideB={sideB} />;
}
