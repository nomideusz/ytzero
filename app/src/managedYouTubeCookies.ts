import { statSync } from "node:fs";
import { join } from "node:path";
import { db } from "./db";

// Local-only binding. Restoring a different profile into the same integer
// slot must never attach the former owner's session to it.
export function managedProfileId(): number | null {
  const id = Number(process.env.YTZERO_MANAGED_COOKIE_PROFILE);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function managedCookiePath(userId: number): string {
  const root = process.env.YTZERO_MANAGED_COOKIE_DIR || "/run/yattee-bartube";
  const row = db.prepare("SELECT portable_uuid FROM users WHERE id = ? AND is_child = 0").get(userId) as { portable_uuid: string } | null;
  const uuid = row?.portable_uuid;
  if (!uuid || !/^[0-9a-f-]{36}$/i.test(uuid)) return join(root, "unavailable");
  return join(root, userId + "-" + uuid + ".txt");
}

// The publisher renews mtime every minute and swaps the inode only when
// the source changes. Expire the copy if the publisher stops running.
export function managedCookieGeneration(userId: number): number | null {
  if (userId !== managedProfileId()) return null;
  try {
    const stat = statSync(managedCookiePath(userId));
    const age = Date.now() - stat.mtimeMs;
    return stat.isFile() && stat.size > 0 && age >= -5000 && age < 180_000 ? stat.ino : null;
  } catch {
    return null;
  }
}
