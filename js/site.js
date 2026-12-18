// Peléu Studio: passeio pela garagem, névoa do jato, cor do couro e movimento das seções
import Lenis from '../vendor/lenis.mjs';

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const raiz = document.documentElement, toque = matchMedia('(pointer: coarse)').matches, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { clamp } = gsap.utils, trecho = (a, b, v) => clamp(0, 1, (v - a) / (b - a));

/* ---------- Rolagem ---------- */
let lenis = null;
if (!calmo) {
  lenis = new Lenis({ lerp: .1, autoRaf: false });
  window.__lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'), alvo = a && $(a.getAttribute('href'));
  if (!alvo || a.classList.contains('pular')) return;
  e.preventDefault();
  if (a.dataset.servico) dispatchEvent(new CustomEvent('escolher-servico', { detail: a.dataset.servico.split(',') }));
  if (lenis) lenis.scrollTo(a.hash === '#inicio' ? 0 : alvo, { duration: 1.6 }); else alvo.scrollIntoView();
  alvo.setAttribute('tabindex', '-1'); alvo.focus({ preventScroll: true });
  history.replaceState(null, '', a.hash);
});
addEventListener('agenda-mudou', () => ScrollTrigger.refresh());
const topo = $('#topo'), fixo = $('[data-fixo]');
let antes = 0, naAgenda = false;
const mostraFixo = () => fixo.classList.toggle('ve', scrollY > innerHeight * .6 && !naAgenda);
new IntersectionObserver(([e]) => { naAgenda = e.isIntersecting; mostraFixo(); }, { rootMargin: '-25% 0px -15% 0px' }).observe($('#agenda'));
addEventListener('scroll', () => {
  const y = scrollY;
  topo.classList.toggle('rolou', y > $('#servicos').offsetTop - 120);
  if (y < 120 || y < antes - 2) topo.classList.remove('some'); else if (y > antes + 2) topo.classList.add('some');
  mostraFixo(); antes = y;
}, { passive: true });

/* ---------- Garagem ---------- */
const palco = $('[data-palco]'), fases = $$('[data-fase]'), est = { p: 0, luz: 0, capa: 0 }, mouse = { x: 0, y: 0, ax: 0, ay: 0 };
const JANELA = [[-1, 0, .07, .12], [.15, .19, .26, .3], [.43, .47, .57, .61], [.74, .78, .86, .9]];
let planoB = false, voo = null;
function textos() {
  if (planoB) return;
  const { p } = est;
  fases.forEach((f, i) => {
    const [a, b, c, d] = JANELA[i], o = Math.min(trecho(a, b, p), 1 - trecho(c, d, p)) * (i ? 1 : est.capa);
    f.style.opacity = o; f.style.visibility = o > .02 ? 'visible' : 'hidden';
    f.style.transform = `translateX(${((p < b ? trecho(a, b, p) - 1 : trecho(c, d, p)) * -70 + (i ? 0 : (1 - est.capa) * -60)).toFixed(1)}px)`;
  });
}
async function ligarGaragem() {
  const { criarGaragem } = await import('./garagem.js');
  const g = await criarGaragem($('[data-garagem]'), toque, () => semGaragem('contexto perdido'));
  if (planoB || !raiz.classList.contains('js')) { g.fim(); return; } // demorou: a versão com fotos já está na tela
  let vendo = true;
  new IntersectionObserver(([e]) => { vendo = e.isIntersecting; }).observe(palco);
  if (!toque) palco.addEventListener('pointermove', e => { mouse.ax = e.clientX / innerWidth * 2 - 1; mouse.ay = 1 - e.clientY / innerHeight * 2; });
  gsap.ticker.add(t => {
    if (!vendo || planoB) return;
    mouse.x += (mouse.ax - mouse.x) * .05; mouse.y += (mouse.ay - mouse.y) * .05;
    g.desenhar({ t, p: est.p, luz: est.luz, mx: mouse.x, my: mouse.y });
  });
  voo = gsap.to(est, { p: 1, ease: 'none', onUpdate: textos, scrollTrigger: { trigger: '.garagem', start: 'top top', end: 'bottom bottom', scrub: .7 } });
}
function acender() { // as luzes acendem em fila, do portão até o fundo
  if (scrollY > 60) { est.luz = est.capa = 1; textos(); return; }
  gsap.timeline()
    .to(est, { luz: 1, duration: 2.6, ease: 'power1.in' }, .15)
    .from('.topo', { y: -110, duration: .9, ease: 'expo.out', clearProps: 'transform' }, .9)
    .to(est, { capa: 1, duration: 1, ease: 'power3.out', onUpdate: textos }, 1);
}

