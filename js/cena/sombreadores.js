// Os sombreadores da cena: céu e dunas, areia, vidro, fio que cai, funil, rolha e etiqueta.
// A câmera não gira; olha reto, com o chão deslocado (como lente de fotografar prédio), então nada converge.

const COMUM = /* glsl */`
uniform vec2 uTela;      // tamanho do desenho, em pixels do aparelho
uniform vec2 uEixo;      // pixel do horizonte, na direção da garrafa
uniform float uF;        // distância focal, em pixels
uniform vec3 uOlho;
uniform vec3 uSol, uSolCor, uCeuAlto, uCeuBaixo, uRebate, uLampada, uLampadaCor;
uniform float uGiro;

float acaso(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(acaso(i), acaso(i + vec2(1, 0)), f.x), mix(acaso(i + vec2(0, 1)), acaso(i + vec2(1, 1)), f.x), f.y);
}
vec3 girar(vec3 p){ float s = sin(uGiro), c = cos(uGiro); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
vec4 projetar(vec3 p){
  float z = uOlho.z - p.z;
  vec2 px = uEixo * z + uF * vec2(p.x, uOlho.y - p.y);
  return vec4(2. * px.x / uTela.x - z, z - 2. * px.y / uTela.y, z * 1.02 - 6.06, z);
}
// comprime só o que passa do branco, sem mudar a cor da areia
vec3 pronto(vec3 c){
  float p = max(c.r, max(c.g, c.b));
  if (p > .78) { float n = 1. - .0484 / (p + .22 - .78); c *= n / p; c = mix(c, vec3(n), 1. - 1. / (.16 * (p - n) + 1.)); }
  return pow(max(c, 0.), vec3(1. / 2.2));
}
// luz numa superfície fosca: sol, céu por cima, rebote do chão por baixo e, de noite, a lamparina
vec3 fosca(vec3 p, vec3 n, float sombra){
  vec3 l = uSolCor * max(0., (dot(n, uSol) + .22) / 1.22) * sombra;
  l += mix(uRebate, uCeuAlto * .62, n.y * .5 + .5);
  vec3 d = uLampada - p; float q = dot(d, d);
  return l + uLampadaCor * max(0., (dot(n, d / sqrt(q)) + .3) / 1.3) / (1. + q * .05);
}
// o que o vidro e o esmalte refletem: céu, chão, sol e duas janelas compridas
vec3 ambiente(vec3 d){
  vec3 c = d.y > 0. ? mix(uCeuBaixo, uCeuAlto, sqrt(d.y)) : mix(uCeuBaixo, uRebate * 1.6, smoothstep(0., -.12, d.y));
  float s = max(0., dot(d, uSol));
  c += uSolCor * (pow(s, 900.) * 40. + pow(s, 24.) * .7);
  float a = atan(d.x, d.z);
  float alta = smoothstep(-.34, -.2, d.y) * smoothstep(.99, .8, d.y);
  float j = smoothstep(.17, .13, abs(a + 1.04)) * 15. + smoothstep(.05, .025, abs(a + 1.38)) * 7. + smoothstep(.09, .05, abs(a - 1.72)) * 9.;
  return c + (uSolCor * .55 + uCeuBaixo * .35 + uLampadaCor * .25) * j * alta;
}`;

const VERTICE = /* glsl */`${COMUM}
in vec3 aP, aN; in vec2 aT;
uniform vec3 uPos, uEscala;
out vec3 vP, vN; out vec2 vT;
void main(){
  vec3 p = girar(aP * uEscala + uPos);
  vP = p; vN = girar(normalize(aN / uEscala)); vT = aT;
  gl_Position = projetar(p);
}`;

const TELA_CHEIA = /* glsl */`
in vec3 aP; void main(){ gl_Position = vec4(aP.xy, 0., 1.); }`;

