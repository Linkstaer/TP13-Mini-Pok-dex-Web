const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { crearApp } = require('../../src/app');

const SECRETO = 'secreto-de-prueba';
let dbPath;
let app;

beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `usuarios-test-${Date.now()}-${Math.random()}.json`);
    app = crearApp({ secreto: SECRETO, expiresIn: '1h', dbPath });
});

afterEach(() => {
    fs.rmSync(dbPath, { force: true });
});

const registrar = (usuario = 'ash', password = 'pikachu') =>
    request(app).post('/api/registro').send({ usuario, password });

const login = (usuario = 'ash', password = 'pikachu') =>
    request(app).post('/api/login').send({ usuario, password });

describe('POST /api/registro', () => {
    test('crea el usuario y devuelve un token válido (201)', async () => {
        const res = await registrar();

        expect(res.status).toBe(201);
        expect(res.body.usuario).toBe('ash');
        expect(jwt.verify(res.body.token, SECRETO).usuario).toBe('ash');
    });

    test('guarda la contraseña hasheada, no en texto plano', async () => {
        await registrar('ash', 'pikachu');
        const [guardado] = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));

        expect(guardado.passwordHash).not.toBe('pikachu');
        expect(guardado.passwordHash).toMatch(/^\$2[aby]\$/);
    });

    test('no deja registrar un usuario repetido (409)', async () => {
        await registrar('ash');
        const res = await registrar('ASH');

        expect(res.status).toBe(409);
    });

    test('pide usuario y contraseña (400)', async () => {
        const res = await request(app).post('/api/registro').send({ usuario: 'ash' });

        expect(res.status).toBe(400);
    });
});

describe('POST /api/login', () => {
    test('con datos correctos devuelve un token (200)', async () => {
        await registrar();
        const res = await login();

        expect(res.status).toBe(200);
        expect(jwt.verify(res.body.token, SECRETO).usuario).toBe('ash');
    });

    test('con contraseña incorrecta responde 401 y no da token', async () => {
        await registrar();
        const res = await login('ash', 'charmander');

        expect(res.status).toBe(401);
        expect(res.body.token).toBeUndefined();
    });

    test('con un usuario que no existe responde 401', async () => {
        const res = await login('misty', 'starmie');

        expect(res.status).toBe(401);
    });
});

describe('Rutas protegidas: GET /api/perfil', () => {
    test('sin token responde 401 TOKEN_FALTANTE', async () => {
        const res = await request(app).get('/api/perfil');

        expect(res.status).toBe(401);
        expect(res.body.codigo).toBe('TOKEN_FALTANTE');
    });

    test('con token válido devuelve el perfil (200)', async () => {
        const { body } = await registrar();
        const res = await request(app).get('/api/perfil').set('Authorization', `Bearer ${body.token}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ usuario: 'ash', favoritos: [] });
    });

    test('con token expirado responde 401 TOKEN_EXPIRADO', async () => {
        await registrar();
        const [usuario] = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
        const vencido = jwt.sign(
            { id: usuario.id, usuario: 'ash', exp: Math.floor(Date.now() / 1000) - 60 },
            SECRETO
        );

        const res = await request(app).get('/api/perfil').set('Authorization', `Bearer ${vencido}`);

        expect(res.status).toBe(401);
        expect(res.body.codigo).toBe('TOKEN_EXPIRADO');
    });

    test('con token firmado con otro secreto responde 401 FIRMA_INVALIDA', async () => {
        await registrar();
        const [usuario] = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
        const falso = jwt.sign({ id: usuario.id, usuario: 'ash' }, 'otro-secreto');

        const res = await request(app).get('/api/perfil').set('Authorization', `Bearer ${falso}`);

        expect(res.status).toBe(401);
        expect(res.body.codigo).toBe('FIRMA_INVALIDA');
    });

    test('con token malformado responde 401 TOKEN_MALFORMADO', async () => {
        const res = await request(app).get('/api/perfil').set('Authorization', 'Bearer abc.def.ghi');

        expect(res.status).toBe(401);
        expect(res.body.codigo).toBe('TOKEN_MALFORMADO');
    });

    test('sin la palabra Bearer responde 401', async () => {
        const { body } = await registrar();
        const res = await request(app).get('/api/perfil').set('Authorization', body.token);

        expect(res.status).toBe(401);
    });
});

describe('Flujo completo con favoritos', () => {
    test('registro → login → agregar favoritos → ver perfil → borrar', async () => {
        await registrar();
        const { body } = await login();
        const auth = { Authorization: `Bearer ${body.token}` };

        await request(app).post('/api/favoritos').set(auth).send({ id: 25, nombre: 'pikachu' }).expect(201);
        await request(app).post('/api/favoritos').set(auth).send({ id: 1, nombre: 'bulbasaur' }).expect(201);
        await request(app).post('/api/favoritos').set(auth).send({ id: 25, nombre: 'pikachu' }).expect(201);

        let perfil = await request(app).get('/api/perfil').set(auth).expect(200);
        expect(perfil.body.favoritos).toEqual([
            { id: 25, nombre: 'pikachu' },
            { id: 1, nombre: 'bulbasaur' },
        ]);

        await request(app).delete('/api/favoritos/25').set(auth).expect(200);

        perfil = await request(app).get('/api/perfil').set(auth).expect(200);
        expect(perfil.body.favoritos).toEqual([{ id: 1, nombre: 'bulbasaur' }]);
    });

    test('un usuario no ve los favoritos de otro', async () => {
        const ash = (await registrar('ash')).body.token;
        const misty = (await registrar('misty', 'starmie')).body.token;

        await request(app)
            .post('/api/favoritos')
            .set('Authorization', `Bearer ${ash}`)
            .send({ id: 25, nombre: 'pikachu' });

        const res = await request(app).get('/api/perfil').set('Authorization', `Bearer ${misty}`);
        expect(res.body.favoritos).toEqual([]);
    });

    test('no deja agregar favoritos sin token (401)', async () => {
        const res = await request(app).post('/api/favoritos').send({ id: 25, nombre: 'pikachu' });

        expect(res.status).toBe(401);
    });
});
