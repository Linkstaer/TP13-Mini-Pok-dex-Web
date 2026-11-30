# Mini Pokédex Web

Pokédex web que consume la **PokéAPI** para buscar Pokémon por nombre o número y mostrar su imagen, tipo, peso y altura. También tiene inicio de sesión con **JWT**: cada entrenador puede crear su cuenta y guardar sus Pokémon favoritos.

| TP | Tema |
|---|---|
| TP05 | Pokédex que consume la PokéAPI |
| TP11 | Inicio de sesión con JWT |
| TP13 | Pruebas unitarias y de integración |

## Tecnologías

**Frontend:** HTML, CSS y JavaScript puro (`fetch` y manejo del DOM)
**Backend:** Node.js, Express, jsonwebtoken y bcryptjs
**Pruebas:** Jest y Supertest

## Estructura del proyecto

```
TP05-Mini-Pokedex-Web/
├── index.html              # Estructura de la Pokédex y modal de login
├── css/
│   └── cualquiera.css            # Estilos de la Pokédex, del botón de entrenador y el modal
├── js/
│   ├── app.js             # Búsqueda, navegación de Pokémon
│   └── auth.js            # Login, registro, token y favoritos
Login, registro, token y favoritos
├── img/                    # Fondo de la Pokédex y pokebola
└── server/
    ├── server.js           # Arranca el servidor
    ├── .env.example        # Variables de entorno de ejemplo
    ├── src/
    │   ├── app.js          # Rutas de Express y middleware del JWT
    │   └── token.js        # Generación y validación del token
    └── tests/
        ├── unit/           # Pruebas unitarias del token
        └── integracion/    # Pruebas de los endpoints
```

## Cómo correrlo

1. Entrar a la carpeta del servidor:
   ```
   cd server
   ```
2. Instalar las dependencias:
   ```
   npm install
   ```
3. Copiar `.env.example` como `.env` y poner un `JWT_SECRET` propio:
   ```
   PORT=3000
   JWT_SECRET=una-frase-larga-y-secreta
   JWT_EXPIRES_IN=1h
   ```
4. Levantar el servidor:
   ```
   npm start
   ```
5. Abrir `http://localhost:3000` en el navegador.

---

## TP05: Mini Pokédex Web

### Parte 1: Consumo de la PokéAPI

#### Endpoints que uso

| Endpoint | Para qué lo uso |
|---|---|
| `https://pokeapi.co/api/v2/pokemon/{nombre_o_id}` | Traer la imagen, los tipos, el peso y la altura |
| `https://pokeapi.co/api/v2/type/{id_o_nombre}` | Lo usé al investigar la API para filtrar por tipo |

#### Decisiones que tomé

- Usé **async/await** porque el código queda más fácil de leer que con `.then()`.
- Paso lo que escribe el usuario a minúsculas antes de buscar, porque la API no encuentra nombres con mayúsculas.
- Los botones **Anterior** y **Siguiente** recorren la Pokédex por número.

### Parte 2: Análisis de la API

#### Búsqueda por nombre o número

- **URL:** `https://pokeapi.co/api/v2/pokemon/pikachu`
- **Método:** GET
- **Respuesta correcta:** 200 OK
- **Datos que uso:** `sprites.front_default` (imagen), `types` (tipos), `weight` (peso) y `height` (altura)

#### Manejo de errores

- **URL:** `https://pokeapi.co/api/v2/pokemon/inexistente`
- **Respuesta:** 404 Not Found
- Cuando la API no encuentra el Pokémon, la Pokédex muestra "No encontrado".

#### Cómo armé las URLs

Las saqué de la documentación oficial de PokéAPI: el recurso es `/pokemon/` y después va el nombre o el número.

Las pruebas que hice en Postman están en `Parte 1.postman_collection.json`.

---

## TP11: Inicio de sesión con JWT

Agregué cuentas de entrenador sin cambiar cómo se ve la Pokédex. Arriba a la derecha hay un botón chico con una pokebola que abre un modal para iniciar sesión o registrarse.

### Cómo funciona

1. El usuario se registra o inicia sesión desde el modal.
2. El servidor hashea la contraseña con **bcrypt** antes de guardarla y devuelve un **JWT** firmado que vence en 1 hora.
3. El frontend guarda el token en `localStorage` y lo manda en cada pedido protegido con el header:
   ```
   Authorization: Bearer <token>
   ```
