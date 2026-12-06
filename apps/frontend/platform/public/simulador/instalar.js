/* Botao "Instalar no telemovel" (PWA), partilhado pelo telemovel e pelo painel.
 * Sempre visivel: se o navegador oferecer a instalacao, abre-a; senao mostra
 * como se faz a mao, para o botao nunca "desaparecer" a meio do pitch. */
(() => {
  'use strict';
  const botao = document.getElementById('install');
  if (!botao) return;
  if (window.matchMedia('(display-mode: standalone)').matches) return;

  let pedido = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pedido = e;
  });
  window.addEventListener('appinstalled', () => {
    botao.hidden = true;
  });

  const css = document.createElement('style');
  css.textContent = `.instalar-ajuda {
  max-width: 340px;
  border: 0;
  border-radius: 16px;
  padding: 22px 22px 18px;
  color: #1b2440;
  font-family: 'DM Sans', system-ui, sans-serif;
  box-shadow: 0 24px 48px -16px rgba(18, 26, 46, 0.45);
}

.instalar-ajuda::backdrop { background: rgba(18, 26, 46, 0.35); }

.instalar-ajuda h2 { margin: 0 0 10px; font-size: 17px; }

.instalar-ajuda p { margin: 0 0 10px; font-size: 14px; line-height: 1.45; }

.instalar-ajuda button {
  margin-top: 6px;
  width: 100%;
  padding: 10px;
  border-radius: 999px;
  background: #1f3a68;
  color: #fff;
  font-weight: 600;
}`;
  document.head.appendChild(css);

  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const ajuda = document.createElement('dialog');
  ajuda.className = 'instalar-ajuda';
  ajuda.innerHTML = `
    <h2>Instalar no telemóvel</h2>
    ${
      ios
        ? '<p>No Safari, toque em <b>Partilhar</b> e depois em <b>Adicionar ao ecrã principal</b>.</p>'
        : '<p>No Chrome, abra o menu <b>⋮</b> e toque em <b>Instalar aplicação</b> (ou <b>Adicionar ao ecrã inicial</b>).</p>'
    }
    <p>O simulador fica com ícone próprio e abre em ecrã inteiro.</p>
    <form method="dialog"><button>Entendi</button></form>`;
  document.body.appendChild(ajuda);

  botao.hidden = false;
  botao.addEventListener('click', async () => {
    if (!pedido) return ajuda.showModal();
    pedido.prompt();
    await pedido.userChoice;
    pedido = null;
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/simulador-sw.js', { scope: '/simulador' }).catch(() => {});
  }
})();
