// Create the two local previews from the same Astro production build.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';

const mime = {'.svg':'image/svg+xml', '.webp':'image/webp', '.jpg':'image/jpeg',
  '.png':'image/png', '.woff2':'font/woff2', '.js':'text/javascript'};
function embed(path) {
  return 'data:' + mime[extname(path)] + ';base64,' + readFileSync('dist'+path).toString('base64');
}
function standalone(file) {
  const html = readFileSync('dist/'+file, 'utf8')
    .replace(/ srcset="[^"]+"/g, '')
    .replace(/<link rel="stylesheet" href="(\/_astro\/[\w.-]+\.css)">/g,
      (_, path) => '<style>'+readFileSync('dist'+path, 'utf8')+'</style>')
    .replace(/\/(?:favicon\.png|apple-touch-icon\.png|_astro\/[\w.-]+\.(?:woff2|webp|jpg|png|js))/g, embed)
    .replaceAll('href="/work/#', 'href="./portfolio-preview.html#')
    .replaceAll('href="/"', 'href="./about-preview.html#top"');
  if (html.includes('/_astro/') || /(?:src|href)="\//.test(html)) {
    throw new Error('Unresolved local resource in '+file);
  }
  return html;
}
const home = standalone('index.html');
const work = standalone('work/index.html');
mkdirSync('design', { recursive: true });
writeFileSync('design/about-preview.html', home.replace('</body>',
  '<script>if(!location.hash) document.getElementById("about").scrollIntoView({behavior:"instant"})</script></body>'));
writeFileSync('design/portfolio-preview.html', work);
