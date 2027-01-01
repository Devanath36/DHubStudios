/**
 * Single personal workspace identifier used for newly created Firestore records
 * and Firebase Cloud Storage object paths when authentication is disabled.
 * Existing records created under earlier user IDs remain accessible and keep
 * their original ownerId unchanged on updates.
 */
export const PERSONAL_OWNER_ID = 'dhub-personal-workspace';
export const DEFAULT_PERSONAL_WORKSPACE_NAME = 'Personal Workspace';

const DISPLAY_NAME_KEY = 'dhub_personal_display_name';

export function loadPersonalDisplayName(): string {
  try {
    return localStorage.getItem(DISPLAY_NAME_KEY)?.trim() || 'Personal Workspace';
  } catch {
    return 'Personal Workspace';
  }
}

export function savePersonalDisplayName(name: string): string {
  const cleaned = name.trim().slice(0, 80) || 'Personal Workspace';
  try {
    localStorage.setItem(DISPLAY_NAME_KEY, cleaned);
  } catch {
    // Ignore storage quota or private browsing errors
  }
  return cleaned;
}
