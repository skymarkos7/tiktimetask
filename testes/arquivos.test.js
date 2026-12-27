import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';

const raiz = join(import.meta.dirname, '..'), ler = (a, de = raiz) => readFileSync(join(de, a), 'utf8');
const lista = (sw, nome) => [...sw.split(`const ${nome} = [`)[1].split(']')[0].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const pedidos = (pagina) => [...pagina.replace(/<a [^>]*>/g, '').replace(/<noscript>[^]*?<\/noscript>/g, '').matchAll(/(?:href|src)="([^":#]+)"/g)].map((m) => m[1]);

test('o sw.js guarda tudo de que a página precisa para abrir sem internet', () => {
  const guarda = [...lista(ler('sw.js'), 'SOLTOS'), ...lista(ler('sw.js'), 'ARQUIVOS')], precisa = new Set(pedidos(ler('index.html')));
  const segue = (a) => { for (const [, alvo] of ler(a).matchAll(/(?:from |import\()'(\.[^']+)'/g)) { const b = normalize(join(dirname(a), alvo)); if (!precisa.has(b)) { precisa.add(b); segue(b); } } };
  segue('js/principal.js');
  for (const [, alvo] of ler('estilo.css').matchAll(/url\(([^)]+)\)/g)) precisa.add(alvo);
  for (const { src } of JSON.parse(ler('manifest.json')).icons) precisa.add(src);
  assert.ok(precisa.size > 20);
  assert.deepEqual([...precisa].filter((a) => !guarda.includes(a)), [], 'faltam na lista');
  assert.deepEqual(guarda.filter((a) => a !== './' && !precisa.has(a)), [], 'sobram na lista');
  for (const a of guarda) assert.ok(existsSync(join(raiz, a)), `${a} não existe`);
});

test('nada é buscado fora do próprio site', () => {
  for (const a of ['index.html', 'estilo.css', 'sw.js', ...lista(ler('sw.js'), 'ARQUIVOS').filter((a) => a.endsWith('.js'))]) for (const [, u] of ler(a).matchAll(/(?:src|url|import|fetch)\W{1,3}(https?:[^\s"')]+)/g)) assert.fail(`${a} busca ${u}`);
});

test('publicada, a página só pede arquivos da pasta desta publicação', { skip: process.platform !== 'linux' && 'o publicar.sh roda no Linux da imagem' }, () => {
  const publicar = (muda = '') => {
    const pasta = mkdtempSync(join(tmpdir(), 'tiktimetask-'));
    cpSync(raiz, pasta, { recursive: true, filter: (de) => !/[\\/](\.git|node_modules|testes|docs|img)$/.test(de) });
    if (muda) writeFileSync(join(pasta, 'estilo.css'), muda, { flag: 'a' });
    execFileSync('sh', ['publicar.sh'], { cwd: pasta });
    const sw = ler('sw.js', pasta), prefixo = sw.match(/^const PASTA = '(v\/[0-9a-f]{8}\/)';/m)[1];
    for (const a of pedidos(ler('index.html', pasta))) {
      assert.ok(existsSync(join(pasta, a)), `a página pede ${a}, que não existe`);
      assert.ok(a.startsWith(prefixo) || /^(icones\/|manifest\.json$)/.test(a), `${a} ficou sem a pasta da publicação`);
    }
    for (const a of lista(sw, 'ARQUIVOS')) assert.ok(existsSync(join(pasta, prefixo + a)), `${prefixo}${a} não existe`);
    rmSync(pasta, { recursive: true });
    return prefixo;
  };
  const hoje = publicar();
  assert.equal(publicar(), hoje, 'nada mudou, o endereço é o mesmo');
  assert.notEqual(publicar('\n/* amanhã */'), hoje, 'mudou um arquivo, o endereço muda');
});
