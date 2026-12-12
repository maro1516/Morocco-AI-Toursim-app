// MSJ-484: the page the host serves for app-only addresses (rewrites in firebase.json, mirrored in vercel.json):
// /fr/... and /es/... screens that have no pre-rendered translation, /profile, and the fallback of the app pages
// whose own HTML normally wins. They used to get index.html, i.e. the pre-rendered English home, which showed its
// hero for 1 to 2 seconds before the app drew the right screen. The shell is the Vite template with a neutral body
// (the brand name on the page background, no hero, no language), noindex and no canonical, and the app's module
// script loaded at once: there is nothing to paint first, so the MSJ-232/435 boot delay would only add a wait.
// Not in pages.json, so neither the sitemap nor the SEO audit lists it.
export const APP_SHELL_FILE = 'app-shell.html';

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The shell built from the build's index.html template (the one with the seo:head and seo:body markers). */
export function appShellHtml(template, brand) {
  const HEAD = /<!--seo:head-->[\s\S]*?<!--\/seo:head-->/;
  const BODY = /<!--seo:body-->[\s\S]*?<!--\/seo:body-->/;
  if (!HEAD.test(template) || !BODY.test(template)) throw new Error('app-shell: template has no seo:head / seo:body markers');
  return template
    // The app sets <html lang> once it knows the visitor's language (services/i18n.ts).
    .replace(/<html lang="[^"]*">/, '<html>')
    // The home's hero font preload, if the template was already processed: the shell shows no hero.
    .replace(/\s*<link rel="preload" as="font"[^>]*>/, '')
    .replace(HEAD, () => `<!--seo:head-->
    <title>${esc(brand)}</title>
    <meta name="robots" content="noindex" />
    <!--/seo:head-->`)
    .replace(BODY, () => `<!--seo:body--><div style="min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;color:#0F4C3A;font-size:22px">${esc(brand)}</div><!--/seo:body-->`);
}
