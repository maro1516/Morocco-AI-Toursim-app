import type { UserRole } from '../types';
import type { Key } from './i18n';

/** Translated name of a profile type, shown next to the avatar in the top bar. */
export const roleKey = (role: UserRole | undefined): Key => `role.${role ?? 'user'}` as Key;
