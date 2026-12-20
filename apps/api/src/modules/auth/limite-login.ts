import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const QUINZE_MINUTOS = 15 * 60_000;

// Conta FALHAS por chave numa janela fixa, que começa na primeira falha.
// Atingido o máximo, a chave fica bloqueada até a janela acabar.
// Fica em memória: com mais de uma instância da API, o contador iria para
// o Redis (ou o banco). Para uma prefeitura com uma instância, basta.
export class LimiteTentativas {
  private readonly registros = new Map<
    string,
    { falhas: number; expiraEm: number }
  >();

  constructor(
    private readonly maximo: number,
    private readonly janelaMs: number,
    private readonly agora: () => number = Date.now,
  ) {}

  // Milissegundos até liberar; 0 = pode tentar.
  esperaRestante(chave: string): number {
    const r = this.registros.get(chave);
    if (!r) return 0;
    const restante = r.expiraEm - this.agora();
    if (restante <= 0) {
      this.registros.delete(chave);
      return 0;
    }
    return r.falhas >= this.maximo ? restante : 0;
  }

  registrarFalha(chave: string): void {
    const agora = this.agora();
    const r = this.registros.get(chave);
    if (r && r.expiraEm > agora) r.falhas++;
    else
      this.registros.set(chave, { falhas: 1, expiraEm: agora + this.janelaMs });
    this.limparVencidos(agora);
  }

  zerar(chave: string): void {
    this.registros.delete(chave);
  }

  // Evita que o mapa cresça sem fim com chaves esquecidas.
  private limparVencidos(agora: number) {
    if (this.registros.size < 1000) return;
    for (const [chave, r] of this.registros) {
      if (r.expiraEm <= agora) this.registros.delete(chave);
    }
  }
}

// Só falhas contam: quem entra certo várias vezes ao dia nunca é bloqueado.
// - por e-mail (5 em 15 min): trava quem tenta adivinhar a senha de alguém;
// - por IP (20 em 15 min): trava quem testa muitos e-mails da mesma máquina.
// Trade-off aceito: alguém pode bloquear o e-mail de outra pessoa errando a
// senha de propósito, mas só por 15 minutos.
@Injectable()
export class LimiteLoginService {
  readonly porEmail = new LimiteTentativas(5, QUINZE_MINUTOS);
  readonly porIp = new LimiteTentativas(20, QUINZE_MINUTOS);

  // Milissegundos até poder tentar de novo; 0 = liberado.
  espera(email: string, ip: string): number {
    return Math.max(
      this.porEmail.esperaRestante(email),
      this.porIp.esperaRestante(ip),
    );
  }

  registrarFalha(email: string, ip: string): void {
    this.porEmail.registrarFalha(email);
    this.porIp.registrarFalha(ip);
  }

  registrarSucesso(email: string): void {
    this.porEmail.zerar(email);
  }
}

export class LoginBloqueado extends HttpException {
  constructor(esperaMs: number) {
    const minutos = Math.ceil(esperaMs / 60_000);
    super(
      `Muitas tentativas de login sem sucesso. Aguarde ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'} e tente de novo.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