4. El middleware `verificarToken` revisa la firma y el vencimiento. Si el token falta o no sirve, responde **401** y el frontend cierra la sesión.
5. Con la sesión iniciada, el entrenador guarda el Pokémon que está viendo en sus favoritos. Si toca uno de la lista, la Pokédex lo muestra.

### Endpoints del servidor

| Método | Ruta | ¿Pide token? | Qué hace |
|---|---|---|---|
| POST | `/api/registro` | No | Crea el usuario y devuelve un token |
| POST | `/api/login` | No | Revisa usuario y contraseña y devuelve un token |
| GET | `/api/perfil` | Sí | Devuelve el usuario y sus favoritos |
| POST | `/api/favoritos` | Sí | Agrega un Pokémon a favoritos |
| DELETE | `/api/favoritos/:id` | Sí | Quita un Pokémon de favoritos |

### Errores del token

Cuando un token falla, el servidor responde 401 con un código que dice qué pasó:

| Código | Cuándo aparece |
|---|---|
| `TOKEN_FALTANTE` | El pedido no trae token o no usa `Bearer` |
| `TOKEN_EXPIRADO` | El token ya venció |
| `FIRMA_INVALIDA` | Alguien modificó el token o lo firmó con otro secreto |
| `TOKEN_MALFORMADO` | Lo que llegó no tiene formato de JWT |

### Seguridad

- El token guarda solo el `id` y el nombre de usuario, nunca la contraseña.
- El servidor acepta únicamente tokens firmados con `HS256`, así que rechaza los tokens sin firma (`alg: none`).
- El `.env` y `data/usuarios.json` están en el `.gitignore` para no subir el secreto ni los usuarios.
- Guardo los usuarios en un archivo JSON porque para el TP alcanza. En un proyecto real usaría una base de datos y guardaría el token en una cookie `httpOnly` en vez de `localStorage`.

---

## TP13: Testing

Separé la lógica del token en `src/token.js` para probarla sola, y la app de Express en `src/app.js` para probar los endpoints sin levantar el servidor. Las pruebas de integración usan un archivo de usuarios temporal, así que no tocan los usuarios reales.

### Cómo correrlas

Desde la carpeta `server`:

```
npm test                   # todas
npm run test:unit          # solo unitarias
npm run test:integracion   # solo integración
```

### 1. Pruebas unitarias (`tests/unit/token.test.js`)

| Caso | Qué compruebo |
|---|---|
| Generación exitosa | El token tiene 3 partes, guarda `id` y `usuario`, vence en 1 hora y no lleva la contraseña |
| Validación exitosa | Un token válido devuelve los datos del usuario |
| Token expirado | Genero un token de 1 segundo, adelanto el reloj con `jest.setSystemTime` y espero `TOKEN_EXPIRADO` |
| Firma alterada | Cambio un carácter de la firma, firmo con otro secreto, modifico el payload sin volver a firmar y pruebo un token sin firma. En todos espero `FIRMA_INVALIDA` |
| Token malformado | Pruebo un texto cualquiera, un token de 2 partes, partes que no son JSON y un string vacío. Espero `TOKEN_MALFORMADO` |

### 2. Pruebas de integración (`tests/integracion/api.test.js`)

| Caso | Resultado esperado |
|---|---|
| Registro correcto | 201 y un token válido |
| Contraseña guardada | El archivo tiene un hash de bcrypt, no la contraseña |
| Usuario repetido | 409 |
| Faltan datos al registrarse | 400 |
| Login correcto | 200 y un token válido |
| Contraseña incorrecta o usuario inexistente | 401 y sin token |
| `/api/perfil` sin token | 401 `TOKEN_FALTANTE` |
| `/api/perfil` con token válido | 200 con el perfil |
| `/api/perfil` con token expirado | 401 `TOKEN_EXPIRADO` |
| `/api/perfil` con token de otro secreto | 401 `FIRMA_INVALIDA` |
| `/api/perfil` con token malformado | 401 `TOKEN_MALFORMADO` |
| Header sin `Bearer` | 401 |
| Flujo completo | Registro, login, agregar favoritos sin duplicados, ver perfil y borrar |
| Separación entre usuarios | Un usuario no ve los favoritos de otro |
| Agregar favorito sin token | 401 |

### Resultado

```
Test Suites: 2 passed, 2 total
Tests:       30 passed, 30 total
```
