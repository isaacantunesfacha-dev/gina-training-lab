import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = path.join(root, 'dist-showcase');

// O que nunca pode ir para a vitrine pública.
const FORBIDDEN = [
  'GEMINI_API_KEY',
  'SALESFORCE_ACCESS_TOKEN',
  'SALESFORCE_INSTANCE_URL',
  'download-zip',
  '/api/train',
  '/api/challenges',
  'GINA_SYSTEM_PROMPT',
  'resposta_do_aluno',
  'expectedCriteria',
  'agentforce.com',
  'orgfarm',
];

// Únicos arquivos que não são código: a imagem de prévia e as poses oficiais da Gina.
const ALLOWED_ASSETS = ['fonts/GinaPixel.ttf', 'fonts/MozillaText.ttf', 'gina/gina-approved.svg', 'gina/gina-blocked.svg', 'gina/gina-closed.svg', 'gina/gina-review.svg', 'gina/gina-waiting.svg', 'gina/gina.svg', 'og-gina-en.jpg', 'og-gina.jpg'];

async function listFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full)));
    else out.push(full);
  }
  return out;
}

test('public showcase ships only the demos: no source ZIP, keys, prompts or personal contacts', async () => {
  await build({ configFile: path.join(root, 'vite.showcase.config.ts'), root, logLevel: 'silent' });
  const files = await listFiles(outDir);

  assert.ok(files.some((f) => f.endsWith('showcase.html')));
  assert.deepEqual(
    files.filter((f) => !/\.(html|js|css)$/.test(f)).map((f) => path.relative(outDir, f)).sort(),
    ALLOWED_ASSETS,
    'só código e as imagens da Gina: nada da pasta public/ (onde fica o ZIP)'
  );

  for (const file of files.filter((f) => /\.(html|js|css)$/.test(f))) {
    const text = await readFile(file, 'utf8');
    for (const term of FORBIDDEN) {
      assert.equal(text.includes(term), false, `${path.relative(outDir, file)} contém "${term}"`);
    }
    const emails = [...text.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)].map((m) => m[0]).filter((e) => !/\.(js|css|webp|jpg|png)$/.test(e));
    assert.equal(emails.filter(e => !e.endsWith('@exemplo.com')).length, 0, 'unexpected contact address');
    assert.equal(/mailto:|linkedin[.]com[/]in[/]|wa[.]me[/]/i.test(text), false, 'personal contact link');
  }

  const js = (await Promise.all(files.filter((f) => f.endsWith('.js')).map((f) => readFile(f, 'utf8')))).join('\n');
  for (const url of ['gina-crm/#services', 'gina-crm/en/#services']) {
    assert.ok(js.includes(`https://isaacantunesfacha-dev.github.io/${url}`), `the contact button must open ${url}`);
  }

  const html = await readFile(path.join(outDir, 'showcase.html'), 'utf8');
  assert.match(html, /© 2026 Isaac Antunes\. Personagem Gina, ilustrações e método Gina Intell: todos os direitos reservados\./);
  assert.match(html, /og:image" content="https:\/\/gina-intell\.vercel\.app\/og-gina\.jpg"/);

  // O LinkedIn só lê metatags: o inglês precisa de página própria com a miniatura em inglês.
  const en = await readFile(path.join(outDir, 'en.html'), 'utf8');
  assert.match(en, /<html lang="en">/);
  assert.match(en, /og:image" content="https:\/\/gina-intell\.vercel\.app\/og-gina-en\.jpg"/);
  assert.match(en, /© 2026 Isaac Antunes\./);
});

// A vitrine é estática: a CSP só vale se nenhuma página depender de script ou estilo embutido.
test('every public page is served with a strict CSP and no inline script or style', async () => {
  const config = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
  const rule = config.headers?.find(h => h.source === '/(.*)');
  assert.ok(rule, 'vercel.json must set headers for every path');
  const headers = Object.fromEntries(rule.headers.map(h => [h.key.toLowerCase(), h.value]));
  const csp = headers['content-security-policy'] ?? '';
  for (const directive of ["default-src 'self'", "script-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]) {
    assert.ok(csp.includes(directive), `CSP is missing ${directive}`);
  }
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*/, 'CSP must not allow inline code, eval or wildcards');
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.equal(headers['x-frame-options'], 'DENY');
  assert.equal(headers['referrer-policy'], 'strict-origin-when-cross-origin');

  await build({ configFile: path.join(root, 'vite.showcase.config.ts'), root, logLevel: 'silent' });
  for (const file of (await listFiles(outDir)).filter(f => f.endsWith('.html'))) {
    const html = await readFile(file, 'utf8');
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)[^>]*>/i, `${path.basename(file)} has an inline script`);
    assert.doesNotMatch(html, /<style[\s>]|\sstyle="|\son[a-z]+="/i, `${path.basename(file)} has inline style or handlers`);
  }
});

test('English lab screens render without internal codes or Portuguese interface labels', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  for (const name of ['ReviewLab', 'RhythmSeismograph', 'AdversarialArena', 'CsvDropLab', 'WelcomeView', 'SalesforceView']) {
    const dir = name.endsWith('View') ? 'components' : 'showcase';
    const component = (await import(`../src/${dir}/${name}.tsx`))[name];
    const html = renderToStaticMarkup(createElement(component, { lang: 'en', demoOnly: true }));
    assert.doesNotMatch(html, /lista_feira_externa|loja_fisica|whatsapp_nao_verificado|friendly_nudge|recommendedAction:|governance_violation|dormancy_rest|in_rhythm|clientes avaliados|sem consentimento|falha ao criar|prova de consentimento|contatos sem pedidos/i, name);
  }
});
