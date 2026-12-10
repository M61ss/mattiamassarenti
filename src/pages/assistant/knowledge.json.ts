import type { APIRoute } from "astro";
import { buildKnowledgePack } from "../../lib/assistant/knowledge";
import { getAssistantData } from "../../lib/assistant/source";

/**
 * Build-time knowledge pack for the assistant function. After the build, the
 * `assistant-knowledge` integration (astro.config.mjs) moves this file next to
 * the Netlify Function and removes it from the published site.
 */
export const GET: APIRoute = async ({ site }) => {
  const pack = buildKnowledgePack(await getAssistantData(site));
  return new Response(JSON.stringify({ pack }), {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
};
