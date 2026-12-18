/** The Toolyconvert logo: four rounded squares in the brand colours (same as toolyconvert.com and Studio). */
export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect x="4" y="4" width="26" height="26" rx="7" fill="#1d9e75" />
      <rect x="34" y="4" width="26" height="26" rx="7" fill="#d85a30" />
      <rect x="4" y="34" width="26" height="26" rx="7" fill="#ba7517" />
      <rect x="34" y="34" width="26" height="26" rx="7" fill="#7f77dd" />
    </svg>
  );
}

export const PARENT_SITE = { name: "Toolyconvert", url: "https://www.toolyconvert.com" };
export const STUDIO_URL = "https://www.studio.toolyconvert.com";
export const CONTACT_EMAIL = "support@toolyconvert.com";
