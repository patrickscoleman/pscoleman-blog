# Personal site development

This site uses Next.js on Vercel. Keep it light-only, concise, and grounded in
Patrick's existing biography. Use the notebook rules and dotted guides, restrained
blue accents, monospace interface type, and readable serif translation text.

- Work on a codex/ branch. Open a draft PR.
- Patrick authorized automatic shipping on 2026-10-17. After checks and visual review,
  deploy updates to production without an extra approval round; report the result.
- Provide a working preview and local phone + desktop screenshots.
- Run npm run check, npm run format:check, and npm run build.
- Review at 320px, a usual phone width, both sides of the layout breakpoint, and desktop.
  Check keyboard focus, 200% text zoom, original-text controls, and intended 404s.
- Keep the archive immutable and outside routes, public assets, lint, and formatting.
- Preserve translation prose, poem line breaks, source text, and attribution.
- Keep production releases traceable to the tested source and preserve rollback details.
- Read the relevant installed Next.js docs in node_modules/next/dist/docs before
  changing framework conventions. Use current compatible package versions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
