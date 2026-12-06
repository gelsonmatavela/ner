'use client';

import { useEffect, useRef, useState } from 'react';
import { VideoOff } from 'lucide-react';
import { useTranslations } from 'next-intl';

/**
 * A sala de video da consulta, servida pelo Jitsi da propria igreja.
 *
 * Auto-alojado e nao o meet.jit.si publico: sao consultas de psicologia, e o
 * video nao tem de passar por servidores de terceiros.
 *
 * O NOME DA SALA E A FECHADURA. O Jitsi deixa entrar quem souber o endereco,
 * por isso o backend gera nomes com 32 hex de entropia, so os revela dez
 * minutos antes da hora e apaga-os quando a sessao termina. Este componente
 * nunca inventa um nome -- recebe o que a API deu, ou nao abre.
 *
 * O `external_api.js` vem do nosso servidor Jitsi e e carregado em tempo de
 * execucao, nao no build: se o servidor estiver em baixo, mostra-se um aviso
 * em vez de um ecra preto sem explicacao.
 */
interface VideoRoomProps {
  room: string;
  /** Nome a mostrar aos outros participantes. */
  displayName: string;
}

declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (
      dominio: string,
      opcoes: Record<string, unknown>,
    ) => {
      dispose: () => void;
    };
  }
}

type EstadoDoScript = 'a-carregar' | 'pronto' | 'falhou';

export function VideoRoom({ room, displayName }: VideoRoomProps) {
  const t = useTranslations('therapy.video');
  const caixa = useRef<HTMLDivElement>(null);
  const [script, setScript] = useState<EstadoDoScript>('a-carregar');

  // O endereco do nosso Jitsi. Sem ele configurado nao ha sala nenhuma.
  const base = process.env['NEXT_PUBLIC_JITSI_URL'];

  // Nao haver servidor configurado sabe-se ao renderizar -- deriva-se, nao se
  // guarda em estado. Poe-lo num efeito fazia o ecra desenhar-se uma vez "a
  // carregar" antes de admitir que nunca ia carregar nada.
  const fase = !base || script === 'falhou' ? 'indisponivel' : script;

  useEffect(() => {
    if (!base) return;

    let api: { dispose: () => void } | null = null;
    let cancelado = false;

    function arrancar() {
      if (cancelado || !caixa.current || !window.JitsiMeetExternalAPI) return;

      api = new window.JitsiMeetExternalAPI(new URL(base as string).host, {
        roomName: room,
        parentNode: caixa.current,
        userInfo: { displayName },
        configOverwrite: {
          prejoinPageEnabled: false,
          disableDeepLinking: true,
          // Nao gravar nada, de lado nenhum. Uma consulta nao se arquiva sem
          // que as duas pessoas o saibam e o queiram.
          fileRecordingsEnabled: false,
          liveStreamingEnabled: false,
        },
        interfaceConfigOverwrite: {
          SHOW_JITSI_WATERMARK: false,
          SHOW_BRAND_WATERMARK: false,
          DISABLE_VIDEO_BACKGROUND: true,
          TOOLBAR_BUTTONS: [
            'microphone',
            'camera',
            'desktop',
            'fullscreen',
            'hangup',
            'tileview',
            'settings',
          ],
        },
      });

      setScript('pronto');
    }

    if (window.JitsiMeetExternalAPI) {
      arrancar();
    } else {
      const elemento = document.createElement('script');
      elemento.src = `${base.replace(/\/$/, '')}/external_api.js`;
      elemento.async = true;
      elemento.onload = arrancar;
      elemento.onerror = () => {
        if (!cancelado) setScript('falhou');
      };
      document.body.appendChild(elemento);
    }

    return () => {
      cancelado = true;
      api?.dispose();
    };
  }, [base, room, displayName]);

  if (fase === 'indisponivel') {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-lg bg-surface-container p-10 text-center">
        <VideoOff className="size-10 text-on-surface-variant" aria-hidden />
        <p className="text-title-small text-on-surface">{t('unavailable')}</p>
        <p className="max-w-md text-body-medium text-on-surface-variant">{t('unavailableHint')}</p>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-lg bg-surface-container-highest">
      {fase === 'a-carregar' ? (
        <p
          className="absolute inset-0 flex items-center justify-center text-body-medium text-on-surface-variant"
          aria-live="polite"
        >
          {t('connecting')}
        </p>
      ) : null}
      <div ref={caixa} className="h-[70vh] min-h-96 w-full" />
    </div>
  );
}