/* ---------- Névoa do jato: partículas que saem do bico ---------- */
function nevoa() {
  const tela = $('[data-nevoa]'), c = tela.getContext('2d'), N = toque ? 60 : 130, P = Array.from({ length: N }, (_, i) => ({ v: i / N, a: Math.random() - .5, s: .6 + Math.random() }));
  const dpr = Math.min(devicePixelRatio || 1, 2); let vendo = false, W = 0, H = 0;
  const medir = () => { W = tela.clientWidth; H = tela.clientHeight; tela.width = W * dpr; tela.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); };
  medir(); new ResizeObserver(medir).observe(tela);
  new IntersectionObserver(([e]) => { vendo = e.isIntersecting; }).observe(tela);
  const foto = $('.jato__foto img');
  gsap.ticker.add((t, dt) => {
    if (!vendo || !W) return;
    // posição do bico na foto (66% x 24%), descontando o corte do object-fit e o deslocamento da rolagem
    const alto = H * 1.16, k = Math.max(W / 1080, alto / 1490), px = (W - 1080 * k) * .5 + 1080 * k * .655, py = (alto - 1490 * k) * .4 + 1490 * k * .353 + (gsap.getProperty(foto, 'y') || 0) + alto * (gsap.getProperty(foto, 'yPercent') || 0) / 100;
    c.clearRect(0, 0, W, H);
    for (const q of P) {
      q.v += Math.min(dt, 50) / 1000 * q.s * .9; if (q.v > 1) { q.v -= 1; q.a = Math.random() - .5; }
      const d = q.v * 420 * k, x = px + d, y = py + q.a * d * .62 + q.v * q.v * 60 * k;
      c.globalAlpha = (1 - q.v) * .32; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, (2 + q.v * 22 * q.s) * k, 0, 6.3); c.fill();
    }
  });
}

/* ---------- Seções ---------- */
if (!calmo) {
  nevoa();
  $$('[data-sobe]').forEach(t => gsap.fromTo(t, { clipPath: 'inset(0% 0% 100% 0%)', y: '.5em' }, { clipPath: 'inset(-6% -5% -6% 0%)', y: 0, duration: .9, ease: 'expo.out', scrollTrigger: { trigger: t, start: 'top 88%' } }));
  $$('[data-rolo]').forEach(r => gsap.fromTo($('img', r), { yPercent: -13 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: r, start: 'top bottom', end: 'bottom top', scrub: true } }));
  $$('.cardapio li').forEach((l, i) => gsap.from(l, { xPercent: i % 2 ? 24 : -24, ease: 'none', scrollTrigger: { trigger: l, start: 'top 100%', end: 'top 72%', scrub: .4 } }));
  gsap.fromTo('[data-cor]', { clipPath: 'polygon(0% 0%,-30% 0%,-60% 100%,0% 100%)' }, { clipPath: 'polygon(0% 0%,140% 0%,110% 100%,0% 100%)', ease: 'none', scrollTrigger: { trigger: '.porsche', start: 'top 30%', end: 'bottom 130%', scrub: .5 } });
  gsap.fromTo('.porsche__palco > img', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.porsche', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  gsap.from('[data-logo-final]', { scale: .5, rotation: -14, opacity: 0, duration: 1, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.loja', start: 'top 65%' } });
}

// plano B: cada veículo vira um bloco com a foto em cima do piso xadrez
function semGaragem(motivo) {
  if (planoB) return;
  console.warn('garagem', motivo); planoB = true; window.__pronto = true;
  voo?.scrollTrigger?.kill(); voo?.kill();
  raiz.classList.add('js', 'sem3d'); fases.forEach(f => f.removeAttribute('style')); ScrollTrigger.refresh();
}
async function comecar() {
  if (calmo) { window.__pronto = true; return; }
  try {
    await Promise.race([Promise.all([ligarGaragem(), document.fonts.ready]), new Promise((_, n) => setTimeout(() => n(new Error('lento')), Math.max(1500, 6500 - performance.now())))]);
    if (!raiz.classList.contains('js')) return semGaragem('lento');
    window.__pronto = true; ScrollTrigger.refresh();
    if (scrollY > 60) { voo.progress(voo.scrollTrigger.progress); est.p = voo.scrollTrigger.progress; } // recarregou no meio do passeio
    acender();
  } catch (e) {
    semGaragem(e.message);
  }
}
comecar();
addEventListener('load', () => ScrollTrigger.refresh());
