import type { UsuarioAutenticado } from '../../../src/modules/auth/auth.types.js';
import { PautaScopeService } from '../../../src/modules/pautas/pauta-scope.service.js';

const scope = new PautaScopeService();
const usuario = (u: Partial<UsuarioAutenticado>) =>
  ({ id: 'u1', secretaria: null, ...u }) as UsuarioAutenticado;

describe('PautaScopeService', () => {
  it('secretaria vê só as pautas da própria secretaria', () => {
    expect(
      scope.filtro(
        usuario({
          perfil: 'SECRETARIA',
          secretaria: { id: 's-saude', nome: 'Saúde' },
        }),
      ),
    ).toEqual({ secretariaId: 's-saude' });
  });

  it('secretaria sem secretaria vinculada não vê nada', () => {
    expect(scope.filtro(usuario({ perfil: 'SECRETARIA' }))).toEqual({
      id: { in: [] },
    });
  });

  it('jornalista vê só as pautas atribuídas a ele', () => {
    expect(scope.filtro(usuario({ id: 'ana', perfil: 'JORNALISTA' }))).toEqual({
      jornalistaId: 'ana',
    });
  });

  it('editor vê todas', () => {
    expect(scope.filtro(usuario({ perfil: 'EDITOR' }))).toEqual({});
  });

  it('perfil desconhecido não vê nada (falha fechada)', () => {
    expect(
      scope.filtro(
        usuario({ perfil: 'OUTRO' as UsuarioAutenticado['perfil'] }),
      ),
    ).toEqual({ id: { in: [] } });
  });
});
