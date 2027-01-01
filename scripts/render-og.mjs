// Gera as miniaturas de prévia da vitrine (og-gina.jpg e og-gina-en.jpg, 1200x630).
// Só macOS: desenha a página no Google Chrome sem janela e converte com o sips.
// As fontes vêm de showcase-public/fonts, então nada precisa estar instalado.
//   npm run og:render                      usa a Gina oficial (showcase-public/gina/gina.svg)
//   npm run og:render -- caminho/gina.svg  outra pose da Gina
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = process.argv[2] || path.join(root, 'showcase-public/gina/gina.svg');
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work = mkdtempSync(path.join(tmpdir(), 'gina-og-'));
const fonts = pathToFileURL(path.join(root, 'showcase-public/fonts/')).href;

const COPY = {
  pt: {
    out: 'og-gina.jpg',
    eyebrow: 'GINA INTELL · DEMONSTRAÇÃO',
    title: ['Cadastrou?', 'A Gina recebe.'],
    lines: ['Prova de consentimento, relatório do cadastro', 'e boas-vindas aprovada pelo time.'],
    url: 'gina-intell.vercel.app',
    copyright: '© 2026 Isaac Antunes. Personagem Gina, ilustrações e método Gina Intell: todos os direitos reservados.',
  },
  en: {
    out: 'og-gina-en.jpg',
    eyebrow: 'GINA INTELL · DEMO',
    title: ['Signed up?', 'Gina says hi.'],
    lines: ['Proof of consent, signup reports', 'and welcomes your team approves.'],
    url: 'gina-intell.vercel.app/en',
    copyright: '© 2026 Isaac Antunes. Gina character, illustrations and the Gina Intell method: all rights reserved.',
  },
};

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');


const ginaB64 = readFileSync(source).toString('base64');

for (const [lang, c] of Object.entries(COPY)) {
  const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Mozilla Text";src:url(${fonts}MozillaText.woff2);font-weight:200 700}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#0E4334;font-family:"Mozilla Text",sans-serif}
.glow{position:absolute;left:690px;top:60px;width:540px;height:540px;border-radius:50%;background:#89BE3D;opacity:.18}
.gina{position:absolute;left:740px;top:70px;height:520px}
.txt{position:absolute;left:72px;top:96px;width:660px;color:#E6F3D2}
.eye{font-weight:700;font-size:22px;letter-spacing:4px}
h1{margin:40px 0 0;font-weight:600;font-size:80px;line-height:1.05;letter-spacing:-.03em;color:#FAFAF5}
h1 span{color:#CFE98B}
p{margin:26px 0 0;font-weight:500;font-size:28px;line-height:1.35}
.pill{display:inline-block;margin-top:34px;padding:12px 30px;border-radius:26px;background:#89BE3D;color:#0E4334;font-weight:700;font-size:22px}
.copy{position:absolute;left:72px;bottom:26px;font-weight:500;font-size:15px;color:#E6F3D2;opacity:.8}
</style><div class="glow"></div><img class="gina" src="data:image/svg+xml;base64,${ginaB64}" alt="">
<div class="txt"><div class="eye">${escape(c.eyebrow)}</div><h1>${escape(c.title[0])}<br><span>${escape(c.title[1])}</span></h1>
<p>${escape(c.lines[0])}<br>${escape(c.lines[1])}</p><div class="pill">${escape(c.url)}</div></div>
<div class="copy">${escape(c.copyright)}</div>`;
  const page = path.join(work, `og-${lang}.html`);
  writeFileSync(page, html);
  const png = path.join(work, `og-${lang}.png`);
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${path.join(work, 'profile')}`,
    '--hide-scrollbars', '--allow-file-access-from-files', '--window-size=1200,630', `--screenshot=${png}`, pathToFileURL(page).href], { stdio: 'ignore' });
  const out = path.join(root, 'showcase-public', c.out);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '85', png, '--out', out], { stdio: 'ignore' });
  console.log(`${c.out} gerada (${lang}).`);
}
console.log(`Arquivos de trabalho em ${work}`);
