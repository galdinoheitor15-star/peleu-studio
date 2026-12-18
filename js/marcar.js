// Tela de agendamento: serviço, dia, hora e previsão de retirada
import { LOJA } from './config.js';
import { modo, agendar, ocupadas, horariosLivres, janela, percurso, totalMin, iso, deIso, agora, expediente, porExtenso, horaCurta, linkPedido, retirada, nomes } from './agenda.js';

const $ = s => document.querySelector(s);
const form = $('[data-form]'), caixaDias = $('[data-dias]'), caixaHoras = $('[data-horas]'), rotHoras = $('[data-horas-rot]'), resumo = $('[data-resumo]'), erro = $('[data-erro]'), enviar = $('[data-enviar]'), feito = $('[data-feito]');
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
let data = '', inicio = '', ocupa = [], falhou = false, mes = new Date(agora().getFullYear(), agora().getMonth(), 1), ultimoZap = '#';

$('[data-servicos]').innerHTML = LOJA.servicos.map(s => `<label><input type="checkbox" name="servico" value="${s.id}"><span>${s.nome}</span></label>`).join('');
const escolhidos = () => [...form.querySelectorAll('[name=servico]:checked')].map(i => i.value);
const livres = d => (falhou ? [] : horariosLivres(d, escolhidos(), ocupa));

async function carregar() {
  try { ocupa = await ocupadas(); falhou = false; } catch { falhou = true; }
  desenhar();
}
function desenharMes() {
  const [de, ate] = janela(), a = mes.getFullYear(), m = mes.getMonth(), servico = escolhidos().length > 0;
  $('[data-mes-nome]').textContent = `${MESES[m]} de ${a}`;
  $('[data-mes="-1"]').setAttribute('aria-disabled', iso(mes) <= de);
  $('[data-mes="1"]').setAttribute('aria-disabled', iso(new Date(a, m + 1, 1)) > ate);
  let h = '<span></span>'.repeat(mes.getDay());
  for (let d = 1, n = new Date(a, m + 1, 0).getDate(); d <= n; d++) {
    const s = iso(new Date(a, m, d)), ok = s >= de && s <= ate && !!expediente(s) && (!servico || livres(s).length > 0);
    h += `<button type="button" data-dia="${s}" aria-label="${porExtenso(s)}${ok ? '' : ', sem vaga'}" aria-pressed="${s === data}" ${ok ? '' : 'disabled'}>${d}</button>`;
  }
  const foco = document.activeElement?.dataset?.dia;
  caixaDias.innerHTML = h;
  if (foco) caixaDias.querySelector(`[data-dia="${foco}"]`)?.focus({ preventScroll: true });
}
function desenhar() {
  const ids = escolhidos(), horas = data && ids.length ? livres(data) : [];
  if (data && ids.length && !horas.length) data = '';
  if (!horas.includes(inicio)) inicio = '';
  desenharMes();
  rotHoras.textContent = falhou ? 'Não consegui carregar a agenda. Verifique a internet e tente de novo, ou chame no WhatsApp.' : !ids.length ? 'Escolha um serviço para ver as vagas.' : !data ? 'Escolha um dia no calendário.' : `Horários para trazer o carro, ${porExtenso(data)}:`;
  caixaHoras.innerHTML = data ? horas.map(h => `<label><input type="radio" name="hora" value="${h}" ${h === inicio ? 'checked' : ''}><span>${horaCurta(h)}</span></label>`).join('') : '';
  desenharResumo();
}
function desenharResumo() {
  resumo.hidden = !(data && inicio);
  if (!resumo.hidden) { const f = percurso(data, inicio, totalMin(escolhidos())).at(-1); $('[data-traz]').textContent = `${porExtenso(data)}, às ${horaCurta(inicio)}`; $('[data-busca]').textContent = `${porExtenso(f.data)}, às ${horaCurta(f.fim)}`; }
  dispatchEvent(new Event('agenda-mudou'));
}
const avisar = t => { erro.textContent = t; };

form.addEventListener('change', e => {
  avisar('');
  if (e.target.name === 'servico') desenhar();
  if (e.target.name === 'hora') { inicio = e.target.value; desenharResumo(); }
});
form.addEventListener('input', e => { if (e.target.hasAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); avisar(''); } });
form.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mes && b.getAttribute('aria-disabled') !== 'true') { mes = new Date(mes.getFullYear(), mes.getMonth() + Number(b.dataset.mes), 1); desenharMes(); }
  if (b.dataset.dia) { data = b.dataset.dia; inicio = ''; avisar(''); desenhar(); }
});
addEventListener('escolher-servico', e => { form.querySelectorAll('[name=servico]').forEach(i => { i.checked = e.detail.includes(i.value); }); mostrarForm(); desenhar(); });

const ERROS = { NOME: ['nome', 'Escreva seu nome.'], WHATSAPP: ['whatsapp', 'Confira o WhatsApp: faltam números ou o DDD.'], CARRO: ['carro', 'Escreva o modelo do carro.'] };
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (enviar.disabled) return;
  if (!escolhidos().length) return avisar('Escolha pelo menos um serviço.');
  if (!data) return avisar('Escolha o dia no calendário.');
  if (!inicio) return avisar('Escolha a hora de trazer o carro.');
  enviar.disabled = true; enviar.textContent = 'Reservando...'; avisar('');
  try {
    const a = await agendar({ cliente: Object.fromEntries(['nome', 'whatsapp', 'carro', 'obs'].map(n => [n, form.elements[n].value])), data, inicio, servicos: escolhidos() }), r = retirada(a);
    ultimoZap = linkPedido(a);
    $('[data-feito-zap]').href = ultimoZap;
    $('[data-feito-txt]').textContent = `${nomes(a.servicos).join(', ')}\nVocê traz o ${a.cliente.carro} ${porExtenso(a.data)}, às ${horaCurta(a.inicio)}.\nPrevisão de retirada: ${porExtenso(r.data)}, às ${horaCurta(r.fim)}.\nCódigo ${a.codigo}\n\n${modo === 'demo' ? 'Envie a mensagem para a loja: o horário só vale depois que ela responder.' : 'Guardamos a sua vaga. Envie a mensagem para a loja confirmar e passar o valor.'}`;
    form.hidden = true; feito.hidden = false; feito.focus(); data = inicio = ''; await carregar();
  } catch (x) {
    const c = ERROS[x.message];
    if (c) { const i = form.elements[c[0]]; avisar(c[1]); i.setAttribute('aria-invalid', 'true'); i.focus(); }
    else if (x.message === 'OCUPADO') { inicio = ''; await carregar(); avisar('Esse horário acabou de ser ocupado. Escolha outro.'); }
    else avisar('Não consegui reservar. Verifique a internet e tente de novo.');
  } finally { enviar.disabled = false; enviar.textContent = 'Reservar horário'; }
});
function mostrarForm() { form.hidden = false; feito.hidden = true; dispatchEvent(new Event('agenda-mudou')); }
$('[data-outro]').addEventListener('click', () => { mostrarForm(); desenhar(); form.querySelector('[name=servico]').focus(); });
// outra pessoa pode ter marcado enquanto a página estava em segundo plano
document.addEventListener('visibilitychange', () => { if (!document.hidden && !form.hidden) carregar(); });
desenhar(); carregar();
