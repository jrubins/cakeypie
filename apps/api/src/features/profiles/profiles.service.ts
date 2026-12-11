import type { Db } from '@app/db';
import type { SessionUser } from '@app/shared';

/** Who said what: the names shown with users' reasons. */
export function createProfilesService(db: Db) {
  const { Profile } = db.orm.public;

  return {
    /** Saves a signed-in user's name and email, as their sign-in provider gives them. */
    async remember(user: SessionUser): Promise<void> {
      const fields = { name: user.name?.trim() || null, email: user.email?.trim() || null };
      await Profile.upsert({
        create: { id: user.id, ...fields },
        update: fields,
        conflictOn: { id: user.id },
      });
    },

    /**
     * What to call each of the given users, by ID: their name, or for a signed-in reader,
     * their email without one. Emails stay hidden from anyone signed out. Users with nothing
     * to show are left out.
     */
    async names(userIds: string[], signedIn: boolean): Promise<Map<string, string>> {
      if (userIds.length === 0) return new Map();
      const rows = await Profile.where((p) => p.id.in([...new Set(userIds)]))
        .select('id', 'name', 'email')
        .all();
      return new Map(
        rows.flatMap((row) => {
          const shown = row.name ?? (signedIn ? row.email : null);
          return shown ? [[row.id, shown] as const] : [];
        }),
      );
    },
  };
}

export type ProfilesService = ReturnType<typeof createProfilesService>;
