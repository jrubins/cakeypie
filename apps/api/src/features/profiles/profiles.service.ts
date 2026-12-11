import type { Db } from '@app/db';
import type { SessionUser } from '@app/shared';

/** Who said what: the names shown with users' reasons. */
export function createProfilesService(db: Db) {
  const { Profile } = db.orm.public;

  return {
    /**
     * Saves the name to show for a signed-in user: their full name, or their email without
     * one. A user with neither keeps whatever name they had (if any).
     */
    async remember(user: SessionUser): Promise<void> {
      const name = user.name?.trim() || user.email?.trim();
      if (!name) return;
      await Profile.upsert({ create: { id: user.id, name }, update: { name }, conflictOn: { id: user.id } });
    },

    /** The names of the given users, by ID; users without a profile are left out. */
    async names(userIds: string[]): Promise<Map<string, string>> {
      if (userIds.length === 0) return new Map();
      const rows = await Profile.where((p) => p.id.in([...new Set(userIds)]))
        .select('id', 'name')
        .all();
      return new Map(rows.map((row) => [row.id, row.name]));
    },
  };
}

export type ProfilesService = ReturnType<typeof createProfilesService>;
