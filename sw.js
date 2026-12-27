// Abre sem internet. Cada publicação tem a sua pasta (quem escreve PASTA é o publicar.sh), e a caixa guarda uma publicação inteira:
// a página vem da rede e, sem rede, da caixa; os arquivos dela vêm da caixa. Página e código nunca são de dias diferentes.
const PASTA = '';
const CAIXA = `tiktimetask ${PASTA}`;
const SOLTOS = ['./', 'manifest.json', 'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png'];
const ARQUIVOS = [
  'estilo.css', 'fontes/gabarito.woff2', 'js/principal.js', 'js/exemplo.js',
  'js/areia/cores.js', 'js/areia/garrafa.js', 'js/areia/pintura.js',
  'js/cena/cena.js', 'js/cena/gl.js', 'js/cena/sombreadores.js',
  'js/conta/guardado.js', 'js/conta/livro.js', 'js/conta/sgp.js', 'js/conta/tempo.js',
  'js/tela/agora.js', 'js/tela/ajustes.js', 'js/tela/aviso.js', 'js/tela/garrafa.js', 'js/tela/historico.js', 'js/tela/semana.js', 'js/tela/tarefas.js', 'js/tela/util.js',
];
const PAGINA = new URL('./', registration.scope).href;
const enderecos = new Set([...SOLTOS, ...ARQUIVOS.map((a) => PASTA + a)].map((a) => new URL(a, registration.scope).href));
const guardado = (url) => caches.match(url, { cacheName: CAIXA });

addEventListener('install', (e) => e.waitUntil((async () => {
  if (PASTA) {
    const c = await caches.open(CAIXA);
    await c.addAll([...enderecos].map((u) => new Request(u, { cache: 'reload' })));
    if (!(await (await c.match(PAGINA)).text()).includes(PASTA)) { await caches.delete(CAIXA); throw new Error('A página já é de outra publicação.'); }
  }
  await skipWaiting();
})()));
addEventListener('activate', (e) => e.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter((k) => k.startsWith('tiktimetask ') && k !== CAIXA).map((k) => caches.delete(k)));
  if (!PASTA) return registration.unregister(); // servido sem o publicar.sh, não há como saber de quando é cada arquivo
  return clients.claim();
})()));
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); url.hash = url.search = '';
  if (!PASTA || e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate' && (url.href === PAGINA || url.href === `${PAGINA}index.html`)) {
    const rede = fetch(e.request), demora = new Promise((r) => { setTimeout(r, 4000); });
    e.respondWith(Promise.race([rede, demora]).then(async (r) => (r?.ok ? r : (await guardado(PAGINA)) ?? rede), async () => (await guardado(PAGINA)) ?? rede));
  } else if (enderecos.has(url.href)) e.respondWith(guardado(url.href).then((g) => g ?? fetch(e.request)));
});