// ---------------------------------------------------------------- céu, dunas e a sombra da garrafa (uma vez só; fica guardado)
export const FUNDO = [TELA_CHEIA, /* glsl */`${COMUM}
uniform float uNivel, uFunil, uNoite, uPx;
out vec4 cor;
const float V = 6.2831853;

float crista(float x){ return -2.35 - .55 * sin(x * .42 + .7) - .012 * x * x; }
float duna(vec2 p){
  float a = p.x * .03 + p.y * .045 + 1.5 * ruido(p * .016 + 4.);
  float t = fract(a), o = t < .76 ? smoothstep(0., .76, t) : 1. - smoothstep(.76, 1., t);
  return -7.4 + 3.4 * o + 2.2 * ruido(p * .03 + 9.) * o;
}
float raio(float y){
  if (y < 2.52) return .86;
  if (y < 3.12) return mix(.86, .32, smoothstep(2.52, 3.12, y));
  if (y < 3.52) return .34;
  if (uFunil > .5) return y < 3.9 ? mix(.27, .62, clamp((y - 3.52) / .34, 0., 1.)) : -1.;
  return y < 3.78 ? .26 : -1.;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y);
  vec3 d = normalize(vec3((px.x - uEixo.x) / uF, (uEixo.y - px.y) / uF, -1.));
  float alto = clamp(d.y * 4.2, 0., 1.);
  vec3 ceu = mix(uCeuBaixo, uCeuAlto, pow(alto, .75));
  float s = max(0., dot(d, normalize(uSol * vec3(1., 1., -1.))));
  ceu += uSolCor * (pow(s, 40.) * .06 + pow(s, 6.) * .05);
  float nuvem = ruido(vec2(d.x * 5. + 3., d.y * 26.)) * .6 + ruido(vec2(d.x * 12., d.y * 60. + 9.)) * .4;
  ceu = mix(ceu, uCeuBaixo * 1.05, smoothstep(.52, .95, nuvem) * .34 * smoothstep(.02, .2, d.y));
  if (uNoite > .5) { vec2 g = floor(px / (uPx * 2.)); float e = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453); ceu += vec3(.5, .64, .7) * step(.9988, e) * fract(e * 7919.) * smoothstep(.02, .3, d.y); }
  vec3 c = ceu;

  float t = d.y < 0. ? -uOlho.y / d.y : 1e4;
  vec3 p = uOlho + d * t;
  if (d.y < 0. && p.z > crista(p.x)) {
    // a duna em que a garrafa está
    float dist = length(p.xz);
    float fase = p.z * 1. + p.x * .32 + .5 * ruido(p.xz * 1.1) + .16 * ruido(p.xz * 3.7);
    float onda = fase / .19;
    float forca = (.5 + .5 * ruido(p.xz * .8 + 5.)) * smoothstep(1., 1.9, dist);
    float inclina = cos(onda * V) * .46 * forca + .1 * cos(onda * V * 2. + 1.) * forca;
    vec3 n = normalize(vec3(-.32 * inclina + .1 * (ruido(p.xz * 1.6) - .5), 1., -inclina - .14 * smoothstep(-.6, .0, crista(p.x) - p.z)));
    // a sombra: onde a reta até o sol passa mais perto do eixo da garrafa
    vec2 h = uSol.xz; float k = max(0., -dot(p.xz, h) / max(dot(h, h), 1e-4));
    float y = k * uSol.y, perto = length(p.xz + h * k), r = raio(y), pen = .015 + .05 * k;
    float som = r < 0. ? 0. : (1. - smoothstep(r - pen, r + pen, perto)) * smoothstep(5.2, 2.4, k) * smoothstep(-.1, .5, p.z - crista(p.x));
    float vazio = smoothstep(uNivel, uNivel + .12, y) * step(y, 3.5);
    float luz = vazio * exp(-pow(perto / .24, 2.)) * .85;                 // o vidro vazio junta a luz no meio da sombra
    float sombra = 1. - som * mix(.95, .42, vazio);
    float contato = 1. - .55 * exp(-max(0., dist - .84) * 7.);
    vec3 areia = vec3(.86, .575, .31) * (.9 + .2 * ruido(p.xz * 2.3));
    float gr = acaso(floor(gl_FragCoord.xy / max(1., uPx)));
    areia *= .93 + .14 * gr;
    if (uNoite > .5) areia *= .36;                                        // de noite há texto claro em cima dela
    c = areia * (fosca(p, n, sombra) + uSolCor * luz * som) * contato;
    c += uSolCor * step(.9985, acaso(floor(gl_FragCoord.xy / max(1., uPx)) + 3.)) * .5 * sombra;
    c = mix(c, ceu, smoothstep(9., 60., dist) * .8);
  } else if (d.y < .0) {
    // as dunas de longe
    float a = 9., b; float ant = 0.; bool achou = false; vec3 q;
    for (int i = 0; i < 90; i++) { b = a + .55 + a * .018; q = uOlho + d * b; if (q.y < duna(q.xz)) { achou = true; break; } a = b; }
    if (achou) {
      for (int i = 0; i < 7; i++) { float m = .5 * (a + b); q = uOlho + d * m; if (q.y < duna(q.xz)) b = m; else a = m; }
      float e = .25; float h0 = duna(q.xz);
      vec3 n = normalize(vec3(h0 - duna(q.xz + vec2(e, 0)), e, h0 - duna(q.xz + vec2(0, e))));
      vec3 areia = vec3(.80, .575, .335) * (fosca(vec3(60.), n, 1.) + .05);
      float longe = 1. - exp(-(b - 12.) / 74.);
      c = mix(areia, uCeuBaixo * 1.0, max(clamp(longe, .24, 1.), smoothstep(-.012, -.001, d.y)));
    }
  }
  c *= 1. + (acaso(gl_FragCoord.xy) - .5) * .012;
  cor = vec4(pronto(c), 1.);
}`];

