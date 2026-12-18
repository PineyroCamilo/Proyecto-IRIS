// Public facts that depend on an owner's decision. Nothing here may come from
// the private Control Center.
export interface SiteConfig {
  contactEmail: string | null;
  legalReviewed: boolean;
  translationsReviewed: boolean;
  foundedYear: number;
}

export const siteConfig: SiteConfig = {
  // Set an approved address to switch /contact/ from "pending" to "active".
  contactEmail: null,
  // While false, privacy, terms and accessibility show a draft notice and stay out of search.
  legalReviewed: false,
  translationsReviewed: false,
  foundedYear: 2026,
};
