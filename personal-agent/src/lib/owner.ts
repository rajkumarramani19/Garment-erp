/**
 * This app belongs to one person. Having an ERP login is not enough: the
 * signed-in email must equal OWNER_EMAIL. With OWNER_EMAIL unset, nobody gets in.
 */
export function isOwner(user: { email?: string } | null): boolean {
  const owner = process.env.OWNER_EMAIL?.trim().toLowerCase();
  return !!owner && user?.email?.toLowerCase() === owner;
}
