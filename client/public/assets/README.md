Add your brand assets to this folder to override the placeholder images used by the landing page.

Expected filenames (place into `client/public/assets/`):

- hero.jpg       — large dashboard/hero screenshot (used on landing hero)
- logo.svg       — site logo (optional)
- favicon.ico    — site favicon (optional)

Notes:
- Files placed under `client/public/assets/` will be served from the web root as `/assets/<filename>` by Vite.
- The landing page prefers `/assets/hero.jpg` and falls back to an Unsplash image if the file is not present.
- To replace the hero image, drop a high-quality JPG named `hero.jpg` into this folder and restart the dev server.