export const COPIA = [TELA_CHEIA, /* glsl */`
uniform sampler2D uImagem; out vec4 cor;
void main(){ cor = texelFetch(uImagem, ivec2(gl_FragCoord.xy), 0); }`];

// ---------------------------------------------------------------- areia: a parede de camadas e os montes
export const AREIA = [VERTICE, /* glsl */`${COMUM}
uniform sampler2D uParede, uFoco; uniform float uNivel, uPano, uSolta, uFocoQ, uFocoTopo, uRaio; uniform vec3 uCor;
in vec3 vP, vN; in vec2 vT; out vec4 cor;
void main(){
  vec2 g; vec3 a; vec3 n = normalize(vN);
  if (uSolta > .5) {              // monte: uma cor só, com a areia escorrendo para fora
    float an = vT.x * 6.2831853, r = length(vP.xz);
    g = vec2(an * max(r, .1) * 150., r * 150. + vP.y * 80.);
    a = uCor * (.95 + .12 * ruido(vec2(an * 9., r * 3.)));
    n = normalize(n + .16 * (ruido(vec2(an * 14., r * 7.)) - .5) * vec3(sin(an), 0., cos(an)));
  } else {
    g = vec2(vT.x * 5.4, vP.y) * 150.;
    float j = acaso(floor(g)) - .5;
    if (vP.y > uNivel + j * .012) discard;
    a = texture(uParede, vec2(vT.x + j * .0012, (vP.y + j * .009) / uPano)).rgb; a = pow(a, vec3(2.2));
  }
  float r1 = acaso(floor(g)), r2 = acaso(floor(g * 1.7 + 31.));
  a *= .86 + .26 * r2;
  a = mix(a, vec3(.92, .86, .74), step(.982, r1) * .38);
  a *= 1. - .34 * step(r1, .035);
  float foco = uSolta > .5 ? uFocoTopo : texture(uFoco, vec2(.5, vP.y / uPano)).r;     // o que está em foco fica; o resto desbota
  a = mix(a, mix(vec3(dot(a, vec3(.25, .6, .15))), a, .22) * .5 + .2 * uCeuBaixo, uFocoQ * (1. - foco));
  vec3 c = a * fosca(vP, n, 1.);
  c += uSolCor * step(.9955, r2) * .35 * max(0., dot(n, uSol));
  if (uSolta < .5) c *= .72 + .28 * smoothstep(.08, .34, vP.y);
  else { float r = length(vP.xz) / max(uRaio, .01); c *= .84 + .16 * smoothstep(1.02, .7, r); }
  cor = vec4(pronto(c), 1.);
}`];

