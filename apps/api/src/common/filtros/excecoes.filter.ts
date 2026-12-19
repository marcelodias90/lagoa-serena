import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';

// Mensagens padrão (em inglês) do Nest e dos pacotes, trocadas por texto
// que o assessor entende no celular. Mensagens nossas, já em português,
// passam intactas.
const PADRAO_POR_STATUS: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Requisição inválida.',
  [HttpStatus.UNAUTHORIZED]: 'Faça login para continuar.',
  [HttpStatus.FORBIDDEN]: 'Você não tem permissão para esta ação.',
  [HttpStatus.NOT_FOUND]: 'Recurso não encontrado.',
  [HttpStatus.CONFLICT]: 'Conflito com o estado atual do recurso.',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Muitas tentativas. Aguarde um pouco.',
};

const MENSAGEM_CSRF =
  'Requisição bloqueada por segurança: ela não veio do site da Secom.';
const MENSAGEM_ERRO_INTERNO =
  'Erro inesperado no servidor. Tente novamente em instantes.';

function ehMensagemPadrao(mensagem: unknown, status: number): boolean {
  if (typeof mensagem !== 'string') return false;
  const textoHttp = (HttpStatus[status] ?? '').toLowerCase().replace(/_/g, ' ');
  return (
    mensagem.toLowerCase() === textoHttp || // "Unauthorized", "Not Found"...
    /^Cannot (GET|POST|PUT|PATCH|DELETE) /.test(mensagem) // rota inexistente
  );
}

@Catch()
export class ExcecoesFilter implements ExceptionFilter {
  private readonly logger = new Logger(ExcecoesFilter.name);

  catch(excecao: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (!(excecao instanceof HttpException)) {
      this.logger.error(excecao instanceof Error ? excecao.stack : excecao);
      res.status(500).json({ statusCode: 500, message: MENSAGEM_ERRO_INTERNO });
      return;
    }

    const status = excecao.getStatus();
    const original = excecao.getResponse();
    const corpo: Record<string, unknown> =
      typeof original === 'object' && original !== null
        ? { ...original }
        : { message: original };
    corpo.statusCode = status;

    if (
      status === HttpStatus.FORBIDDEN &&
      typeof corpo.message === 'string' &&
      corpo.message.startsWith('Cross-origin request detected')
    ) {
      corpo.message = MENSAGEM_CSRF;
    } else if (ehMensagemPadrao(corpo.message, status)) {
      corpo.message = PADRAO_POR_STATUS[status] ?? corpo.message;
    }
    delete corpo.error; // "Unauthorized", "Bad Request": repete o status em inglês

    res.status(status).json(corpo);
  }
}
