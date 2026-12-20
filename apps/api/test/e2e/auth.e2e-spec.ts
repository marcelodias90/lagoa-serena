import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configurarApp } from '../../src/app.setup.js';
import { Roles } from '../../src/modules/auth/roles.decorator.js';

// Rota só para o teste: prova que o RolesGuard roda depois da autenticação.
@Controller('teste-perfil')
class RotaSoEditor {
  @Roles('EDITOR')
  @Get()
  ok() {
    return { ok: true };
  }
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [RotaSoEditor],
    }).compile();
    app = configurarApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const login = (email: string, senha = 'senha123') =>
    request(app.getHttpServer()).post('/auth/login').send({ email, senha });

  const cookieDe = (res: request.Response) =>
    ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0];

  it('login correto devolve o usuário e grava cookie httpOnly', async () => {
    const res = await login('saude@lagoa.test').expect(200);
    expect(res.body).toMatchObject({
      email: 'saude@lagoa.test',
      perfil: 'SECRETARIA',
      secretaria: { nome: 'Saúde' },
    });
    expect(res.body).not.toHaveProperty('senhaHash');
    expect(cookieDe(res)).toMatch(/^lagoa_sessao=.+HttpOnly/);
    expect(cookieDe(res)).toMatch(/SameSite=Lax/);
  });

  it('senha errada e e-mail inexistente têm a mesma resposta', async () => {
    const senhaErrada = await login('saude@lagoa.test', 'errada').expect(401);
    const semConta = await login('ninguem@lagoa.test').expect(401);
    expect(senhaErrada.body).toEqual(semConta.body);
    expect(senhaErrada.headers['set-cookie']).toBeUndefined();
  });

  it('corpo inválido responde 400 com mensagem em português', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'nao-e-email' })
      .expect(400);
    expect(res.body.message).toEqual(
      expect.arrayContaining([
        'email: Informe um e-mail válido',
        'senha: Informe a senha',
      ]),
    );
  });

  it('/auth/me exige login e devolve o usuário com o cookie', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);

    const cookie = cookieDe(await login('editora@secom.test'));
    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(200);
    expect(res.body).toMatchObject({ perfil: 'EDITOR', secretaria: null });
  });

  it('token adulterado responde 401', async () => {
    const cookie = cookieDe(await login('editora@secom.test')).split(';')[0];
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie + 'x')
      .expect(401);
  });

  it('@Roles: sem login 401, perfil errado 403, perfil certo 200', async () => {
    const rota = () => request(app.getHttpServer()).get('/teste-perfil');
    await rota().expect(401);

    const secretaria = cookieDe(await login('obras@lagoa.test'));
    await rota().set('Cookie', secretaria).expect(403);

    const editor = cookieDe(await login('editor@secom.test'));
    await rota().set('Cookie', editor).expect(200);
  });

  it('mensagens padrão saem em português', async () => {
    const semLogin = await request(app.getHttpServer())
      .get('/auth/me')
      .expect(401);
    expect(semLogin.body.message).toBe('Faça login para continuar.');

    const csrf = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Origin', 'https://malicioso.example')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ email: 'saude@lagoa.test', senha: 'senha123' })
      .expect(403);
    expect(csrf.body.message).toMatch(/bloqueada por segurança/);

    const rotaInexistente = await request(app.getHttpServer())
      .get('/nao-existe')
      .set('Cookie', cookieDe(await login('editor@secom.test')))
      .expect(404);
    expect(rotaInexistente.body.message).toBe('Recurso não encontrado.');
  });

  it('5 senhas erradas bloqueiam o e-mail por 15 minutos (429)', async () => {
    for (let i = 0; i < 5; i++) {
      await login('carla@secom.test', 'errada').expect(401);
    }
    // Bloqueado até com a senha certa; e diz quanto esperar.
    const res = await login('carla@secom.test').expect(429);
    expect(res.body.message).toBe(
      'Muitas tentativas de login sem sucesso. Aguarde 15 minutos e tente de novo.',
    );
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(14 * 60);
    // Só aquele e-mail: os outros entram normalmente.
    await login('bruno@secom.test').expect(200);
  });

  it('logout apaga o cookie', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/logout')
      .expect(204);
    expect(cookieDe(res)).toMatch(/^lagoa_sessao=;/);
  });
});
