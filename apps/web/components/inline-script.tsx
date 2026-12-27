'use client';

// * Runs from the server's HTML only. When React renders the page in the browser, such as after an
// * error, the type makes the tag plain data, which keeps React from warning about a script.
// * node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
