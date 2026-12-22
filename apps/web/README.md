# Cultureverse Web

The first public-facing Cultureverse experience, built with Next.js and
TypeScript.

## What is implemented

- Experimental editorial homepage and responsive layout
- Universal discovery console with local, typed suggestions
- Interactive Rabbit Hole relationship preview
- Afterhours mood-based discovery interaction
- Archive and Culture Capsule previews
- Keyboard focus styles and reduced-motion support

All prototype content lives in `src/lib/content.ts`. The visual components are
intentionally ready to receive catalog and graph data from the future API.

## Commands

From the repository root:

```bash
pnpm dev
pnpm typecheck
pnpm lint
pnpm build
```
