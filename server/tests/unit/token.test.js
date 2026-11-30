const jwt = require('jsonwebtoken');
const { generarToken, validarToken, ErrorToken } = require('../../src/token');

const SECRETO = 'secreto-de-prueba';
const usuario = { id: 1, usuario: 'ash' };

const alterarFirma = (token) => {
    const [header, payload, firma] = token.split('.');
    const medio = Math.floor(firma.length / 2);
    const nuevoChar = firma[medio] === 'A' ? 'B' : 'A';
    return [header, payload, firma.slice(0, medio) + nuevoChar + firma.slice(medio + 1)].join('.');
};

describe('Generación de token', () => {
    test('genera un token con formato JWT (tres partes separadas por punto)', () => {
        const token = generarToken(usuario, SECRETO);

        expect(typeof token).toBe('string');
        expect(token.split('.')).toHaveLength(3);
    });

    test('el token guarda el id y el usuario, y tiene fecha de vencimiento', () => {
        const token = generarToken(usuario, SECRETO, '1h');
        const payload = jwt.decode(token);

        expect(payload.id).toBe(1);
        expect(payload.usuario).toBe('ash');
        expect(payload.exp - payload.iat).toBe(60 * 60);
    });

    test('el token no incluye la contraseña', () => {
        const token = generarToken({ ...usuario, passwordHash: 'hash' }, SECRETO);
        const payload = jwt.decode(token);

        expect(payload.passwordHash).toBeUndefined();
    });

    test('tira error si no hay secreto', () => {
        expect(() => generarToken(usuario, undefined)).toThrow('Falta el secreto');
    });
});

describe('Validación de token válido', () => {
    test('devuelve los datos del usuario cuando el token es válido', () => {
        const token = generarToken(usuario, SECRETO);
        const payload = validarToken(token, SECRETO);

        expect(payload).toMatchObject({ id: 1, usuario: 'ash' });
    });
});

describe('Captura de errores', () => {
    afterEach(() => {
        jest.useRealTimers();
    });

    test('token expirado → TOKEN_EXPIRADO', () => {
        jest.useFakeTimers();
        const token = generarToken(usuario, SECRETO, '1s');

        jest.setSystemTime(Date.now() + 2000);

        expect(() => validarToken(token, SECRETO)).toThrow(ErrorToken);
        try {
            validarToken(token, SECRETO);
        } catch (error) {
            expect(error.codigo).toBe('TOKEN_EXPIRADO');
        }
    });

    test('token con firma alterada → FIRMA_INVALIDA', () => {
        const token = alterarFirma(generarToken(usuario, SECRETO));

        expect(() => validarToken(token, SECRETO)).toThrow(
            expect.objectContaining({ codigo: 'FIRMA_INVALIDA' })
        );
    });

    test('token firmado con otro secreto → FIRMA_INVALIDA', () => {
        const token = generarToken(usuario, 'otro-secreto');

        expect(() => validarToken(token, SECRETO)).toThrow(
            expect.objectContaining({ codigo: 'FIRMA_INVALIDA' })
        );
    });

    test('payload modificado (se cambió el usuario sin volver a firmar) → FIRMA_INVALIDA', () => {
        const [header, , firma] = generarToken(usuario, SECRETO).split('.');
        const payloadFalso = Buffer.from(JSON.stringify({ id: 99, usuario: 'hacker' })).toString('base64url');

        expect(() => validarToken(`${header}.${payloadFalso}.${firma}`, SECRETO)).toThrow(
            expect.objectContaining({ codigo: 'FIRMA_INVALIDA' })
        );
    });

    test('token sin firma (alg "none") → FIRMA_INVALIDA', () => {
        const tokenSinFirma = jwt.sign({ id: 1 }, null, { algorithm: 'none' });

        expect(() => validarToken(tokenSinFirma, SECRETO)).toThrow(
            expect.objectContaining({ codigo: 'FIRMA_INVALIDA' })
        );
    });

    test.each([
        ['un texto cualquiera', 'esto-no-es-un-token'],
        ['solo dos partes', 'abc.def'],
        ['partes que no son JSON', 'abc.def.ghi'],
        ['string vacío', ''],
    ])('token malformado (%s) → TOKEN_MALFORMADO', (_, token) => {
        expect(() => validarToken(token, SECRETO)).toThrow(
            expect.objectContaining({ codigo: 'TOKEN_MALFORMADO' })
        );
    });
});
