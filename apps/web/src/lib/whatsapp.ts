import type { StatusPauta } from '@lagoa/shared';
import type { PautaDetalhe } from '../api/tipos';

// Improviso até a integração oficial: um link do WhatsApp (wa.me) com a
// mensagem pronta. Sem número, o próprio WhatsApp pede para escolher o
// contato ou o grupo. Sem custo, sem aprovação da Meta e sem biblioteca.

const TEXTO_POR_STATUS: Record<StatusPauta, (p: PautaDetalhe) => string> = {
  ENVIADA: (p) =>
    `A pauta "${p.titulo}" foi recebida pela Secom. A resposta vem em até 2 dias úteis.`,
  EM_ANALISE: (p) => `A pauta "${p.titulo}" está em análise na Secom.`,
  DEVOLVIDA: (p) => {
    const pergunta = [...p.historico]
      .reverse()
      .find((e) => e.tipo === 'DEVOLVIDA')?.observacao;
    return `A Secom precisa de mais informações sobre a pauta "${p.titulo}"${
      pergunta ? `: ${pergunta}` : '.'
    }\nResponda pelo sistema.`;
  },
  ACEITA: (p) =>
    `A pauta "${p.titulo}" foi aceita pela Secom e vai virar matéria.${
      p.jornalista ? ` Jornalista: ${p.jornalista.nome}.` : ''
    }`,
  PUBLICADA: (p) =>
    `A matéria da pauta "${p.titulo}" foi publicada${
      p.linkPublicado ? `: ${p.linkPublicado}` : '.'
    }`,
  ARQUIVADA: (p) =>
    `A pauta "${p.titulo}" foi arquivada pela Secom.${
      p.motivoArquivamento ? ` Motivo: ${p.motivoArquivamento}` : ''
    }`,
};

export function mensagemWhatsApp(pauta: PautaDetalhe, urlPauta: string) {
  return [
    `*Secom · Secretaria de ${pauta.secretaria.nome}*`,
    TEXTO_POR_STATUS[pauta.status](pauta),
    `Acompanhe no sistema de pautas: ${urlPauta}`,
  ].join('\n\n');
}

export const linkWhatsApp = (texto: string) =>
  `https://wa.me/?text=${encodeURIComponent(texto)}`;
