import { SetMetadata } from '@nestjs/common';
import type { Perfil } from '@lagoa/shared';

export const PERFIS_KEY = 'perfis';

// @Roles('EDITOR') ou @Roles('EDITOR', 'JORNALISTA') na rota ou no controller.
// Sem @Roles, qualquer usuário logado acessa.
export const Roles = (...perfis: Perfil[]) => SetMetadata(PERFIS_KEY, perfis);
