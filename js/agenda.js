// Agenda da Peléu Studio. Um carro ocupa uma vaga da entrega até a retirada, às vezes por dias.
// Com LOJA.firebase preenchido usa o Firestore; sem ele, guarda neste navegador (demonstração).
//   agendamentos/{id}  dados do cliente. Público só cria; só a loja lê.
//   ocupacoes/{id}     mesmo id, só datas e horas ocupadas. Leitura pública.
//   bloqueios/{id}     folgas e horários fechados. Leitura pública, escrita só da loja.
import { LOJA, SERVICO } from './config.js';

export const modo = LOJA.firebase ? 'firebase' : 'demo';

/* ---------- Datas ---------- */
export const minutos = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
export const hora = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
export const somaDias = (s, n) => { const d = deIso(s); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
export const expediente = s => (LOJA.fechado.includes(s) ? null : LOJA.horarios[deIso(s).getDay()]);
export function agora(t = new Date()) { // data e hora em São Paulo, mesmo que o cliente esteja em outro fuso
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: LOJA.fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t).map(x => [x.type, Number(x.value)]));
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute);
}
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const porExtenso = s => { const d = deIso(s); return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
export const horaCurta = h => h.replace(/^0/, '').replace(':00', 'h').replace(':', 'h');

/* ---------- Regras ---------- */
export const totalMin = ids => ids.reduce((t, i) => t + (SERVICO[i]?.min || 0), 0);

// Gasta o tempo de trabalho a partir da entrega, só dentro do expediente. Devolve as faixas em que o carro usa a vaga.
export function percurso(data, inicio, total) {
  const faixas = []; let d = data, t = minutos(inicio), falta = total;
  for (let i = 0; falta > 0 && i < 60; i++) {
    const e = expediente(d);
    if (e) {
      const de = Math.max(t, minutos(e[0])), ate = Math.min(minutos(e[1]), de + falta);
      if (ate > de) { faixas.push({ data: d, inicio: hora(de), fim: hora(ate) }); falta -= ate - de; }
    }
    d = somaDias(d, 1); t = 0;
  }
  return falta > 0 ? [] : faixas;
}

// ocupadas: [{ data, inicio, fim, bloqueio? }]
export function cabe(faixas, ocupadas) {
  return faixas.length > 0 && faixas.every(f => {
    const a = minutos(f.inicio), z = minutos(f.fim), outras = ocupadas.filter(o => o.data === f.data && minutos(o.inicio) < z && minutos(o.fim) > a);
    if (outras.some(o => o.bloqueio)) return false;
    // o pico de carros só pode mudar no começo de alguma faixa
    return [a, ...outras.map(o => minutos(o.inicio)).filter(m => m > a)].every(m => outras.filter(o => minutos(o.inicio) <= m && minutos(o.fim) > m).length < LOJA.vagas);
  });
}

export function horariosLivres(data, ids, ocupadas, ref = agora()) {
  const e = expediente(data), total = totalMin(ids);
  if (!e || !total) return [];
  const abre = minutos(e[0]), fecha = minutos(e[1]), dia = deIso(data), minimo = new Date(ref.getTime() + LOJA.antecedenciaHoras * 36e5), r = [];
  const longo = total >= LOJA.longoMin, ultimo = longo ? minutos(LOJA.entregaLongaAte) : fecha - total;
  for (let t = abre; t <= ultimo; t += LOJA.intervaloMin) {
    if (new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 0, t) < minimo) continue;
    if (cabe(percurso(data, hora(t), total), ocupadas)) r.push(hora(t));
  }
  return r;
}

export function janela(ref = agora()) { const de = iso(ref); return [de, somaDias(de, LOJA.diasAFrente)]; }

/* ---------- Validação ---------- */
const DATA = /^\d{4}-\d{2}-\d{2}$/, HORA = /^([01]\d|2[0-3]):[0-5]\d$/, digitos = s => String(s || '').replace(/\D/g, '');
const faixaOk = f => !!f && DATA.test(f.data) && HORA.test(f.inicio) && HORA.test(f.fim) && f.inicio < f.fim;
// Qualquer visitante pode gravar um pedido: registro estragado é descartado para não derrubar a agenda.
const pedidoOk = a => !!a && DATA.test(a.data) && HORA.test(a.inicio) && !!a.cliente && ['nome', 'whatsapp', 'carro'].every(k => typeof a.cliente[k] === 'string') && Array.isArray(a.servicos) && Array.isArray(a.faixas) && a.faixas.length > 0 && a.faixas.every(faixaOk);
// carro cancelado ou já entregue libera a vaga
export const ocupa = a => a.status !== 'cancelado' && a.status !== 'concluido';
const codigo = () => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return 'PS-' + [...crypto.getRandomValues(new Uint8Array(4))].map(n => c[n % c.length]).join(''); };
const deBloqueio = b => ({ data: b.data, inicio: b.inicio, fim: b.fim, bloqueio: true });

