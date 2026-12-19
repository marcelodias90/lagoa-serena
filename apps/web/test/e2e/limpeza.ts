import { execSync } from 'node:child_process';

// Apaga as pautas "E2E · ..." antes (sobras de uma execução interrompida) e
// depois dos testes. A API não tem rota de exclusão, de propósito: quem limpa
// é um script da própria API, direto no banco.
function limpar() {
  execSync('pnpm --dir ../api e2e:limpar', { stdio: 'inherit' });
}

export default function globalSetup() {
  limpar();
  return limpar; // devolvida pelo setup = roda como teardown
}
