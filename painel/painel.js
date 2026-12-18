// Painel da loja: pedidos novos, quem chega, quem está na loja e horários fechados
import { LOJA } from '../js/config.js';
import { modo, entrar, sair, aoLogar, ocupa, ouvirPedidos, ouvirBloqueios, mudarStatus, bloquear, liberar, cabe, iso, agora, somaDias, deIso, porExtenso, horaCurta, expediente, retirada, nomes, linkCliente } from '../js/agenda.js';

const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const est = { dia: iso(agora()), peds: [], bls: [], confirmando: null };
let ligado = false;
const ROT = { pendente: 'Pendente', confirmado: 'Confirmado', concluido: 'Entregue' };
const fone = n => { const d = String(n).replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : esc(n); };
const falha = t => { const f = $('[data-falha]'); f.textContent = t; f.hidden = !t; };
const tenta = f => f.then(() => falha('')).catch(() => { falha('Não consegui salvar. Verifique a internet e tente de novo.'); desenhar(); });
const ativos = () => est.peds.filter(p => p.status !== 'cancelado');
const usa = (p, d) => p.faixas.some(f => f.data === d);

function cartao(p) {
  const r = retirada(p), outros = [...est.peds.filter(x => ocupa(x) && x.id !== p.id).flatMap(x => x.faixas), ...est.bls.map(b => ({ ...b, bloqueio: true }))];
  const acoes = est.confirmando === p.id ? `<span>Cancelar mesmo?</span><button class="nao" data-ac="cancelado" data-id="${esc(p.id)}">Sim, cancelar</button><button data-ac="voltar">Não</button>`
    : `${p.status === 'pendente' ? `<button class="sim" data-ac="confirmado" data-id="${esc(p.id)}">Confirmar</button>` : ''}${p.status === 'confirmado' ? `<button data-ac="concluido" data-id="${esc(p.id)}">Entregue ao cliente</button>` : ''}<a href="${esc(linkCliente(p))}" target="_blank" rel="noopener">WhatsApp</a>${p.status !== 'concluido' ? `<button class="nao" data-ac="perguntar" data-id="${esc(p.id)}">Cancelar</button>` : ''}`;
  return `<article class="ped ped--${esc(p.status)}"><div class="ped__topo"><span>${esc(p.cliente.carro)}</span><span>${ROT[p.status] || ''}</span></div><div>${esc(p.cliente.nome)}, ${fone(p.cliente.whatsapp)}</div><div>${esc(nomes(p.servicos).join(', '))}</div><small>Chega ${porExtenso(p.data)}, ${horaCurta(p.inicio)}. Sai ${porExtenso(r.data)}, ${horaCurta(r.fim)}.</small>${p.cliente.obs ? `<small>Obs.: ${esc(p.cliente.obs)}</small>` : ''}${p.status === 'pendente' && !cabe(p.faixas, outros) ? '<span class="alerta">Atenção: passa do número de vagas ou cai em horário fechado.</span>' : ''}<div class="ped__acoes">${acoes}</div></article>`;
}
const lista = (l, vazio) => l.map(cartao).join('') || `<p class="vazio">${vazio}</p>`;
function desenhar() {
  const d = est.dia, hoje = iso(agora()), porHora = (a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio);
  const pend = est.peds.filter(p => p.status === 'pendente' && retirada(p).data >= hoje).sort(porHora);
  $('[data-n-pend]').textContent = pend.length || ''; $('[data-n-pend]').hidden = !pend.length;
  document.title = `${pend.length ? `(${pend.length}) ` : ''}Agenda | Peléu Studio`;
  $('[data-pendentes]').innerHTML = lista(pend, 'Nenhum pedido novo.');
  $('[data-titulo]').textContent = `${d === hoje ? 'Hoje, ' : ''}${porExtenso(d)}`;
  const seg = somaDias(d, -((deIso(d).getDay() + 6) % 7));
  $('[data-semana]').innerHTML = Array.from({ length: 7 }, (_, i) => { const s = somaDias(seg, i), n = ativos().filter(p => usa(p, s)).length; return `<button type="button" data-ir="${s}" aria-pressed="${s === d}" aria-label="${porExtenso(s)}, ${n} ${n === 1 ? 'carro' : 'carros'}"><small>${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'][i]}</small><b>${deIso(s).getDate()}</b><i>${'<span></span>'.repeat(Math.min(n, 4))}</i></button>`; }).join('');
  $('[data-chegam]').innerHTML = lista(ativos().filter(p => p.data === d).sort(porHora), expediente(d) ? 'Nenhum carro chega neste dia.' : 'A loja não abre neste dia.');
  $('[data-ficam]').innerHTML = lista(ativos().filter(p => p.data < d && retirada(p).data >= d && p.status !== 'concluido').sort(porHora), 'Nenhum carro de dias anteriores.');
  $('[data-fechados]').innerHTML = est.bls.filter(b => b.data === d).map(b => `<div class="ped"><div class="ped__topo"><span>${horaCurta(b.inicio)} às ${horaCurta(b.fim)}</span></div>${b.motivo ? `<div>${esc(b.motivo)}</div>` : ''}<div class="ped__acoes"><button data-ac="liberar" data-id="${esc(b.id)}">Reabrir horário</button></div></div>`).join('') || '<p class="vazio">Nenhum horário fechado neste dia.</p>';
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const { ac, id, passo, ir } = b.dataset;
  if (passo) est.dia = somaDias(est.dia, Number(passo));
  else if (ir) est.dia = ir;
  else if (ac === 'perguntar') est.confirmando = id;
  else if (ac === 'voltar') est.confirmando = null;
  else if (ac === 'liberar') return tenta(liberar(id));
  else if (ac) { est.confirmando = null; return tenta(mudarStatus(id, ac)); }
  else if ('sair' in b.dataset) return sair().then(() => location.reload());
  else return;
  desenhar();
});
$('[data-fechar]').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.elements, er = $('[data-erro-fechar]');
  if (!(f.inicio.value < f.fim.value)) { er.textContent = 'A hora final precisa ser depois da inicial.'; return; }
  er.textContent = '';
  tenta(bloquear({ data: est.dia, inicio: f.inicio.value, fim: f.fim.value, motivo: f.motivo.value.trim() }).then(() => { f.motivo.value = ''; }));
});
$('[data-form-login]').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target.elements, er = $('[data-erro-login]'); er.textContent = '';
  try { await entrar(f.email.value.trim(), f.senha.value); } catch (x) { er.textContent = x.message === 'SENHA' ? 'E-mail ou senha não conferem.' : 'Sem conexão. Tente de novo.'; if (modo === 'demo') er.textContent = 'Senha incorreta.'; }
});
$('[data-email]').hidden = modo === 'demo'; $('[data-demo]').hidden = modo !== 'demo';
aoLogar(ok => {
  $('[data-login]').hidden = ok; $('[data-painel]').hidden = !ok;
  if (!ok) { if (ligado) location.reload(); return; } // saiu em outra aba ou a sessão venceu
  if (ligado) return;
  ligado = true;
  const de = somaDias(iso(agora()), -60), erro = () => falha('Não consegui carregar a agenda. Verifique a internet e recarregue a página.');
  ouvirPedidos(de, l => { est.peds = l; desenhar(); }, erro); ouvirBloqueios(de, l => { est.bls = l; desenhar(); }, erro);
}, () => { $('[data-login]').hidden = false; $('[data-erro-login]').textContent = 'Sem conexão. Recarregue a página.'; });