/* ---------- Demonstração: localStorage ---------- */
const KA = 'peleu_agendamentos', KB = 'peleu_bloqueios', KL = 'peleu_painel';
const ouvintes = new Set(), ouvLogin = new Set();
const ler = k => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const gravar = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); ouvintes.forEach(f => f()); };
if (typeof window !== 'undefined') window.addEventListener('storage', () => ouvintes.forEach(f => f()));
const observa = (k, cb) => { const f = () => cb(ler(k)); ouvintes.add(f); f(); return () => ouvintes.delete(f); };
const demo = {
  async ocupadas() { return [...ler(KA).filter(a => pedidoOk(a) && ocupa(a)).flatMap(a => a.faixas), ...ler(KB).map(deBloqueio)]; },
  async salvar(a) { const id = crypto.randomUUID(); gravar(KA, [...ler(KA), { ...a, id }]); return id; },
  ouvirPedidos: (_de, cb) => observa(KA, cb),
  ouvirBloqueios: (_de, cb) => observa(KB, cb),
  async status(id, status) { gravar(KA, ler(KA).map(a => (a.id === id ? { ...a, status } : a))); },
  async bloquear(b) { gravar(KB, [...ler(KB), { ...b, id: crypto.randomUUID() }]); },
  async liberar(id) { gravar(KB, ler(KB).filter(b => b.id !== id)); },
  async entrar(_e, s) { if (s !== LOJA.senhaDemo) throw new Error('SENHA'); sessionStorage.setItem(KL, '1'); ouvLogin.forEach(f => f(true)); },
  async sair() { sessionStorage.removeItem(KL); ouvLogin.forEach(f => f(false)); },
  aoLogar(cb) { ouvLogin.add(cb); cb(sessionStorage.getItem(KL) === '1'); },
};

/* ---------- Firebase, carregado só quando configurado ---------- */
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
let pronto = null;
const fb = () => {
  pronto ??= Promise.all(['app', 'firestore', 'auth'].map(m => import(`${FB}firebase-${m}.js`))).then(async ([app, fs, au]) => {
    const a = app.getApps()[0] || app.initializeApp(LOJA.firebase);
    if (LOJA.appCheck) { const ac = await import(`${FB}firebase-app-check.js`); ac.initializeAppCheck(a, { provider: new ac.ReCaptchaV3Provider(LOJA.appCheck), isTokenAutoRefreshEnabled: true }); }
    return { fs, au, db: fs.getFirestore(a), auth: au.getAuth(a) }; });
  pronto.catch(() => { pronto = null; }); // sem internet agora: a próxima tentativa carrega de novo
  return pronto;
};
const escuta = (col, de, cb, erro) => { fb().then(({ fs, db }) => fs.onSnapshot(fs.query(fs.collection(db, col), fs.where('data', '>=', de)), r => cb(r.docs.map(d => ({ ...d.data(), id: d.id }))), erro)).catch(erro); };
const nuvem = {
  async ocupadas() {
    const { fs, db } = await fb(), de = somaDias(janela()[0], -30); // um serviço longo pode ter começado antes de hoje
    const [o, b] = await Promise.all(['ocupacoes', 'bloqueios'].map(c => fs.getDocs(fs.query(fs.collection(db, c), fs.where('data', '>=', de)))));
    return [...o.docs.map(d => d.data()).filter(d => ocupa(d) && Array.isArray(d.faixas)).flatMap(d => d.faixas.filter(faixaOk)), ...b.docs.map(d => d.data()).filter(faixaOk).map(deBloqueio)];
  },
  async salvar(a) {
    const { fs, db } = await fb(), ref = fs.doc(fs.collection(db, 'agendamentos')), l = fs.writeBatch(db);
    l.set(ref, a); l.set(fs.doc(db, 'ocupacoes', ref.id), { data: a.data, faixas: a.faixas, status: a.status });
    await l.commit(); return ref.id;
  },
  ouvirPedidos: (de, cb, erro) => escuta('agendamentos', de, cb, erro),
  ouvirBloqueios: (de, cb, erro) => escuta('bloqueios', de, cb, erro),
  async status(id, status) { const { fs, db } = await fb(), l = fs.writeBatch(db); ['agendamentos', 'ocupacoes'].forEach(c => l.update(fs.doc(db, c, id), { status })); await l.commit(); },
  async bloquear(b) { const { fs, db } = await fb(); await fs.addDoc(fs.collection(db, 'bloqueios'), b); },
  async liberar(id) { const { fs, db } = await fb(); await fs.deleteDoc(fs.doc(db, 'bloqueios', id)); },
  async entrar(e, s) { const { au, auth } = await fb(); try { await au.signInWithEmailAndPassword(auth, e, s); } catch (x) { throw new Error(x.code === 'auth/network-request-failed' ? 'REDE' : 'SENHA'); } },
  async sair() { const { au, auth } = await fb(); await au.signOut(auth); },
  aoLogar(cb, erro) { fb().then(({ au, auth }) => au.onAuthStateChanged(auth, u => cb(!!u))).catch(erro); },
};
const motor = modo === 'firebase' ? nuvem : demo;
// sem internet o Firestore guarda a gravação e nunca responde: depois de 15 s, avisa
const prazo = f => { let t; return Promise.race([f, new Promise((_, n) => { t = setTimeout(() => n(new Error('REDE')), 15000); })]).finally(() => clearTimeout(t)); };

