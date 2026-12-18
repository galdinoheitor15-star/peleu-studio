// Peléu Studio: contatos, horários, vagas e serviços. O site e o painel leem deste arquivo.
export const LOJA = {
  nome: 'Peléu Studio',
  whatsapp: '5511993625118', // (11) 99362-5118, do link do Instagram e da ficha do Google
  fuso: 'America/Sao_Paulo',

  // 0 = domingo ... 6 = sábado. null = fechado. Fonte: ficha do Google em 18/12/2026.
  horarios: { 0: null, 1: ['08:30', '18:00'], 2: ['08:30', '18:00'], 3: ['08:30', '18:00'], 4: ['08:30', '18:00'], 5: ['08:30', '18:00'], 6: ['08:30', '18:00'] },
  // Sem agendamento pelo site nestas datas. CONFIRMAR com a loja.
  fechado: ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01', '2027-01-02'],

  vagas: 2, // ESTIMATIVA: veículos atendidos ao mesmo tempo. CONFIRMAR com a loja.
  intervaloMin: 60, // de quanto em quanto tempo um veículo pode ser entregue
  longoMin: 480, // a partir deste tempo de trabalho, o serviço conta como longo
  entregaLongaAte: '10:30', // serviço longo: o veículo entra até esta hora
  antecedenciaHoras: 3,
  diasAFrente: 60,

  // min = tempo de trabalho em minutos. Um dia tem 570. ESTIMATIVAS: CONFIRMAR com a loja.
  servicos: [
    { id: 'lavagem', nome: 'Lavagem detalhada', min: 240 },
    { id: 'polimento', nome: 'Polimento', min: 1140 },
    { id: 'higienizacao', nome: 'Higienização interna', min: 480 },
    { id: 'ar', nome: 'Higienização do ar-condicionado', min: 60 },
    { id: 'motor', nome: 'Lavagem de motor', min: 60 },
    { id: 'cera', nome: 'Enceramento', min: 60 },
  ],

  // Agenda compartilhada. Enquanto for null, o site roda em demonstração (veja FIREBASE.md).
  firebase: null,
  appCheck: '', // chave de site do reCAPTCHA v3, contra pedidos feitos por robôs (FIREBASE.md, passo 8)
  senhaDemo: '1234', // senha do painel no modo demonstração
};
export const SERVICO = Object.fromEntries(LOJA.servicos.map(s => [s.id, s]));
