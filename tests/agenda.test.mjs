import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const caixa = new Map(), sessao = new Map();
const guarda = m => ({ getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) });
globalThis.localStorage = guarda(caixa); globalThis.sessionStorage = guarda(sessao);
const A = await import('../js/agenda.js');
const { LOJA } = await import('../js/config.js');
const cedo = new Date(2027, 0, 4, 0, 0), SEG = '2027-01-11', SAB = '2027-01-16', DOM = '2027-01-17';
beforeEach(() => { caixa.clear(); sessao.clear(); });
const dia = d => { let s = A.somaDias(A.iso(A.agora()), 1); while (A.deIso(s).getDay() !== d || !A.expediente(s)) s = A.somaDias(s, 1); return s; };
const cliente = { nome: 'Ana', whatsapp: '(11) 98888-7777', carro: 'MT-03 2024', obs: '' };

test('serviço curto cabe no mesmo dia, a partir das 8h30', () => assert.deepEqual(A.horariosLivres(SEG, ['lavagem'], [], cedo), ['08:30', '09:30', '10:30', '11:30', '12:30', '13:30']));
test('sábado é dia cheio e domingo não abre', () => {
  assert.equal(A.horariosLivres(SAB, ['lavagem'], [], cedo).length, 6); assert.deepEqual(A.horariosLivres(DOM, ['lavagem'], [], cedo), []);
});
test('polimento no sábado pula o domingo', () => assert.deepEqual(A.percurso(SAB, '08:30', 1140), [{ data: SAB, inicio: '08:30', fim: '18:00' }, { data: '2027-01-18', inicio: '08:30', fim: '18:00' }]));
test('serviço longo entra até 10h30', () => assert.deepEqual(A.horariosLivres(SEG, ['higienizacao'], [], cedo), ['08:30', '09:30', '10:30']));
test('três serviços curtos se somam', () => assert.deepEqual(A.horariosLivres(SEG, ['ar', 'motor', 'cera'], [], cedo).at(-1), '14:30'));
test('vagas e bloqueio', () => {
  const f = { data: SEG, inicio: '08:30', fim: '18:00' };
  assert.ok(A.cabe([f], [f])); assert.ok(!A.cabe([f], [f, f])); assert.ok(!A.cabe([f], [{ ...f, bloqueio: true }]));
});
test('agendar ocupa a vaga, cancelar e entregar liberam', async () => {
  const p = { cliente, data: dia(2), inicio: '08:30', servicos: ['polimento'] }, a = await A.agendar(p), b = await A.agendar(p);
  assert.match(a.codigo, /^PS-[A-Z2-9]{4}$/);
  await assert.rejects(A.agendar(p), /OCUPADO/);
  await A.mudarStatus(a.id, 'cancelado'); const c = await A.agendar(p);
  await assert.rejects(A.agendar(p), /OCUPADO/);
  await A.mudarStatus(b.id, 'concluido'); await A.agendar(p); assert.ok(c.id);
});
test('recusa dados inválidos', async () => {
  const p = { cliente, data: dia(2), inicio: '08:30', servicos: ['lavagem'] };
  for (const [x, e] of [[{ cliente: { ...cliente, nome: '' } }, /NOME/], [{ cliente: { ...cliente, whatsapp: '9' } }, /WHATSAPP/], [{ cliente: { ...cliente, carro: '' } }, /CARRO/], [{ servicos: ['x'] }, /SERVICO/], [{ inicio: '08:00' }, /OCUPADO/], [{ data: '2020-01-06' }, /OCUPADO/]]) await assert.rejects(A.agendar({ ...p, ...x }), e);
});
test('mensagem vai para a Peléu com entrega e retirada', async () => {
  const t = decodeURIComponent(A.linkPedido(await A.agendar({ cliente, data: dia(1), inicio: '09:30', servicos: ['lavagem', 'cera'] })));
  for (const x of [LOJA.whatsapp, 'MT-03 2024', 'Lavagem detalhada', 'Enceramento', 'segunda', 'às 9h30', 'Previsão de retirada', 'às 14h30']) assert.ok(t.includes(x), x);
});
test('painel: senha errada é recusada', async () => { await assert.rejects(A.entrar('', '0'), /SENHA/); await A.entrar('', LOJA.senhaDemo); });
