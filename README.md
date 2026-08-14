# personalsite

Justus Kimutai's personal website — built with [Astro](https://astro.build).

## Stack

- **Astro** (static site, no client-side framework) — `src/pages`, `src/components`, `src/layouts`
- **Content collections** for the blog — Markdown files in `src/content/blog/`, defined in `src/content.config.ts`
- Plain CSS with custom properties (`src/styles/global.css`), scoped per-component `<style>` blocks
- Deployed on Cloudflare (Workers static assets), domain `kimutai.dev`

## Development

```
npm install
npm run dev       # local dev server
npm run build     # production build to dist/
npm run preview   # serve the production build locally
```

## Blog

Posts live as Markdown files in `src/content/blog/`, one file per post, with
frontmatter (`title`, `date`, `category`, `signoff`). To add a new post,
create a new `.md` file there — no admin panel or backend needed.

`scripts/migrate-blog-posts.mjs` is a one-shot script kept for provenance —
it migrated the original hand-rolled HTML posts (three incompatible legacy
formats) from the old Flask-backed blog (`blog_server/`, now retired) into
this collection. It isn't part of the build and doesn't need to run again.

## Legacy `blog_server/`

The old Flask blog API this site used to call (deployed separately on
Render) is retired now that posts are static Markdown. The `blog_server/`
directory is kept in the repo for reference only; the Render service itself
should be suspended/deleted manually once this site is confirmed live.