// ---------------------------------------------------------------- vidro: transparente de frente, grosso nas beiradas, com reflexo
export const VIDRO = [VERTICE, /* glsl */`${COMUM}
uniform float uNivel, uCostas; uniform sampler2D uMarcas; uniform vec2 uMarcaLado; uniform float uPano;
in vec3 vP, vN; in vec2 vT; out vec4 cor;
void main(){
  vec3 v = normalize(uOlho - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  n = normalize(n + .02 * (vec3(ruido(vT * vec2(26., 3.)), ruido(vT * vec2(9., 5.) + 7.), ruido(vT * vec2(17., 4.) + 3.)) - .5));
  float q = clamp(dot(n, v), 0., 1.), e = 1. - q, f = .04 + .96 * pow(e, 5.);
  vec3 r = reflect(-v, n);
  float cheio = smoothstep(uNivel + .04, uNivel - .04, vP.y);
  float beira = smoothstep(.62, .95, e), fino = smoothstep(.5, .66, e) * smoothstep(.84, .7, e);
  vec3 verde = mix(uCeuBaixo * vec3(.62, .86, .8), uCeuAlto * vec3(.12, .2, .2), beira);
  float a = mix(.08, .02, cheio) + beira * mix(.66, .42, cheio) + fino * mix(.16, .1, cheio);
  verde = mix(verde, uCeuBaixo * 1.05 + uSolCor * .1, fino * .8);
  float pe = smoothstep(.1, .02, vP.y);                                         // a base é vidro maciço
  verde = mix(verde, uCeuBaixo * vec3(.55, .74, .68) + uSolCor * .16, pe * .8); a = mix(a, .72, pe);
  vec3 luz = ambiente(r) * f * mix(1., .55, uCostas) * mix(1., .35, pe);
  vec3 c = verde * a + luz;
  float al = clamp(a + max(luz.r, max(luz.g, luz.b)) * .85, .001, 1.);
  if (uCostas < .5) {
    float m = texture(uMarcas, vec2((vT.x - uMarcaLado.x) / uMarcaLado.y, vP.y / uPano)).a * step(uMarcaLado.x, vT.x) * step(vT.x, uMarcaLado.x + uMarcaLado.y);
    float t = m * mix(.72, .9, cheio); c = c * (1. - t) + mix(uCeuAlto * vec3(.1, .13, .2) + uLampadaCor * .35, fosca(vP, n, 1.) * .95, cheio) * t; al = al + t - al * t;
  }
  cor = vec4(pronto(c / al) * al, al);
}`];

// ---------------------------------------------------------------- sólidos: funil de ferro esmaltado, rolha, barbante
export const SOLIDO = [VERTICE, /* glsl */`${COMUM}
uniform float uTipo; uniform vec3 uCor, uCor2;
in vec3 vP, vN; in vec2 vT; out vec4 cor;
void main(){
  vec3 v = normalize(uOlho - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  vec3 c;
  if (uTipo < .5) {               // esmalte
    vec3 a = mix(uCor, uCor2, smoothstep(3.862, 3.868, vP.y));
    float gasto = smoothstep(.74, .8, ruido(vec2(vT.x * 40., vP.y * 9.)) * .55 + ruido(vec2(vT.x * 110., vP.y * 30.)) * .45);
    a = mix(a, vec3(.05, .055, .06), gasto * smoothstep(3.83, 3.9, vP.y));
    float f = .05 + .95 * pow(1. - max(0., dot(n, v)), 5.);
    c = a * fosca(vP, n, 1.) + ambiente(reflect(-v, n)) * f * .7;
  } else if (uTipo < 1.5) {       // cortiça
    vec2 q = vec2(vT.x * 9., vP.y * 6. + length(vP.xz) * 5.);
    float g = ruido(q * 5.), h = ruido(q * 13. + 3.);
    vec3 a = uCor * (.82 + .32 * g); a = mix(a, uCor * .34, smoothstep(.7, .82, h) * .8);
    c = a * fosca(vP, n, 1.);
  } else c = uCor * (.75 + .5 * ruido(vec2(vT.x * 160., vT.y * 40.))) * fosca(vP, n, 1.);   // barbante
  cor = vec4(pronto(c), 1.);
}`];

