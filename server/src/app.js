const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { generarToken, validarToken } = require('./token');

const crearApp = ({ secreto, expiresIn = '1h', dbPath }) => {
    if (!secreto) throw new Error('Falta el secreto del JWT');

    const leerUsuarios = () => {
        if (!fs.existsSync(dbPath)) return [];
        return JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
    };

    const guardarUsuarios = (usuarios) => {
        fs.mkdirSync(path.dirname(dbPath), { recursive: true });
        fs.writeFileSync(dbPath, JSON.stringify(usuarios, null, 2));
    };

    const app = express();
    app.use(cors());
    app.use(express.json());

    app.use(express.static(path.join(__dirname, '..', '..')));

    const verificarToken = (req, res, next) => {
        const header = req.headers.authorization || '';
        const [tipo, token] = header.split(' ');

        if (tipo !== 'Bearer' || !token) {
            return res.status(401).json({ error: 'Falta el token', codigo: 'TOKEN_FALTANTE' });
        }

        try {
            req.usuario = validarToken(token, secreto);
            next();
        } catch (error) {
            return res.status(401).json({ error: error.message, codigo: error.codigo });
        }
    };

    const buscarUsuarioDelToken = (req, res) => {
        const usuarios = leerUsuarios();
        const encontrado = usuarios.find((u) => u.id === req.usuario.id);
        if (!encontrado) res.status(404).json({ error: 'Usuario no encontrado' });
        return { usuarios, encontrado };
    };

    app.post('/api/registro', async (req, res) => {
        const { usuario, password } = req.body || {};

        if (!usuario || !password) {
            return res.status(400).json({ error: 'Usuario y contraseña son obligatorios' });
        }
        if (password.length < 4) {
            return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });
        }

        const usuarios = leerUsuarios();
        const nombre = usuario.trim().toLowerCase();

        if (usuarios.some((u) => u.usuario === nombre)) {
            return res.status(409).json({ error: 'Ese usuario ya existe' });
        }

        const nuevo = {
            id: crypto.randomUUID(),
            usuario: nombre,
            passwordHash: await bcrypt.hash(password, 10),
            favoritos: [],
        };

        usuarios.push(nuevo);
        guardarUsuarios(usuarios);

        res.status(201).json({ token: generarToken(nuevo, secreto, expiresIn), usuario: nuevo.usuario });
    });

    app.post('/api/login', async (req, res) => {
        const { usuario, password } = req.body || {};

        if (!usuario || !password) {
            return res.status(400).json({ error: 'Usuario y contraseña son obligatorios' });
        }

        const encontrado = leerUsuarios().find((u) => u.usuario === usuario.trim().toLowerCase());
        const passwordOk = encontrado && (await bcrypt.compare(password, encontrado.passwordHash));

        if (!passwordOk) {
            return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
        }

        res.json({ token: generarToken(encontrado, secreto, expiresIn), usuario: encontrado.usuario });
    });

    app.get('/api/perfil', verificarToken, (req, res) => {
        const { encontrado } = buscarUsuarioDelToken(req, res);
        if (!encontrado) return;

        res.json({ usuario: encontrado.usuario, favoritos: encontrado.favoritos });
    });

    app.post('/api/favoritos', verificarToken, (req, res) => {
        const { id, nombre } = req.body || {};
        if (!id || !nombre) {
            return res.status(400).json({ error: 'Faltan datos del Pokémon' });
        }

        const { usuarios, encontrado } = buscarUsuarioDelToken(req, res);
        if (!encontrado) return;

        if (!encontrado.favoritos.some((f) => f.id === id)) {
            encontrado.favoritos.push({ id, nombre });
            guardarUsuarios(usuarios);
        }

        res.status(201).json(encontrado.favoritos);
    });

    app.delete('/api/favoritos/:id', verificarToken, (req, res) => {
        const { usuarios, encontrado } = buscarUsuarioDelToken(req, res);
        if (!encontrado) return;

        encontrado.favoritos = encontrado.favoritos.filter((f) => f.id !== Number(req.params.id));
        guardarUsuarios(usuarios);

        res.json(encontrado.favoritos);
    });

    return app;
};

module.exports = { crearApp };
