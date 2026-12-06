/* Simulador *0001#: telemovel de teclas que fala com /api/simulador. */
(() => {
  'use strict';

  const CODIGO = '*0001#';

  const $ = (id) => document.getElementById(id);
  const body = $('body');
  const softL = $('softL');
  const softR = $('softR');
  const phoneEl = $('phone');

  // ------------------------------------------------------------ cartao SIM
  // sessionStorage: cada separador pode ter o seu SIM (cliente e irmao lado a
  // lado). localStorage: o ultimo usado, para quando se reabre a app.
  function lerSim() {
    for (const store of [sessionStorage, localStorage]) {
      try {
        const sim = JSON.parse(store.getItem('simulador.sim') || 'null');
        if (sim && /^8\d{8}$/.test(sim.phone)) return { phone: sim.phone };
      } catch {
        /* sem armazenamento */
      }
    }
    const phone = '84' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
    return { phone };
  }

  function gravarSim() {
    for (const store of [sessionStorage, localStorage]) {
      try {
        store.setItem('simulador.sim', JSON.stringify(sim));
      } catch {
        /* sem armazenamento */
      }
    }
  }

  const sim = lerSim();
  gravarSim();

  // ----------------------------------------------------------------- estado
  const st = {
    mode: 'idle', // idle | dial | wait | ussd | done | inbox | sms | sim | simnum | call | ring | voz
    dial: '',
    ussd: { text: '', input: '', pin: false },
    sessionId: null,
    inbox: [],
    unread: 0,
    sel: 0,
    open: null,
    note: '',
    chamada: null, // chamada de voz a tocar ou em curso
    fila: null, // chamada que chegou a meio de uma sessao USSD
    legenda: '',
    pin: null, // em chamada de contribuicao: os digitos do PIN ja premidos
    ultimaChamada: null,
    inicio: 0,
  };

  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function horas() {
    return new Intl.DateTimeFormat('pt-PT', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Maputo',
    }).format(new Date());
  }

  function data() {
    return new Intl.DateTimeFormat('pt-PT', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      timeZone: 'Africa/Maputo',
    }).format(new Date());
  }

  function quando(iso) {
    return new Intl.DateTimeFormat('pt-PT', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Maputo',
    }).format(new Date(iso));
  }

  /** Primeira linha do ecra USSD a negrito, como no telemovel real. */
  function ussdHtml(text) {
    const [first, ...rest] = String(text).split('\n');
    return `<span class="title">${esc(first)}</span>${esc(rest.join('\n'))}`;
  }

  // ----------------------------------------------------------------- render
  function render() {
    $('clock').textContent = horas();
    $('mail').hidden = st.unread === 0;
    let html = '';
    let l = '';
    let r = '';

    switch (st.mode) {
      case 'idle':
        html = `<div class="idle">
          <div class="op">NER</div>
          <div class="big">${horas()}</div>
          <div class="small">${esc(data())}</div>
          ${st.unread ? `<div class="note">✉ ${st.unread} mensage${st.unread > 1 ? 'ns novas' : 'm nova'}</div>` : ''}
          ${st.note ? `<div class="small">${esc(st.note)}</div>` : ''}
        </div>`;
        l = 'Mensagens';
        r = 'SIM';
        break;

      case 'dial':
        html = `Marque:<div class="dial-number">${esc(st.dial)}</div>`;
        l = 'Chamar';
        r = 'Apagar';
        break;

      case 'wait':
        html = `<div class="idle"><div>${esc(st.dial || CODIGO)}</div><div class="small">A executar…</div></div>`;
        r = 'Cancelar';
        break;

      case 'call':
        html = `<div class="idle"><div>A chamar</div><div class="big" style="font-size:20px">${esc(st.dial)}</div><div class="small">Chamadas de voz não\nestão no simulador.</div></div>`;
        r = 'Terminar';
        break;

      case 'ussd': {
        const shown = st.ussd.pin ? '*'.repeat(st.ussd.input.length) : esc(st.ussd.input);
        const modo = st.ussd.texto ? '<span class="modo">Abc</span>' : '';
        html = `${ussdHtml(st.ussd.text)}<span class="input">${shown}<span class="caret"></span>${modo}</span>`;
        l = 'Enviar';
        r = st.ussd.input ? 'Apagar' : 'Cancelar';
        break;
      }

      case 'done':
        html = ussdHtml(st.ussd.text);
        l = 'OK';
        break;

      case 'inbox':
        if (st.inbox.length === 0) {
          html = '<span class="title">Mensagens</span>Sem mensagens.';
        } else {
          html =
            '<span class="title">Mensagens</span>' +
            st.inbox
              .map(
                (m, i) =>
                  `<span class="row${i === st.sel ? ' sel' : ''}${m.read ? '' : ' unread'}">${esc(m.from)} ${quando(m.at)}</span>`,
              )
              .join('');
          l = 'Abrir';
        }
        r = 'Voltar';
        break;

      case 'sms':
        html = `<span class="title">${esc(st.open.from)}</span><span class="small">${quando(st.open.at)}</span>\n\n${esc(st.open.body)}`;
        r = 'Voltar';
        break;

      case 'sim':
        html = `<span class="title">Cartão SIM</span>Número: ${sim.phone}\n\n1 Mudar número`;
        r = 'Voltar';
        break;

      case 'ring':
        html = `<div class="idle"><div class="small">Chamada recebida</div><div class="op ringing">☎</div><div><strong>IGREJA SUST.</strong></div><div class="small">${esc(st.chamada.titulo)}</div></div>`;
        l = 'Atender';
        r = 'Rejeitar';
        break;

      case 'voz': {
        const seg = Math.floor((Date.now() - st.inicio) / 1000);
        const tempo = `${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`;
        const pin = st.pin === null ? '' : `<span class="input">PIN: ${'*'.repeat(st.pin.length)}<span class="caret"></span></span>`;
        html = `<span class="title">IGREJA SUST. · ${tempo}</span><span class="legenda">${esc(st.legenda)}</span>${pin}`;
        r = 'Terminar';
        break;
      }

      case 'simnum':
        html = `<span class="title">Novo número</span>9 dígitos, começa por 8:<span class="input">${esc(st.dial)}<span class="caret"></span></span>`;
        l = 'Gravar';
        r = st.dial ? 'Apagar' : 'Voltar';
        break;
    }

    body.innerHTML = html;
    softL.textContent = l;
    softR.textContent = r;
    const sel = body.querySelector('.row.sel');
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  }

  // ------------------------------------------------------------------- USSD
  async function enviarUssd(text) {
    st.mode = 'wait';
    render();
    try {
      const res = await fetch('/api/simulador/ussd', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: st.sessionId, phone: sim.phone, text }),
      });
      const ecra = await res.json();
      st.ussd = { text: ecra.text, input: '', pin: Boolean(ecra.pin), texto: Boolean(ecra.texto) };
      st.mode = ecra.end ? 'done' : 'ussd';
      if (ecra.end) {
        st.sessionId = null;
        setTimeout(pollSms, 400);
      }
    } catch {
      st.ussd = { text: 'Erro de ligação.\nTente de novo.', input: '', pin: false };
      st.mode = 'done';
      st.sessionId = null;
    }
    render();
    body.scrollTop = 0;
  }

  function iniciar() {
    if (st.dial === CODIGO || /^\*.*#$/.test(st.dial)) {
      st.sessionId = Math.random().toString(36).slice(2) + Date.now().toString(36);
      enviarUssd(st.dial);
    } else if (st.dial) {
      st.mode = 'call';
      render();
    }
  }

  function idle(note = '') {
    st.mode = 'idle';
    st.dial = '';
    st.sessionId = null;
    st.note = note;
    render();
    // Chamada que chegou durante o USSD: toca agora.
    if (st.fila) {
      const chamada = st.fila;
      st.fila = null;
      tocar(chamada);
    }
  }

  // ---------------------------------------------------------- chamadas de voz
  // Para pessoas com deficiencia visual: a hora marcada o telemovel toca, a
  // voz le a mensagem e a pessoa responde com as teclas.
  let toque = null;
  let perdida = null;

  async function pollChamadas() {
    try {
      const res = await fetch(`/api/simulador/chamadas?phone=${sim.phone}`, { cache: 'no-store' });
      const { chamada } = await res.json();
      if (!chamada) return;
      if (['ring', 'voz', 'wait', 'ussd', 'dial', 'simnum'].includes(st.mode)) st.fila = st.fila || chamada;
      else tocar(chamada);
    } catch {
      /* tenta no proximo ciclo */
    }
  }

  /**
   * Duplo clique no ecra: toca ja uma chamada qualquer. Para o pitch, sem
   * esperar pela hora marcada nem pelo painel.
   */
  async function chamadaAleatoria() {
    if (['ring', 'voz', 'wait', 'ussd', 'dial', 'simnum'].includes(st.mode)) return;
    try {
      const anterior = st.ultimaChamada ? `&anterior=${st.ultimaChamada}` : '';
      const res = await fetch(`/api/simulador/chamadas?phone=${sim.phone}&aleatoria=1${anterior}`, {
        cache: 'no-store',
      });
      const { chamada } = await res.json();
      if (chamada) tocar(chamada);
    } catch {
      /* sem ligacao: nao toca */
    }
  }

  $('screen').addEventListener('dblclick', (e) => {
    e.preventDefault();
    chamadaAleatoria();
  });

  function tocar(chamada) {
    st.chamada = chamada;
    st.ultimaChamada = chamada.id;
    st.pin = null;
    st.mode = 'ring';
    render();
    pararToque();
    const ring = () => {
      bip([0, 0.25, 0.5], 880);
      phoneEl.classList.remove('buzz');
      void phoneEl.offsetWidth;
      phoneEl.classList.add('buzz');
      if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
    };
    ring();
    toque = setInterval(ring, 2200);
    perdida = setTimeout(() => {
      pararToque();
      idle('Chamada perdida');
    }, 30_000);
  }

  function pararToque() {
    clearInterval(toque);
    clearTimeout(perdida);
    toque = perdida = null;
  }

  function atender() {
    pararToque();
    st.mode = 'voz';
    st.inicio = Date.now();
    const chamada = st.chamada;
    // Bom dia, uma palavra: ouve-se e a chamada termina sozinha.
    const depois = chamada.soOuvir ? () => st.chamada === chamada && desligar() : null;
    falar(chamada.mensagem, chamada.audio, depois);
  }

  function desligar(note = 'Chamada terminada') {
    pararToque();
    calar();
    st.chamada = null;
    st.pin = null;
    idle(note);
  }

  let audio = null;
  let fimFala = null;

  function calar() {
    clearTimeout(fimFala);
    if (audio) audio.pause();
    audio = null;
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  function vozPt() {
    const vozes = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    return (
      vozes.find((v) => v.lang === 'pt-PT') ||
      vozes.find((v) => v.lang === 'pt-MZ') ||
      vozes.find((v) => v.lang && v.lang.startsWith('pt')) ||
      null
    );
  }

  /** Le o texto (ou toca o MP3) e mostra-o como legenda. */
  function falar(texto, url, depois) {
    calar();
    st.legenda = texto;
    render();
    const acabou = () => depois && depois();
    if (url) {
      audio = new Audio(url);
      audio.onended = acabou;
      audio.play().catch(() => falar(texto, null, depois));
      return;
    }
    const voz = vozPt();
    if (window.speechSynthesis && voz) {
      const u = new SpeechSynthesisUtterance(texto);
      u.voice = voz;
      u.lang = voz.lang;
      u.rate = 0.95;
      u.onend = acabou;
      speechSynthesis.speak(u);
    } else {
      // Sem voz portuguesa neste aparelho: fica a legenda no ecra.
      fimFala = setTimeout(acabou, Math.max(3000, texto.length * 70));
    }
  }

  async function teclaNaChamada(tecla) {
    const chamada = st.chamada;
    try {
      const res = await fetch('/api/simulador/chamadas', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phone: sim.phone, chamadaId: chamada.id, tecla }),
      });
      const { fala, audio: url, fim, pin } = await res.json();
      if (st.chamada !== chamada) return;
      st.pin = pin ? '' : null;
      falar(fala, url, fim ? () => st.chamada === chamada && desligar() : null);
      if (fim) setTimeout(pollSms, 500);
    } catch {
      falar('Sem ligação. Tente de novo.', null);
    }
  }

  // -------------------------------------------------------------------- SMS
  async function pollSms() {
    try {
      const res = await fetch(`/api/simulador/sms?phone=${sim.phone}`, { cache: 'no-store' });
      const { data, unread } = await res.json();
      if (unread > st.unread) avisar();
      st.inbox = data;
      st.unread = unread;
      if (st.mode === 'idle' || st.mode === 'inbox') render();
      else $('mail').hidden = st.unread === 0;
    } catch {
      /* servidor em baixo: tenta no proximo ciclo */
    }
  }

  let audioCtx = null;

  function bip(tempos, freq) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const ctx = audioCtx;
      tempos.forEach((t) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.06, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.14);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + t);
        o.stop(ctx.currentTime + t + 0.15);
      });
    } catch {
      /* sem audio */
    }
  }

  function avisar() {
    if (st.mode === 'voz') return;
    phoneEl.classList.remove('buzz');
    void phoneEl.offsetWidth;
    phoneEl.classList.add('buzz');
    bip([0, 0.18], 1320);
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
  }

  function abrirSms(i) {
    const m = st.inbox[i];
    if (!m) return;
    st.open = m;
    st.mode = 'sms';
    if (!m.read) {
      m.read = true;
      st.unread = Math.max(0, st.unread - 1);
      fetch('/api/simulador/sms', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phone: sim.phone, id: m.id }),
      }).catch(() => {});
    }
    render();
    body.scrollTop = 0;
  }

  // ----------------------------------------------------------------- teclas
  const isChar = (k) => /^[0-9*#]$/.test(k);

  // Escrita de texto como num telemovel de teclas: carregar varias vezes na
  // mesma tecla muda a letra. Maiuscula no inicio de cada palavra.
  const LETRAS = { 1: ".-'", 2: 'abc', 3: 'def', 4: 'ghi', 5: 'jkl', 6: 'mno', 7: 'pqrs', 8: 'tuv', 9: 'wxyz', 0: ' ' };
  let ultimaTecla = null;
  let ultimoToque = 0;

  function maiuscula(texto, letra) {
    return texto === '' || texto.endsWith(' ') ? letra.toUpperCase() : letra;
  }

  function escreverLetra(k) {
    const letras = LETRAS[k];
    if (!letras) return;
    const u = st.ussd;
    const agora = Date.now();
    if (k === ultimaTecla && agora - ultimoToque < 900 && letras.length > 1 && u.input) {
      const antes = u.input.slice(0, -1);
      const actual = u.input.slice(-1).toLowerCase();
      const seguinte = letras[(letras.indexOf(actual) + 1) % letras.length];
      u.input = antes + maiuscula(antes, seguinte);
    } else if (u.input.length < 40) {
      u.input += maiuscula(u.input, letras[0]);
    }
    ultimaTecla = k;
    ultimoToque = agora;
  }

  function press(k) {
    switch (st.mode) {
      case 'idle':
        if (isChar(k)) {
          st.mode = 'dial';
          st.dial = k;
        } else if (k === 'sl' || k === 'ok') {
          st.mode = 'inbox';
          st.sel = 0;
        } else if (k === 'sr') {
          st.mode = 'sim';
        }
        st.note = '';
        break;

      case 'dial':
        if (isChar(k) && st.dial.length < 20) st.dial += k;
        else if (k === 'sr') st.dial = st.dial.slice(0, -1);
        else if (k === 'call' || k === 'sl' || k === 'ok') return iniciar();
        else if (k === 'end') return idle();
        if (!st.dial) return idle();
        break;

      case 'wait':
        if (k === 'end' || k === 'sr') return idle();
        return;

      case 'call':
        if (k === 'end' || k === 'sr' || k === 'sl' || k === 'ok') return idle();
        return;

      case 'ussd':
        if (st.ussd.texto && /^[0-9]$/.test(k)) escreverLetra(k);
        else if (isChar(k) && !st.ussd.texto && st.ussd.input.length < 12) st.ussd.input += k;
        else if (k === 'sr') {
          if (!st.ussd.input) return idle('Sessão cancelada');
          st.ussd.input = st.ussd.input.slice(0, -1);
        } else if (k === 'sl' || k === 'ok' || k === 'call') {
          if (st.ussd.input) return enviarUssd(st.ussd.input);
          return;
        } else if (k === 'end') return idle('Sessão cancelada');
        else if (k === 'up') return (body.scrollTop -= 40);
        else if (k === 'down') return (body.scrollTop += 40);
        break;

      case 'done':
        if (k === 'up') return (body.scrollTop -= 40);
        if (k === 'down') return (body.scrollTop += 40);
        if (k === 'sl' || k === 'ok' || k === 'end' || k === 'sr') return idle();
        return;

      case 'inbox':
        if (k === 'up') st.sel = Math.max(0, st.sel - 1);
        else if (k === 'down') st.sel = Math.min(st.inbox.length - 1, st.sel + 1);
        else if (k === 'sl' || k === 'ok') return abrirSms(st.sel);
        else if (k === 'sr' || k === 'end') return idle();
        break;

      case 'sms':
        if (k === 'up') return (body.scrollTop -= 40);
        if (k === 'down') return (body.scrollTop += 40);
        if (k === 'sr') st.mode = 'inbox';
        else if (k === 'end') return idle();
        break;

      case 'ring':
        if (k === 'sl' || k === 'ok' || k === 'call') return atender();
        if (k === 'sr' || k === 'end') return desligar('Chamada rejeitada');
        return;

      case 'voz':
        if (/^[0-9*#]$/.test(k)) {
          bip([0], 950);
          if (st.pin === null) return teclaNaChamada(k);
          if (!/^[0-9]$/.test(k)) return;
          st.pin += k;
          render();
          if (st.pin.length === 4) {
            const pin = st.pin;
            st.pin = null;
            calar();
            st.legenda = 'A processar o pagamento…';
            render();
            return teclaNaChamada(`PIN:${pin}`);
          }
          return;
        }
        if (k === 'sr' || k === 'end') return desligar();
        return;

      case 'sim':
        if (k === '1') {
          st.mode = 'simnum';
          st.dial = '';
        } else if (k === 'sr' || k === 'end') return idle();
        break;

      case 'simnum':
        if (/^[0-9]$/.test(k) && st.dial.length < 9) st.dial += k;
        else if (k === 'sr') {
          if (!st.dial) st.mode = 'sim';
          st.dial = st.dial.slice(0, -1);
        } else if (k === 'sl' || k === 'ok') {
          if (!/^8\d{8}$/.test(st.dial)) return;
          sim.phone = st.dial;
          gravarSim();
          st.inbox = [];
          st.unread = 0;
          pollSms();
          return idle('Número gravado');
        } else if (k === 'end') return idle();
        break;
    }
    render();
  }

  function flash(k) {
    const el = document.querySelector(`[data-key="${CSS.escape(k)}"]`);
    if (!el) return;
    el.classList.add('pressed');
    setTimeout(() => el.classList.remove('pressed'), 120);
  }

  document.querySelectorAll('[data-key]').forEach((el) => {
    el.addEventListener('click', () => press(el.dataset.key));
  });

  const MAPA = {
    Enter: 'call',
    Backspace: 'sr',
    Delete: 'sr',
    Escape: 'end',
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'sl',
    ArrowRight: 'sr',
    ' ': 'ok',
  };

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Num ecra de texto, as letras do computador escrevem directamente.
    if (st.mode === 'ussd' && st.ussd.texto && /^[\p{L} ]$/u.test(e.key)) {
      e.preventDefault();
      if (st.ussd.input.length < 40) st.ussd.input += e.key === ' ' ? ' ' : maiuscula(st.ussd.input, e.key);
      ultimaTecla = null;
      render();
      return;
    }
    let k = MAPA[e.key] || (isChar(e.key) ? e.key : null);
    if (!k) return;
    // Enter no menu e "Enviar"; na marcacao e "Chamar".
    if (k === 'call' && !['dial', 'ring'].includes(st.mode)) k = 'ok';
    e.preventDefault();
    flash(k === 'ok' && e.key === 'Enter' ? 'call' : k);
    press(k);
  });

  // --------------------------------------------------- tamanho e instalacao
  function ajustar() {
    const wrap = $('wrap');
    const scale = Math.min(1.15, (window.innerHeight - 60) / 640, (window.innerWidth - 32) / 300);
    wrap.style.transform = `scale(${scale})`;
    wrap.style.width = `${300 * scale}px`;
    wrap.style.height = `${640 * scale}px`;
    wrap.style.transformOrigin = 'top left';
  }
  window.addEventListener('resize', ajustar);
  ajustar();


  // As vozes do navegador chegam depois do arranque.
  if (window.speechSynthesis) speechSynthesis.getVoices();

  render();
  pollSms();
  pollChamadas();
  setInterval(() => {
    pollSms();
    pollChamadas();
  }, 3000);
  setInterval(() => {
    if (st.mode === 'idle') render();
    else $('clock').textContent = horas();
    // Em chamada so muda o contador, para nao mexer na legenda.
    if (st.mode === 'voz') {
      const seg = Math.floor((Date.now() - st.inicio) / 1000);
      const t = body.querySelector('.title');
      if (t) t.textContent = `IGREJA SUST. · ${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`;
    }
  }, 1000);
})();
