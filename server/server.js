require('dotenv').config({ quiet: true });

const path = require('path');
const { crearApp } = require('./src/app');

const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
    console.error('Falta JWT_SECRET. Copiá server/.env.example como server/.env y completalo.');
    process.exit(1);
}

const app = crearApp({
    secreto: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    dbPath: path.join(__dirname, 'data', 'usuarios.json'),
});

app.listen(PORT, () => {
    console.log(`Pokédex corriendo en http://localhost:${PORT}`);
});
