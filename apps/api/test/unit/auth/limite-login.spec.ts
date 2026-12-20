import { describe, expect, it } from 'vitest';
import {
  LimiteLoginService,
  LimiteTentativas,
} from '../../../src/modules/auth/limite-login.js';

const MIN = 60_000;

function comRelogio(maximo = 3, janela = 15 * MIN) {
  let agora = 1_000_000;
  const limite = new LimiteTentativas(maximo, janela, () => agora);
  return { limite, avancar: (ms: number) => (agora += ms) };
}

describe('LimiteTentativas', () => {
  it('libera até o máximo de falhas e bloqueia a partir dele', () => {
    const { limite } = comRelogio(3);
    limite.registrarFalha('a');
    limite.registrarFalha('a');
    expect(limite.esperaRestante('a')).toBe(0);
    limite.registrarFalha('a');
    expect(limite.esperaRestante('a')).toBe(15 * MIN);
  });

  it('o bloqueio acaba quando a janela termina', () => {
    const { limite, avancar } = comRelogio(3);
    for (let i = 0; i < 3; i++) limite.registrarFalha('a');
    avancar(10 * MIN);
    expect(limite.esperaRestante('a')).toBe(5 * MIN);
    avancar(5 * MIN);
    expect(limite.esperaRestante('a')).toBe(0);
  });

  it('falhas antigas expiram com a janela e a contagem recomeça', () => {
    const { limite, avancar } = comRelogio(3);
    limite.registrarFalha('a');
    limite.registrarFalha('a');
    avancar(15 * MIN);
    limite.registrarFalha('a');
    limite.registrarFalha('a');
    expect(limite.esperaRestante('a')).toBe(0);
  });

  it('cada chave tem a sua contagem, e zerar libera', () => {
    const { limite } = comRelogio(2);
    limite.registrarFalha('a');
    limite.registrarFalha('a');
    expect(limite.esperaRestante('b')).toBe(0);
    limite.zerar('a');
    expect(limite.esperaRestante('a')).toBe(0);
  });
});

describe('LimiteLoginService', () => {
  it('5 falhas bloqueiam o e-mail; login certo antes disso zera a contagem', () => {
    const s = new LimiteLoginService();
    for (let i = 0; i < 4; i++) s.registrarFalha('ana@x', '1.1.1.1');
    s.registrarSucesso('ana@x');
    for (let i = 0; i < 4; i++) s.registrarFalha('ana@x', '1.1.1.1');
    expect(s.espera('ana@x', '1.1.1.1')).toBe(0);
    s.registrarFalha('ana@x', '1.1.1.1');
    expect(s.espera('ana@x', '2.2.2.2')).toBeGreaterThan(0); // vale de qualquer IP
  });

  it('20 falhas do mesmo IP bloqueiam o IP, mesmo variando o e-mail', () => {
    const s = new LimiteLoginService();
    for (let i = 0; i < 20; i++) s.registrarFalha(`u${i}@x`, '9.9.9.9');
    expect(s.espera('nova@x', '9.9.9.9')).toBeGreaterThan(0);
    expect(s.espera('nova@x', '8.8.8.8')).toBe(0);
  });
});
