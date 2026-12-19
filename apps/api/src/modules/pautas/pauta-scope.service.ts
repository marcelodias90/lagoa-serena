import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { UsuarioAutenticado } from '../auth/auth.types.js';

// ÚNICO ponto que decide quais pautas um usuário enxerga.
// Toda consulta de pauta (lista, detalhe, ações, relatório) parte deste filtro.
// Pauta fora do filtro responde 404, e não 403, para não revelar que existe.
@Injectable()
export class PautaScopeService {
  filtro(usuario: UsuarioAutenticado): Prisma.PautaWhereInput {
    switch (usuario.perfil) {
      case 'EDITOR':
        return {}; // a Secom vê todas
      case 'JORNALISTA':
        return { jornalistaId: usuario.id }; // só as atribuídas a ele
      case 'SECRETARIA':
        // Sem secretaria vinculada não vê nada (cadastro incompleto).
        return usuario.secretaria
          ? { secretariaId: usuario.secretaria.id }
          : { id: { in: [] } };
      default:
        return { id: { in: [] } }; // perfil desconhecido: nada (falha fechada)
    }
  }
}
