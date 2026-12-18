// Garagem da Peléu em 3D: piso xadrez encaixado, lâmpadas no teto, grafite nas paredes e os veículos da loja
import * as T from '../vendor/three.module.min.js';

const LARG = 9.6, FUNDO = -46, ALT = 4.1;
const mix = (a, b, v) => a + (b - a) * v, lim = v => Math.min(1, Math.max(0, v)), suave = v => v * v * (3 - 2 * v);
const VERT = 'varying vec3 P;varying float D;void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;vec4 v=viewMatrix*w;D=-v.z;gl_Position=projectionMatrix*v;}';
// luz das lâmpadas do teto, que se repetem a cada 3,4 m e acendem em sequência
const LUZ = 'uniform float A;float lampada(float z){float k=abs(fract(z/3.4+.5)-.5)*3.4;return exp(-k*k*.55)*smoothstep(z-1.5,z+1.5,mix(6.,-60.,A)+0.*z)*1.;}float acesa(float z){return smoothstep(0.,3.,z-mix(4.,-60.,A));}';
const PISO = `varying vec3 P;varying float D;${LUZ}
void main(){
  vec2 u=P.xz/.82,c=floor(u),f=fract(u)-.5,a=abs(f);
  float par=mod(c.x+c.y,2.),m=max(a.x,a.y);
  float w=fwidth(m*22.)*.9,r=abs(fract(m*22.)-.5)*2.,nervura=mix(smoothstep(.28-w,.28+w,r),.62,smoothstep(.35,1.1,w));
  vec3 cor=mix(vec3(.035),vec3(.66,.67,.69),par);
  float faixa=step(3.28,abs(P.x))*step(abs(P.x),4.1);
  cor=mix(cor,mix(vec3(.62,.13,.02),vec3(.95,.27,.06),par),faixa);
  cor*=mix(.32,1.,nervura);cor*=mix(1.,.6,smoothstep(.485,.5,m));
  float l=.34+1.05*exp(-pow(abs(fract(P.z/3.4+.5)-.5)*3.4,2.)*.5);
  cor*=l*(.08+.92*acesa(P.z))*(1.-.45*smoothstep(2.,4.8,abs(P.x)));
  float n=smoothstep(9.,40.,D);gl_FragColor=vec4(mix(cor,vec3(.018,.018,.02),n),mix(.84,1.,n));
}`;
const PAREDE = `varying vec3 P;varying float D;${LUZ}
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
void main(){
  vec2 u=vec2(P.z+P.x*.0,P.y)/vec2(.8,.4);u.x+=step(1.,mod(u.y,2.))*.5;vec2 c=floor(u),f=fract(u);
  float w=fwidth(u.y)*1.2,j=smoothstep(.03,.03+w*.5+.015,f.x)*(1.-smoothstep(.955-w*.5,.97,f.x))*smoothstep(.06,.06+w+.02,f.y)*(1.-smoothstep(.92-w,.94,f.y));
  vec3 cor=vec3(.13,.145,.155)*(.75+.5*h(c))*mix(.4,1.,mix(j,.85,smoothstep(.2,.8,w)));
  float l=.42+1.*exp(-pow(abs(fract(P.z/3.4+.5)-.5)*3.4,2.)*.35);
  cor*=l*(.06+.94*acesa(P.z))*(.45+.75*smoothstep(0.,3.6,P.y));
  gl_FragColor=vec4(mix(cor,vec3(.018,.018,.02),smoothstep(9.,40.,D)),1.);
}`;

const imagem = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function textura(img, w, h) { // SVG precisa virar bitmap com tamanho definido
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function brilho(cor) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, cor); g.addColorStop(.12, cor.replace('1)', '.5)')); g.addColorStop(.4, cor.replace('1)', '.12)')); g.addColorStop(1, cor.replace('1)', '0)')); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
}

