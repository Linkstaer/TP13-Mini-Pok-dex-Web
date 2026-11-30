const API_URL = location.port === '3000' ? '' : 'http://localhost:3000';
const TOKEN_KEY = 'pokedex_token';

const trainerBtn = document.querySelector('.trainer-btn');
const trainerLabel = document.querySelector('.trainer-btn__label');
const modal = document.querySelector('.auth-modal');
const closeBtn = document.querySelector('.auth-close');

const loginView = document.querySelector('.auth-login');
const profileView = document.querySelector('.auth-profile');

const authForm = document.querySelector('.auth-form');
const authTitle = document.querySelector('.auth-title');
const authSubmit = document.querySelector('.auth-submit');
const authSwitchText = document.querySelector('.auth-switch__text');
const authSwitchBtn = document.querySelector('.auth-switch__btn');
const authMsg = document.querySelector('.auth-login .auth-msg');

const profileName = document.querySelector('.profile-name');
const favList = document.querySelector('.fav-list');
const favMsg = document.querySelector('.auth-profile .auth-msg');
const saveFavBtn = document.querySelector('.btn-save-fav');
const logoutBtn = document.querySelector('.btn-logout');

let modoRegistro = false;

const getToken = () => localStorage.getItem(TOKEN_KEY);
const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
const borrarToken = () => localStorage.removeItem(TOKEN_KEY);

const fetchConToken = async (ruta, opciones = {}) => {
    const respuesta = await fetch(`${API_URL}${ruta}`, {
        ...opciones,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${getToken()}`,
            ...opciones.headers,
        },
    });

    if (respuesta.status === 401) {
        cerrarSesion();
        throw new Error('Tu sesión venció, volvé a iniciar sesión');
    }

    const data = await respuesta.json();
    if (!respuesta.ok) throw new Error(data.error || 'Error en el servidor');
    return data;
};

const abrirModal = () => modal.classList.add('open');
const cerrarModal = () => modal.classList.remove('open');

trainerBtn.addEventListener('click', abrirModal);
closeBtn.addEventListener('click', cerrarModal);
modal.addEventListener('click', (e) => {
    if (e.target === modal) cerrarModal();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarModal();
});

const mostrarLogin = () => {
    loginView.classList.remove('hidden');
    profileView.classList.add('hidden');
    trainerBtn.classList.remove('logged');
    trainerLabel.textContent = 'Entrenador';
};

const mostrarPerfil = (usuario, favoritos) => {
    loginView.classList.add('hidden');
    profileView.classList.remove('hidden');
    trainerBtn.classList.add('logged');
    trainerLabel.textContent = usuario;
    profileName.textContent = usuario;
    renderFavoritos(favoritos);
};

const renderFavoritos = (favoritos) => {
    favList.innerHTML = '';

    if (favoritos.length === 0) {
        const li = document.createElement('li');
        li.className = 'fav-empty';
        li.textContent = 'Todavía no guardaste ninguno';
        favList.appendChild(li);
        return;
    }

    favoritos.forEach((fav) => {
        const li = document.createElement('li');

        const nombre = document.createElement('span');
        nombre.textContent = `#${fav.id} ${fav.nombre}`;
        nombre.title = 'Ver en la Pokédex';
        nombre.addEventListener('click', () => {
            renderPokemon(fav.id);
            cerrarModal();
        });

        const borrar = document.createElement('button');
        borrar.textContent = '×';
        borrar.title = 'Quitar de favoritos';
        borrar.addEventListener('click', () => quitarFavorito(fav.id));

        li.append(nombre, borrar);
        favList.appendChild(li);
    });
};

authSwitchBtn.addEventListener('click', () => {
    modoRegistro = !modoRegistro;
    authTitle.textContent = modoRegistro ? 'Crear cuenta' : 'Iniciar sesión';
    authSubmit.textContent = modoRegistro ? 'Registrarme' : 'Entrar';
    authSwitchText.textContent = modoRegistro ? '¿Ya tenés cuenta?' : '¿No tenés cuenta?';
    authSwitchBtn.textContent = modoRegistro ? 'Iniciar sesión' : 'Registrate';
    authMsg.textContent = '';
});

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    authMsg.textContent = '';

    const usuario = authForm.usuario.value.trim();
    const password = authForm.password.value;
    const ruta = modoRegistro ? '/api/registro' : '/api/login';

    try {
        const respuesta = await fetch(`${API_URL}${ruta}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usuario, password }),
        });
        const data = await respuesta.json();

        if (!respuesta.ok) {
            authMsg.textContent = data.error;
            return;
        }

        setToken(data.token);
        authForm.reset();
        await cargarPerfil();
    } catch (error) {
        authMsg.textContent = 'No se pudo conectar con el servidor';
    }
});

const cerrarSesion = () => {
    borrarToken();
    mostrarLogin();
};

logoutBtn.addEventListener('click', cerrarSesion);

const cargarPerfil = async () => {
    try {
        const data = await fetchConToken('/api/perfil');
        mostrarPerfil(data.usuario, data.favoritos);
    } catch (error) {
        authMsg.textContent = error.message;
    }
};

saveFavBtn.addEventListener('click', async () => {
    favMsg.textContent = '';
    const nombre = pokemonName.textContent;

    if (!searchPokemon || nombre === 'No encontrado' || nombre === 'Buscando...') {
        favMsg.textContent = 'Primero buscá un Pokémon válido';
        return;
    }

    try {
        const favoritos = await fetchConToken('/api/favoritos', {
            method: 'POST',
            body: JSON.stringify({ id: searchPokemon, nombre }),
        });
        renderFavoritos(favoritos);
        favMsg.textContent = `${nombre} guardado ★`;
    } catch (error) {
        favMsg.textContent = error.message;
    }
});

const quitarFavorito = async (id) => {
    try {
        const favoritos = await fetchConToken(`/api/favoritos/${id}`, { method: 'DELETE' });
        renderFavoritos(favoritos);
    } catch (error) {
        favMsg.textContent = error.message;
    }
};

if (getToken()) {
    cargarPerfil();
} else {
    mostrarLogin();
}
