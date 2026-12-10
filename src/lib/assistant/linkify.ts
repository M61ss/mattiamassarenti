import type { Segment } from "./commands";

const pattern = /\bhttps?:\/\/[^\s<>"'`]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const trailing = /[.,;:!?)\]}'"»]+$/;

/**
 * Split model output into text and link segments. Only http(s) URLs and email
 * addresses become links; the text itself is never interpreted as HTML.
 */
export function linkify(text: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index;
    let value = match[0];
    const cut = value.match(trailing)?.[0] ?? "";
    if (cut) value = value.slice(0, -cut.length);
    if (start > last) segments.push({ text: text.slice(last, start) });
    const href = value.includes("@") && !value.startsWith("http") ? `mailto:${value}` : value;
    segments.push({ text: value, href });
    last = start + value.length;
  }
  if (last < text.length) segments.push({ text: text.slice(last) });
  return segments;
}