export async function criarGaragem(tela, leve, aoPerder) {
  const [nivus, moto, fusca, logo] = await Promise.all(['nivus.webp', 'moto.webp', 'fusca.webp', 'logo.svg'].map(n => imagem('img/' + n)));
  const r = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
  let escala = Math.min(devicePixelRatio || 1, leve ? 1.25 : 1.5);
  r.setClearColor('#050506');
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .1, 70), un = { A: { value: 0 } };
  cena.fog = new T.Fog('#050506', 10, 42);
  const espelho = new T.Group(); espelho.scale.y = -1; cena.add(espelho); // o mesmo cenário de cabeça para baixo, visto pelo piso
  const ambos = o => { cena.add(o); espelho.add(o.clone()); return o; };

  const piso = new T.Mesh(new T.PlaneGeometry(LARG, 56), new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: PISO, uniforms: un, transparent: true }));
  piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, -21); piso.renderOrder = 1; cena.add(piso);
  const mp = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: PAREDE, uniforms: un, side: T.DoubleSide });
  for (const s of [-1, 1]) { const p = new T.Mesh(new T.PlaneGeometry(56, ALT), mp); p.rotation.y = -s * Math.PI / 2; p.position.set(s * LARG / 2, ALT / 2, -21); cena.add(p); }

  // lâmpadas
  const lamp = [];
  for (let i = 0; i < 14; i++) {
    const z = 3.4 - i * 3.4, m = new T.MeshBasicMaterial({ color: '#fff', fog: true });
    const g = new T.Group(); g.position.set(0, ALT - .25, z);
    for (const [x, w, a] of [[-2.1, 2.5, .5], [0, 2.3, 0], [2.1, 2.5, -.5]]) { const b = new T.Mesh(new T.BoxGeometry(w, .05, .07), m); b.position.set(x, 0, Math.abs(x) * -.28); b.rotation.y = a; g.add(b); }
    ambos(g); lamp.push({ z, m });
  }

  const prop = logo.naturalWidth && logo.naturalHeight ? logo.naturalWidth / logo.naturalHeight : 1504 / 1595;
  const tl = textura(logo, Math.round(1024 * prop), 1024), arte = [];
  const grafite = (x, z, alt, gira, y = 2.05) => { const m = new T.MeshBasicMaterial({ map: tl, transparent: true, alphaTest: .02 }); const p = new T.Mesh(new T.PlaneGeometry(alt * prop, alt), m); p.position.set(x, y, z); p.rotation.y = gira; cena.add(p); arte.push({ z, m }); return p; };
  grafite(-LARG / 2 + .02, -9.5, 3.5, Math.PI / 2); grafite(LARG / 2 - .02, -20, 3.5, -Math.PI / 2); grafite(-LARG / 2 + .02, -31, 3.5, Math.PI / 2);
  const fundo = new T.Mesh(new T.PlaneGeometry(LARG, ALT), new T.MeshBasicMaterial({ color: '#f25c1a', fog: false })); fundo.position.set(0, ALT / 2, FUNDO); cena.add(fundo);
  const lf = new T.MeshBasicMaterial({ map: tl, transparent: true, fog: false }), raposa = new T.Mesh(new T.PlaneGeometry(3.5 * prop, 3.5), lf); raposa.position.set(0, ALT / 2, FUNDO + .05); cena.add(raposa);

  // veículos: fotos recortadas, de frente para a câmera, com reflexo no piso e sombra
  const sombra = brilho('rgba(0,0,0,1)'), carros = [];
  const veiculo = (img, x, z, larg, pe = 0) => {
    const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    const alt = larg * img.naturalHeight / img.naturalWidth, m = new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .01, color: '#111' });
    const p = new T.Mesh(new T.PlaneGeometry(larg, alt), m); p.position.set(x, alt / 2 - pe, z); p.renderOrder = 3; cena.add(p);
    const q = p.clone(); q.renderOrder = 0; espelho.add(q);
    const s = new T.Mesh(new T.PlaneGeometry(larg * 1.15, 1.9), new T.MeshBasicMaterial({ map: sombra, transparent: true, depthWrite: false, opacity: .95 })); s.rotation.x = -Math.PI / 2; s.position.set(x, .012, z + .1); s.renderOrder = 2; cena.add(s);
    carros.push({ z, m }); return { p, larg, alt, x, z };
  };
  const cN = veiculo(nivus, 1.15, -6.4, 4.1, .06); veiculo(moto, -1.2, -17.6, 1.75, .04); veiculo(fusca, 1.15, -28.8, 3.7, .05);
  const bf = brilho('rgba(255,246,214,1)'), farois = [[.5, .555, 1.5], [.975, .625, 1]].map(([u, v, e]) => { const f = new T.Sprite(new T.SpriteMaterial({ map: bf, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); f.position.set(cN.x + (u - .5) * cN.larg, v * cN.alt - .06, cN.z + .06); f.userData.e = e; f.renderOrder = 4; cena.add(f); return f; });

  // caminho da câmera: [progresso, x, y, z, alvoX, alvoY, alvoZ]
  const ROTA = [[0, -.5, 1.15, 1.7, 1.05, 1.15, -6.4], [.14, -.35, 1.15, -.6, 1.1, 1.05, -6.4], [.24, -.3, 1.1, -1.4, 1.1, 1.05, -6.4], [.36, -1.3, 1.25, -7.6, -.9, 1.1, -17.6], [.46, .1, 1.1, -13.1, -1.1, 1.05, -17.6], [.56, .2, 1.1, -13.9, -1.1, 1.05, -17.6], [.67, 1.3, 1.25, -19.6, .9, 1.1, -28.8], [.77, -.3, 1.1, -23.6, 1.1, .95, -28.8], [.86, -.35, 1.1, -24.4, 1.1, .95, -28.8], [.94, -1.6, 1.4, -31, 0, 1.9, FUNDO], [1, 0, 2.05, FUNDO + 2.1, 0, 2.05, FUNDO]];
  const alvo = new T.Vector3();
  let W = 0, H = 0, em = false;
  function medir() {
    const w = tela.clientWidth, h = tela.clientHeight; if (!w || !h) return;
    W = w; H = h; em = h > w; r.setPixelRatio(escala); r.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = em ? 66 : 50;
  }
  medir();
  const teto = escala; let lentos = 0, bons = 0, quadros = 0, ultimo = 0, ok = true, volta;
  tela.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; volta = setTimeout(aoPerder, 3000); });
  tela.addEventListener('webglcontextrestored', () => { clearTimeout(volta); ok = true; });
  const c1 = new T.Color();

  return {
    fim: () => { ok = false; r.dispose(); },
    desenhar({ t, p, luz, mx, my }) {
      if (!ok) return;
      const dt = t - ultimo; ultimo = t; // aparelho lento: baixa a resolução até voltar a ficar fluido
      if (++quadros > 60) { // os primeiros quadros ainda compilam os shaders
        if (dt > .045 && dt < .3) { bons = 0; if (++lentos > 24 && escala > .6) { escala *= .78; lentos = 0; medir(); } }
        else { if (lentos) lentos--; if (dt < .02 && escala < teto && ++bons > 240) { escala = Math.min(teto, escala * 1.15); bons = 0; medir(); } }
      }
      if (tela.clientWidth !== W || tela.clientHeight !== H) medir();
      un.A.value = luz;
      const frente = mix(4, -60, luz), acende = z => lim((z - frente) / 3);
      for (const l of lamp) { const a = acende(l.z), pisca = a > 0 && a < 1 ? .35 + .65 * Math.abs(Math.sin(t * 40 + l.z)) : 1; l.m.color.setScalar(.03 + a * pisca * .97); }
      for (const a of arte) a.m.color.setScalar(.05 + acende(a.z) * .75);
      for (const c of carros) c.m.color.setScalar(.07 + acende(c.z) * 1.0);
      const far = lim(luz * 5 - .3);
      for (const f of farois) f.scale.setScalar(f.userData.e * far * (1 + Math.sin(t * 1.7) * .03));
      let i = 1; while (i < ROTA.length - 1 && p > ROTA[i][0]) i++;
      const a = ROTA[i - 1], b = ROTA[i], v = suave(lim((p - a[0]) / (b[0] - a[0]))), q = k => mix(a[k], b[k], v);
      // em pé, a câmera se aproxima do eixo do veículo e o quadro sobe para dar lugar ao texto
      const puxa = em ? .72 : 0, fim = lim((p - .9) / .1);
      cam.position.set(mix(q(1), q(4), puxa) + mx * .22, q(2) + my * .1 + Math.sin(t * .6) * .012, q(3) + (em ? .4 * (1 - fim) : 0));
      alvo.set(q(4), q(5), q(6)); cam.lookAt(alvo);
      const dx = em ? 0 : -.15 * (1 - fim), dy = em ? .17 * (1 - fim) : .02;
      cam.setViewOffset(W, H, W * dx, H * dy, W, H); cam.updateProjectionMatrix();
      lf.color.copy(c1.setScalar(1));
      r.render(cena, cam);
    },
  };
}
