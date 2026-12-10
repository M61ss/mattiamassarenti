// Type of the knowledge pack generated at build time. The JSON file itself is
// gitignored: `npm run build` writes it before Netlify bundles the function.
declare module "*/knowledge.generated.json" {
  const knowledge: { pack: string };
  export default knowledge;
}
