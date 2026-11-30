const jwt = require('jsonwebtoken');

class ErrorToken extends Error {
    constructor(codigo, mensaje) {
        super(mensaje);
        this.name = 'ErrorToken';
        this.codigo = codigo;
    }
}

const generarToken = (usuario, secreto, expiresIn = '1h') => {
    if (!secreto) throw new Error('Falta el secreto para firmar el token');

    return jwt.sign({ id: usuario.id, usuario: usuario.usuario }, secreto, {
        expiresIn,
        algorithm: 'HS256',
    });
};

const validarToken = (token, secreto) => {
    try {
        return jwt.verify(token, secreto, { algorithms: ['HS256'] });
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw new ErrorToken('TOKEN_EXPIRADO', 'El token venció');
        }
        if (error.message === 'invalid signature' || error.message === 'jwt signature is required') {
            throw new ErrorToken('FIRMA_INVALIDA', 'La firma del token no es válida');
        }
        throw new ErrorToken('TOKEN_MALFORMADO', 'El token está mal formado');
    }
};

module.exports = { generarToken, validarToken, ErrorToken };
