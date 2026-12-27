import { PageSection } from './page-section';

// * Stands in for an Entry's page until the Entry is there to show.
export function EntryPending({
  noun,
  back,
  queries,
}: {
  noun: string;
  back: { href: string; label: string };
  queries: { isPending: boolean; isError: boolean }[];
}) {
  return (
    <PageSection title={noun} back={back}>
      {queries.some(query => query.isError) ? (
        <p role="alert">The {noun} could not be loaded. Reload to try again.</p>
      ) : queries.some(query => query.isPending) ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : (
        <p role="alert">That {noun} no longer exists.</p>
      )}
    </PageSection>
  );
}
