"use client";

import { forwardRef } from "react";

// A document made by the backend, in its own frame: its styles don't mix with the portal's and nothing in it can run
// (no allow-scripts); allow-modals + allow-same-origin let the portal open the print dialog for it.
export const DocumentFrame = forwardRef<HTMLIFrameElement, { html: string; title: string; className?: string }>(function DocumentFrame(
  { html, title, className = "h-[70vh]" },
  ref
) {
  return (
    <iframe ref={ref} srcDoc={html} title={title} sandbox="allow-same-origin allow-modals" className={`w-full rounded-md border border-border bg-white ${className}`} />
  );
});

/** Prints the frame; the browser suggests the page title as the PDF's file name, so it is the document's for a moment. */
export function printFrame(frame: HTMLIFrameElement | null) {
  if (!frame?.contentWindow) return;
  const before = document.title;
  document.title = (frame.contentDocument?.title || before).replace(/[\\/]/g, "-");
  frame.contentWindow.focus();
  frame.contentWindow.print();
  document.title = before;
}
