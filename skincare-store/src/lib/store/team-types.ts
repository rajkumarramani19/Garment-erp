export const MIN_PASSWORD = 8;

export interface TeamMember {
  id: string;
  name: string;
  phone: string;
  admin: boolean;
  /** When they asked for a new password, if they are waiting for one. */
  askedAt: number | null;
}