/* ---------- API ---------- */
export const ocupadas = () => motor.ocupadas();
export async function agendar({ cliente, data, inicio, servicos }) {
  const nome = String(cliente?.nome || '').trim(), zap = digitos(cliente?.whatsapp), carro = String(cliente?.carro || '').trim();
  if (nome.length < 2) throw new Error('NOME');
  if (zap.length < 10 || zap.length > 13) throw new Error('WHATSAPP');
  if (carro.length < 2) throw new Error('CARRO');
  if (!servicos?.length || servicos.length > 7 || !servicos.every(i => SERVICO[i])) throw new Error('SERVICO');
  const [de, ate] = janela();
  // confere de novo: alguém pode ter reservado enquanto o cliente preenchia
  if (!DATA.test(data) || data < de || data > ate || !horariosLivres(data, servicos, await motor.ocupadas()).includes(inicio)) throw new Error('OCUPADO');
  const a = { codigo: codigo(), criadoEm: new Date().toISOString(), status: 'pendente', cliente: { nome: nome.slice(0, 80), whatsapp: zap, carro: carro.slice(0, 80), obs: String(cliente.obs || '').trim().slice(0, 400) }, data, inicio, servicos, faixas: percurso(data, inicio, totalMin(servicos)) };
  return { ...a, id: await prazo(motor.salvar(a)) };
}
export const ouvirPedidos = (de, cb, erro) => motor.ouvirPedidos(de, l => cb(l.filter(pedidoOk)), erro);
export const ouvirBloqueios = (de, cb, erro) => motor.ouvirBloqueios(de, l => cb(l.filter(faixaOk)), erro);
export const mudarStatus = (id, s) => prazo(motor.status(id, s)); // pendente | confirmado | concluido | cancelado
export const bloquear = b => prazo(motor.bloquear(b));
export const liberar = id => prazo(motor.liberar(id));
export const entrar = (e, s) => motor.entrar(e, s);
export const sair = () => motor.sair();
export const aoLogar = (cb, erro) => motor.aoLogar(cb, erro);

/* ---------- WhatsApp ---------- */
export const nomes = ids => ids.map(i => SERVICO[i]?.nome || i);
export const retirada = a => a.faixas.at(-1);
export function linkPedido(a) {
  const r = retirada(a);
  return `https://wa.me/${LOJA.whatsapp}?text=${encodeURIComponent(`Olá! Quero confirmar este horário, escolhido no site:\n\n*${a.cliente.nome}*, ${a.cliente.carro}\n${nomes(a.servicos).map(n => `• ${n}`).join('\n')}\n\nEntrega: ${porExtenso(a.data)}, às ${horaCurta(a.inicio)}\nPrevisão de retirada: ${porExtenso(r.data)}, às ${horaCurta(r.fim)}${a.cliente.obs ? `\n\nObs.: ${a.cliente.obs}` : ''}\n\nCódigo: ${a.codigo}`)}`;
}
export function linkCliente(a) {
  const n = digitos(a.cliente.whatsapp);
  return `https://wa.me/${n.length <= 11 ? '55' + n : n}?text=${encodeURIComponent(`Oi, ${a.cliente.nome.split(' ')[0]}! Aqui é da Peléu Studio. Sobre o horário de ${porExtenso(a.data)}, às ${horaCurta(a.inicio)}, para o ${a.cliente.carro}: `)}`;
}