// ---------------------------------------------------------------- etiqueta de papel
export const ETIQUETA = [VERTICE, /* glsl */`${COMUM}
uniform sampler2D uPapel; in vec3 vP, vN; in vec2 vT; out vec4 cor;
void main(){
  vec4 t = texture(uPapel, vT); if (t.a < .02) discard;
  vec3 a = pow(t.rgb / t.a, vec3(2.2)) * (.96 + .07 * ruido(vT * vec2(90., 120.)));
  cor = vec4(pronto(a * fosca(vP, normalize(vN), 1.)) * t.a, t.a);
}`];

// ---------------------------------------------------------------- o fio de areia: cada grão sai do bico e acelera
export const FIO = [/* glsl */`${COMUM}
in vec3 aP; uniform vec2 uQueda; out vec2 vQ;
void main(){
  float y = mix(uQueda.y, uQueda.x, aP.y * .5 + .5);
  float largo = mix(.034, .021, (uQueda.x - y) / 3.);
  vQ = vec2(aP.x, y);
  gl_Position = projetar(vec3(aP.x * largo, y, .0));
}`, /* glsl */`${COMUM}
uniform vec2 uQueda; uniform vec3 uCor; uniform float uT, uDe, uAte;
in vec2 vQ; out vec4 cor;
float queda(float y){ return (sqrt(.55 + 19. * max(0., uQueda.x - y)) - .74) / 9.5; }
void main(){
  float s = uT - queda(vQ.y);                              // quando este grão saiu do bico
  float vivo = step(uDe, s) * step(s, uAte);
  float n = ruido(vec2(vQ.x * 3.5 + 9., s * 95.)), g = acaso(floor(vec2(vQ.x * 4. + 20., s * 260.)));
  float x = abs(vQ.x + (ruido(vec2(s * 9., 2.)) - .5) * .5);
  float a = vivo * smoothstep(1., .45, x) * smoothstep(.12, .42, n + .25 * (1. - x));
  vec3 c = uCor * (.8 + .45 * g) * fosca(vec3(0., vQ.y, 0.), normalize(vec3(vQ.x, .1, 1.)), 1.);
  cor = vec4(pronto(c) * a, a);
}`];

// ---------------------------------------------------------------- os grãos que pulam onde o fio bate
export const GRAOS = [/* glsl */`${COMUM}
uniform vec2 uQueda; uniform float uT, uDe, uAte, uPx, uRaio;
out float vA; out float vG;
void main(){
  float i = float(gl_VertexID), dura = .34 + .3 * acaso(vec2(i, 1.));
  float bate = (sqrt(.55 + 19. * max(0., uQueda.x - uQueda.y)) - .74) / 9.5;
  float f = uT / dura + acaso(vec2(i, 2.)), volta = floor(f), t = fract(f) * dura;
  float nasceu = uT - t - bate;
  float an = 6.2831853 * acaso(vec2(i, volta)), v = .25 + .75 * acaso(vec2(volta, i + 5.)), sobe = .5 + 1.1 * acaso(vec2(i + 9., volta));
  float r = v * t * min(1., uRaio / .5), y = max(uQueda.y + sobe * t - 4.9 * t * t * 1.6, uQueda.y - r * .36);
  vA = step(uDe, nasceu) * step(nasceu, uAte) * smoothstep(1., .7, t / dura); vG = acaso(vec2(i, 7.));
  gl_Position = projetar(vec3(sin(an) * r, y + .006, cos(an) * r));
  gl_PointSize = uPx * (1.1 + 1.1 * vG);
}`, /* glsl */`${COMUM}
uniform vec3 uCor; in float vA; in float vG; out vec4 cor;
void main(){ if (vA < .02) discard; cor = vec4(pronto(uCor * (.8 + .6 * vG) * fosca(vec3(0., 1., 0.), vec3(0., 1., 0.), 1.)) * vA, vA); }`];
