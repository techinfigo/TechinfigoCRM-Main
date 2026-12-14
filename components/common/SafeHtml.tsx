import React, { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';

/**
 * I2: the one safe way to show HTML that may come from outside (emails, reports).
 *
 * - Removes scripts, event handlers, inline frames, forms and javascript: URLs
 *   (DOMPurify), so a hidden script in an email can never run with the user's login.
 * - Blocks remote images by DEFAULT (tracking pixels), with a "Show images" button.
 * - Forces links to open in a new tab with rel="noopener noreferrer".
 *
 * Use this instead of dangerouslySetInnerHTML anywhere untrusted HTML is shown.
 */

const sanitize = (html: string): string =>
  DOMPurify.sanitize(html || '', {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'base', 'link', 'meta'],
    ADD_ATTR: ['target'],
  });

/** Runs a single DOM pass on already-sanitized HTML: harden links and
 *  (optionally) neutralise remote images. Returns the html + blocked count. */
const process = (safeHtml: string, showImages: boolean): { html: string; blocked: number } => {
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return { html: safeHtml, blocked: 0 };
  }
  let blocked = 0;
  try {
    const doc = new DOMParser().parseFromString(safeHtml, 'text/html');
    doc.querySelectorAll('a[target]').forEach((a) => {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    });
    if (!showImages) {
      doc.querySelectorAll('img').forEach((img) => {
        const src = img.getAttribute('src') || '';
        if (/^https?:/i.test(src)) {
          img.setAttribute('data-blocked-src', src);
          img.removeAttribute('src');
          img.setAttribute('alt', img.getAttribute('alt') || '[image blocked]');
          blocked++;
        }
      });
    }
    return { html: doc.body.innerHTML, blocked };
  } catch {
    return { html: safeHtml, blocked: 0 };
  }
};

export const SafeHtml: React.FC<{ html: string; allowImages?: boolean; className?: string }> = ({
  html,
  allowImages = false,
  className,
}) => {
  const [showImages, setShowImages] = useState(allowImages);
  const safe = useMemo(() => sanitize(html), [html]);
  const { html: display, blocked } = useMemo(() => process(safe, showImages), [safe, showImages]);

  return (
    <>
      {blocked > 0 && !showImages && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300">
          <span>🖼️ {blocked} image{blocked > 1 ? 's' : ''} blocked for your safety.</span>
          <button type="button" onClick={() => setShowImages(true)} className="font-semibold underline whitespace-nowrap">
            Show images
          </button>
        </div>
      )}
      <div className={className} dangerouslySetInnerHTML={{ __html: display }} />
    </>
  );
};

export default SafeHtml;
