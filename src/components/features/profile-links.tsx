import { cn } from "@/lib/utils";

export type ProfileLinkFields = {
  githubUrl?: string | null;
  githubVerifiedAt?: Date | string | null;
  linkedinUrl?: string | null;
  websiteUrl?: string | null;
};

/** Host and path of a site, without https:// and a trailing slash, as its label. */
function siteLabel(url: string) {
  return url.replace(/^https:\/\//, "").replace(/\/$/, "");
}

/**
 * A person's GitHub, LinkedIn and own site. A GitHub that came from a linked GitHub account is marked as verified.
 * The URLs were normalized on save (lib/profile-links.ts), so only https links to the expected sites get here.
 */
export function ProfileLinks({ person, className }: { person: ProfileLinkFields; className?: string }) {
  const { githubUrl, githubVerifiedAt, linkedinUrl, websiteUrl } = person;
  if (!githubUrl && !linkedinUrl && !websiteUrl) return null;
  const link = "underline underline-offset-4 hover:text-spark";
  return (
    <p className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold", className)}>
      {githubUrl && (
        <span className="inline-flex items-center gap-1.5">
          <a href={githubUrl} target="_blank" rel="noopener noreferrer" className={link}>
            GitHub
          </a>
          {githubVerifiedAt && (
            <span
              className="text-xs font-semibold text-spark tabular-nums"
              title="Účet prepojený cez prihlásenie na GitHub"
            >
              ✓ overený
            </span>
          )}
        </span>
      )}
      {linkedinUrl && (
        <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className={link}>
          LinkedIn
        </a>
      )}
      {websiteUrl && (
        <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className={cn(link, "max-w-[22ch] truncate")}>
          {siteLabel(websiteUrl)}
        </a>
      )}
    </p>
  );
}
