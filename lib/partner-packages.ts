import type { Tables } from "@/lib/supabase/types";

export type PartnerPackage = Tables<"partner_packages">;

/** The "current" package for a partner is the one with the highest package
 * number — e.g. Royal Caribbean's 3rd annual package supersedes their 1st
 * and 2nd, regardless of dates. */
export function currentPackage(
  packages: PartnerPackage[] | null | undefined
): PartnerPackage | null {
  if (!packages || packages.length === 0) return null;
  return packages.reduce<PartnerPackage | null>((latest, p) => {
    if (!latest || p.package_number > latest.package_number) return p;
    return latest;
  }, null);
}

/** Display name for a package — the custom label if the team has renamed
 * it (e.g. "2025/2026"), otherwise falls back to "Package #N". */
export function packageLabel(pkg: PartnerPackage): string {
  return pkg.label?.trim() || `Package #${pkg.package_number}`;
}
