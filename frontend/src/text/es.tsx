import { Link } from 'react-router'
import bordersFile from '../borders.json?url&no-inline'
import { ISSUES, REPOSITORY } from '../repository'
import type { Texts } from './en'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// The names that take an article in a sentence, such as "la capital de los Países Bajos".
const ARTICLES: [RegExp, string][] = [
  [/^(Reino Unido|Sahara)/, 'el'],
  [/^(República|Isla |Ciudad del|Polinesia|Guayana)/, 'la'],
  [/^(Emiratos|Países)/, 'los'],
  [/^(Islas|Bahamas|Maldivas|Bermudas|Comoras|Seychelles)/, 'las'],
]
const articleOf = (place: string) =>
  ARTICLES.find(([names]) => names.test(place))?.[1] ?? ''
const the = (place: string) => `${articleOf(place)} ${place}`.trim()
const of = (place: string) => `de ${the(place)}`.replace(/^de el /, 'del ')
const isPlural = (place: string) => /s$/.test(articleOf(place))

const es: Texts = {
  daily: 'Reto diario',
  practice: 'Práctica',
  quizzesTitle: 'Pruebas',
  gamesTitle: 'Juegos',
  map: 'Mapa',
  countries: 'Países',
  main: 'Principal',
  explore: 'Explorar',
  skipToContent: 'Saltar al contenido',
  logIn: 'Entrar',
  profile: 'Perfil',
  credits: 'Créditos',
  privacy: 'Privacidad',
  cancel: 'Cancelar',
  language: 'Idioma',

  loading: 'Cargando…',
  loadingSlow: 'Cargando… Si el servidor estaba dormido, puede tardar un minuto.',
  wakingUp: 'El servidor se está despertando. Puede tardar un minuto.',
  loadingMap: 'Cargando el mapa…',
  noPlaces: 'No se han podido cargar los países.',
  noMap: 'No se ha podido cargar el mapa.',
  noConnection: 'No hemos podido conectar con el servidor. Comprueba tu conexión.',
  notReady: 'El servidor no está listo. Vuelve a probar en un minuto.',
  tryAgain: 'Volver a probar',
  noPage: 'Esta página no existe.',
  goToDaily: 'Ir al reto diario',

  regions: {
    Africa: 'África',
    Americas: 'América',
    Asia: 'Asia',
    Europe: 'Europa',
    Oceania: 'Oceanía',
  },
  dependencies: 'Territorios dependientes',
  unrecognised: 'Sin reconocimiento o con reconocimiento parcial',

  kinds: {
    flag: { ask: () => '¿De dónde es esta bandera?', about: () => 'Esta bandera: ' },
    capital: {
      ask: (place) => `¿Cuál es la capital ${of(place)}?`,
      about: (place) => `Capital ${of(place)}: `,
    },
    shape: { ask: () => '¿De dónde es esta silueta?', about: () => 'Esta silueta: ' },
    map: {
      ask: (place) =>
        `¿Dónde ${isPlural(place) ? 'están' : 'está'} ${the(place)}? Haz clic en el mapa.`,
      about: () => 'En el mapa: ',
    },
  },

  round: {
    stop: 'Parar',
    question: (n, length) => `Pregunta ${n} de ${length}`,
    score: (score) => `Aciertos: ${score}`,
    flagToIdentify: 'Bandera que hay que identificar',
    shapeToIdentify: 'Silueta para identificar',
    rightAnswer: ', respuesta correcta',
    wrongAnswer: ', tu respuesta, incorrecta',
    answer: 'Responder',
    dontKnow: 'No lo sé',
    next: 'Siguiente',
    seeResult: 'Ver resultado',
    continue: 'Continuar',
    right: '✓ ¡Correcto!',
    wrong: (answer) => `✗ Incorrecto. La respuesta es ${answer}.`,
    wrongOnMap: (place, picked) =>
      `✗ Incorrecto.${picked ? ` Has elegido ${picked}.` : ''} El mapa muestra dónde ${isPlural(place) ? 'están' : 'está'} ${the(place)}.`,
    sameFlag: (place, twin) =>
      `Esta es la ${of(place)}, pero la ${of(twin)} se ve igual.`,
    alsoCapital: (capitals) => `También es capital: ${capitals}.`,
    placeMissing: 'Falta este lugar. Vuelve a cargar la página.',
  },

  result: {
    score: (right, length) => `Has acertado ${right} de ${length}`,
    scoreInTime: (right, length, time) => `Has acertado ${right} de ${length} en ${time}`,
    stopped: (right) => `Has parado con ${count(right, 'acierto', 'aciertos')}`,
    playAgain: 'Jugar otra vez',
    practiseMistakes: 'Practicar los fallos',
    change: 'Cambiar qué practicar',
    toLearn: 'Para aprender',
    answers: 'Respuestas',
    right: '✓ Correcto',
    notAnswered: '✗ Sin responder',
    youAnswered: (choice) => `Has respondido ${choice}`,
    didntKnow: 'No lo sabías',
  },

  setup: {
    what: 'Qué practicar',
    flags: 'Banderas',
    capitals: 'Capitales',
    map: 'Lugares en el mapa',
    shapes: 'Siluetas',
    how: 'Cómo responder',
    options: 'Elegir entre cuatro opciones',
    typed: 'Escribir la respuesta (más difícil)',
    howMany: 'Cuántas preguntas',
    all: 'Todas',
    other: 'Otro número',
    typeHowMany: 'Escribir cuántas preguntas',
    ofAll: (most) => `de ${most}`,
    include: 'Incluir',
    which: 'Qué lugares',
    byRegion: 'Por región',
    byHand: 'Elegir uno a uno',
    regions: 'Regiones',
    places: 'Lugares',
    find: 'Buscar un lugar',
    selectAll: 'Marcar todos los que se ven',
    clear: 'Desmarcar todos',
    noMatch: 'Ningún lugar coincide.',
    start: 'Empezar',
    summary: (places, questions) =>
      `${count(places, 'lugar', 'lugares')}, ${count(questions, 'pregunta', 'preguntas')}`,
    tickSomething: 'No hay nada que preguntar: marca qué practicar.',
    tickCategory: 'No hay nada que preguntar: marca qué lugares incluir.',
    chooseRegion: 'No hay nada que preguntar: elige al menos una región.',
    choosePlace: 'No hay nada que preguntar: elige al menos un lugar.',
    noneInRegions: (places) =>
      `No hay nada que preguntar: ${count(places, 'lugar elegido', 'lugares elegidos')} sin preguntas de este tipo.`,
    noneByHand: (places) =>
      `No hay nada que preguntar: ${count(places, 'lugar marcado', 'lugares marcados')} sin preguntas de este tipo.`,
    silent: (places) =>
      `${count(places, 'lugar marcado', 'lugares marcados')} sin preguntas.`,
  },

  challenge: {
    nextIn: 'Próximo reto en',
    title: 'Retos diarios',
    about: 'Cada día hay retos nuevos, iguales para todos. Tienes un solo intento en cada uno.',
    left: (n) =>
      n === 0 ? 'Has terminado los de hoy' : n === 1 ? 'reto pendiente hoy' : 'retos pendientes hoy',
    inTotal: (n) => (n === 1 ? 'reto hoy' : 'retos hoy'),
    toDo: 'Pendientes',
    done: 'Hechos hoy',
    today: 'Retos de hoy',
    newIn: 'Retos nuevos en',
    starts: (time) => `A las ${time}, en tu hora local`,
    join: (
      <>
        <Link to="/account">Inicia sesión</Link> o <Link to="/signup">crea una cuenta</Link>{' '}
        para jugar el reto diario. Puedes <Link to="/practice">practicar</Link> sin cuenta.
      </>
    ),
    leaderboard: 'Clasificación',
    progress: {
      'not started': () => 'Sin jugar',
      playing: () => 'Empezado: el reloj está en marcha',
      finished: (score, length, time) => `✓ ${score} de ${length} en ${time}`,
      stopped: () => 'Parado',
    },
    actions: {
      'not started': 'Jugar',
      playing: 'Continuar',
      finished: 'Ver resultado',
      stopped: 'Ver respuestas',
    },
    all: 'Todos los retos',
    loggedOut:
      'Se ha cerrado tu sesión. Si habías empezado, vuelve a iniciarla para seguir: el reloj no se para.',
    oneAttempt: 'Tienes un solo intento.',
    clockRuns:
      'El reloj corre desde que empiezas hasta tu última respuesta, aunque cierres la página.',
    start: 'Empezar',
    goToNew: 'Ir al reto nuevo',
    stopTitle: '¿Parar este reto?',
    stopNoReplay: 'Verás las respuestas, así que hoy no podrás volver a jugarlo.',
    stopNoRanking: 'No contará para la clasificación.',
    stopStreak: 'Perderás tu racha.',
    keepPlaying: 'Seguir jugando',
    stopForToday: 'Parar por hoy',
  },

  player: {
    logIn: 'Necesitas una cuenta para ver los perfiles de los jugadores.',
    you: 'Así te ven los demás jugadores.',
    yourAccount: 'Tu cuenta',
    seeProfile: 'Ver tu perfil como lo ven los demás',
    dailies: 'Retos diarios',
    days: 'Días completados',
    average: 'Media de aciertos',
    best: 'Mejor resultado',
    quizzes: 'Pruebas con resultado',
    quiz: 'Prueba',
    noResults: 'Todavía no ha jugado ninguna prueba con tiempo.',
    made: 'Pruebas que ha creado',
  },

  days: {
    day: 'Día',
    today: 'Hoy',
    yesterday: 'Ayer',
    place: 'Puesto',
    player: 'Jugador',
    right: 'Aciertos',
    time: 'Tiempo',
    you: '(tú)',
    nobody: 'Nadie lo ha terminado todavía.',
    players: (n) => `${count(n, 'jugador', 'jugadores')}.`,
    title: 'Tus días',
    streak: 'Racha',
    bestStreak: 'Mejor racha',
    yourBest: 'Tu mejor racha',
    days: (n) => count(n, 'día', 'días'),
    score: (right, length) => `${right} de ${length}`,
    notFinished: 'Sin terminar',
    older: 'Ver días anteriores',
  },

  worldMap: {
    choose: 'Elige un lugar del mapa para ver cuál es.',
    alsoShow: 'Mostrar también',
    toBeAsked: (
      <>
        Para que te preguntemos dónde está cada lugar, marca «Lugares en el mapa» en{' '}
        <Link to="/practice">Práctica</Link>.
      </>
    ),
    label: 'Mapa del mundo',
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    wholeWorld: 'Todo el mundo',
    keys: 'Las flechas mueven el mapa, más y menos lo acercan y lo alejan, e Intro elige el lugar del centro.',
  },

  countryList: {
    title: (n) => `${n} países`,
  },

  details: {
    capital: (n) => (n > 1 ? 'Capitales' : 'Capital'),
    noCapital: 'Ninguna',
    region: 'Región',
    category: 'Categoría',
    categories: {
      sovereign: 'País',
      dependency: 'Territorio dependiente',
      unrecognised: 'Sin reconocimiento o con reconocimiento parcial',
    },
    population: (year) => (year ? `Población (${year})` : 'Población'),
    area: 'Superficie',
    seeOnMap: 'Ver en el mapa',
    close: 'Cerrar',
  },

  quizzes: {
    lead: 'Escribe todos los que puedas antes de que se acabe el tiempo.',
    ours: 'De Atlas Daily',
    yours: 'Tuyas',
    players: 'De otros jugadores',
    find: 'Buscar una prueba por su nombre',
    found: (n) =>
      n === 0
        ? 'Ninguna prueba encaja.'
        : `${count(n, 'prueba encontrada', 'pruebas encontradas')}.`,
    difficulty: 'Dificultad',
    levels: { easy: 'Fácil', medium: 'Media', hard: 'Difícil', extreme: 'Extrema' },
    anyLevel: 'Cualquiera',
    recent: 'Jugadas hace poco',
    mostPlayed: 'Las más jugadas',
    plays: (n) => (n === 1 ? 'Jugada una vez' : `Jugada ${n} veces`),
    what: {
      name: {
        list: 'Escribe los lugares',
        map: 'Escribe los lugares del mapa',
        flag: 'Escribe de dónde es cada bandera',
        shape: 'Escribe de dónde es cada silueta',
        capital: 'Escribe de dónde es cada capital',
        none: 'Escribe los lugares sin ver cuáles llevas',
      },
      capital: {
        list: 'Escribe las capitales',
        map: 'Escribe las capitales de los lugares del mapa',
        flag: 'Escribe la capital que corresponde a cada bandera',
        shape: 'Escribe la capital que corresponde a cada silueta',
        none: 'Escribe las capitales sin ver cuáles llevas',
      },
    },
    size: (answers, time) => `${count(answers, 'respuesta', 'respuestas')} en ${time}`,
    by: (name) => `De ${name}`,
    public: 'Pública',
    private: 'Privada',
    all: 'Todas las pruebas',
    otherLanguage: (name) =>
      `Esta prueba está en ${name}. Para jugarla, cambia el idioma en tu perfil.`,
    start: 'Empezar',
    again: 'Jugar otra vez',
    untimed: 'Jugar sin tiempo',
    untimedNote: 'Sin tiempo no cuenta para la clasificación.',
    joinNote: 'Si quieres aparecer en la clasificación, inicia sesión antes de empezar.',
    typeName: 'Escribe un nombre',
    typeCapital: 'Escribe una capital',
    skip: 'Saltar',
    giveUp: 'Rendirse',
    giveUpTitle: '¿Terminar la prueba?',
    giveUpNote: 'Verás las respuestas. Lo que has acertado hasta ahora cuenta.',
    dropClock: 'Quitar el tiempo',
    dropClockTitle: '¿Seguir sin tiempo?',
    dropClockNote:
      'Conservas tus respuestas y puedes tardar lo que quieras, pero esta partida no contará para la clasificación. No podrás volver a poner el tiempo.',
    right: 'Correcto',
    already: 'Esa ya la tienes.',
    notAnAnswer: 'Esa no es una de las respuestas.',
    notThisOne: 'No es esta.',
    took: (time) => `En ${time}.`,
    saving: 'Guardando tu resultado…',
    record: '¡Tu mejor resultado hasta ahora!',
    best: (found, time) => `Tu mejor resultado es ${found} en ${time}.`,
    notCounted: 'Este tiempo no cuenta para la clasificación.',
    youMissed: 'Te han faltado',
    youGot: 'Has acertado',
    missing: 'Falta',
    highscores: 'Mejores resultados',
    nobody: 'Nadie la ha jugado con tiempo todavía.',
    ranking: (players, length) =>
      `${count(players, 'jugador', 'jugadores')}. El mejor resultado de cada uno, sobre ${length}.`,
  },

  maker: {
    make: 'Crear una prueba',
    change: 'Cambiar la prueba',
    logIn: 'Para crear pruebas necesitas una cuenta.',
    notYours: 'Solo puede cambiar esta prueba quien la creó.',
    title: 'Título',
    titleHint: (language) =>
      `Entre 3 y 60 caracteres. La prueba solo aparece en las páginas en ${language.toLowerCase()}.`,
    clue: 'Qué se ve',
    clues: {
      list: 'Una lista vacía',
      map: 'El mapa',
      flag: 'Banderas, una a una',
      shape: 'Siluetas, una a una',
      capital: 'Capitales, una a una',
      none: 'Nada, solo cuántas llevas',
    },
    answer: 'Qué se escribe',
    answers: { name: 'El nombre del lugar', capital: 'Su capital' },
    byRules: 'Con reglas',
    byHand: 'Elegirlos uno a uno',
    categories: {
      sovereign: 'Países',
      dependency: 'Territorios dependientes',
      unrecognised: 'Lugares no reconocidos',
    },
    letters: 'Letras',
    anyLetters: 'Cualquiera',
    starts: 'Empieza por…',
    contains: 'Contiene…',
    inName: 'En el nombre',
    inCapital: 'En la capital',
    cut: 'Cuántos',
    cuts: {
      all: 'Todos',
      'population most': 'Los más poblados',
      'population least': 'Los menos poblados',
      'area most': 'Los más grandes',
      'area least': 'Los más pequeños',
    },
    howMany: 'Cuántos de ellos',
    time: 'Tiempo',
    who: 'Quién la ve',
    public: 'Todo el mundo',
    private: 'Solo yo',
    count: (n) =>
      n === 0 ? 'Todavía no encaja ningún lugar.' : `${count(n, 'respuesta', 'respuestas')}.`,
    see: 'Ver las respuestas',
    clears: 'Al guardar este cambio se borra la clasificación, porque ya es otra prueba.',
    try: 'Probarla',
    tried: (found, length, time) => `La has probado: ${found} de ${length} en ${time}.`,
    save: 'Guardar',
    copy: 'Copiar el enlace',
    copied: 'Copiado.',
    delete: 'Borrar',
    deleteTitle: (title) => `¿Borrar «${title}»?`,
    deleteNote: 'También se borra su clasificación. No se puede deshacer.',
    keep: 'No borrarla',
  },

  account: {
    username: 'Usuario',
    password: 'Contraseña',
    displayName: 'Nombre visible',
    inviteCode: 'Código de invitación',
    inviteHint: 'Por ahora necesitas uno de alguien que ya juegue.',
    closed: 'Por ahora no se pueden crear cuentas. Puedes practicar sin ninguna.',
    recoveryCode: 'Código de recuperación',
    newPassword: 'Contraseña nueva',
    show: (field) => `Mostrar ${field.toLowerCase()}`,
    passwordHint: 'Al menos 10 caracteres. Tres o cuatro palabras al azar funcionan bien.',
    logIn: 'Iniciar sesión',
    forgot: 'He olvidado mi contraseña',
    noAccount: (
      <>
        ¿Aún no tienes cuenta? <Link to="/signup">Crea una</Link>. Para practicar no
        hace falta.
      </>
    ),
    signUp: 'Crear una cuenta',
    create: 'Crear cuenta',
    usernameHint: 'Solo para iniciar sesión. Nadie más lo ve.',
    displayNameHint:
      'Es el que ven los demás jugadores, así que no puede ser tu usuario. Puedes cambiarlo después.',
    haveAccount: (
      <>
        ¿Ya tienes cuenta? <Link to="/account">Inicia sesión</Link>
      </>
    ),
    privacy: (
      <>
        No hace falta correo. Mira <Link to="/privacy">qué guardamos sobre ti</Link>.
      </>
    ),
    forgotTitle: '¿Has olvidado tu contraseña?',
    useCode:
      'Usa el código de recuperación que recibiste al crear la cuenta. Sirve una sola vez: te daremos otro.',
    setPassword: 'Guardar la contraseña nueva',
    saveCode: 'Guarda tu código de recuperación',
    onlyWayBack:
      'Si olvidas tu contraseña, este código es la única forma de recuperar tu cuenta. No podemos volver a mostrarlo.',
    copy: 'Copiar',
    copied: 'Copiado. Ahora pégalo en un lugar seguro.',
    saved: 'Lo he guardado',
    continue: 'Continuar',
    changeName: 'Cambiar nombre',
    nameChanged: 'Tu nombre ha cambiado.',
    newDisplayName: 'Nombre visible nuevo',
    othersSee: 'Los demás jugadores ven este nombre.',
    logOut: 'Cerrar sesión',
    thisDevice: 'Solo en este dispositivo. Tus días y tu racha se conservan.',
    changePassword: 'Cambiar contraseña',
    passwordChanged:
      'Tu contraseña ha cambiado. Se ha cerrado la sesión en los demás dispositivos.',
    currentPassword: 'Contraseña actual',
    deleteAccount: 'Borrar mi cuenta',
    deleteNote:
      'Se borran tus resultados, tus rachas y las pruebas que has creado, con sus clasificaciones.',
    deleteTitle: '¿Borrar tu cuenta?',
    deleteConfirm:
      'No se puede deshacer, ni siquiera nosotros podemos. Escribe tu contraseña para continuar.',
    deleted: 'Se ha borrado tu cuenta con todo lo que tenía.',
  },

  games: {
    lead: 'Una pregunta tras otra, hasta que falles.',
    all: 'Todos los juegos',
    start: 'Empezar',
    find: 'Buscar un juego por su nombre',
    found: (n) =>
      n === 0
        ? 'Ningún juego tiene eso en el nombre.'
        : `${count(n, 'juego encontrado', 'juegos encontrados')}.`,
    options: {
      both: 'Las dos cosas',
      population: 'Población',
      area: 'Superficie',
      map: 'Con mapa',
      noMap: 'Sin mapa',
    },
    named: 'Nombrados hasta ahora',
    bestStreaks: 'Mejor racha:',
    streak: (n) => `Racha ${n}`,
    best: (n) => `Mejor racha ${n}`,
    over: (streak) =>
      streak > 0 ? `✗ Tu racha termina en ${streak}.` : '✗ Esta vez no.',
    unknown: 'No conocemos ningún lugar con ese nombre.',
    onlyCountries: 'No es uno de los 195 países, y aquí solo cuentan esos.',

    bigger: {
      title: '¿Mayor o menor?',
      about: 'Dos países: ¿cuál tiene más población, o más superficie?',
      rules: [
        'Ves dos países. Elige el que tiene más población, o más superficie.',
        'Cuanto más larga es tu racha, más se parecen.',
      ],
      choose: 'Qué comparar',
    },
    which: { population: '¿Cuál tiene más población?', area: '¿Cuál tiene más superficie?' },

    neighbours: {
      title: 'Vecinos',
      about: 'Nombra todos los países que tienen frontera con otro.',
      rules: [
        'Ves un país. Nombra todos los países con los que tiene frontera terrestre.',
        'Con tres países equivocados, pierdes. Las faltas de ortografía no cuentan como error.',
        'Solo cuentan los 195 países, sin sus territorios lejanos.',
        'Sin mapa es más difícil: solo lo ves al final.',
      ],
      choose: 'Cómo jugar',
      ask: 'Nombra todos los países con los que tiene frontera.',
    },
    itself: 'Ese es el propio país.',
    notNeighbour: (place, left) =>
      `${place}: no tiene frontera con él. ${left === 1 ? 'Un error más y pierdes.' : `Te quedan ${left} errores.`}`,
    neighboursAre: (names) => `Sus vecinos: ${names}.`,
    youMissed: (names) => `Te faltaba: ${names}.`,

    route: {
      title: 'Ruta',
      about: 'Llega de un país a otro nombrando los que hay en medio.',
      rules: [
        'Ves dos países. Nombra otros hasta que queden unidos por tierra, en cualquier orden.',
        'Puedes nombrar tres más de los que necesita el camino más corto.',
        'Solo cuentan los 195 países, sin sus territorios lejanos.',
        'Sin mapa es más difícil: solo lo ves al final.',
      ],
      choose: 'Cómo jugar',
      ask: (between) => `Únelos por tierra. El camino más corto tiene ${between} en medio.`,
    },
    left: (n) => (n === 1 ? 'Queda 1 intento' : `Quedan ${n} intentos`),
    onTheWay: (place) => `${place} está en un camino de los más cortos.`,
    detour: (place) => `${place} no está en ningún camino de los más cortos.`,
    perfect: 'Has encontrado uno de los caminos más cortos.',
    joined: (used, between, shortest) =>
      `Has nombrado ${used}, y bastaban ${between}. ${shortest}`,
    shortest: (way) => `Un camino de los más cortos: ${way}.`,
  },

  manage: {
    title: 'Administrar a este jugador',
    onlyYou: 'Esto solo lo ves tú, porque administras la web.',
    rename: 'Cambiarle el nombre',
    delete: 'Borrar esta cuenta',
    deleteTitle: (name) => `¿Borrar la cuenta de ${name}?`,
    deleteNote:
      'También se borran sus resultados y las pruebas que ha creado, con sus clasificaciones. No se puede deshacer.',
  },

  privacyPage: {
    stored: 'Qué guardamos',
    storedText:
      'Si creas una cuenta: tu usuario, tu nombre visible, tu idioma y la fecha. De tu contraseña y tu código de recuperación solo guardamos un «hash», que nadie puede leer, ni siquiera nosotros. También guardamos cómo juegas: tus respuestas y tiempos en los retos diarios, tu mejor resultado en cada prueba cuándo la jugaste por última vez, las pruebas que creas y en cuántos dispositivos tienes la sesión abierta. Si no tienes cuenta, no guardamos nada sobre ti.',
    notStored: 'Qué no guardamos',
    notStoredText:
      'No te pedimos el correo, el nombre real ni la edad. No hay anuncios, y ninguna otra empresa mide lo que haces aquí.',
    why: 'Para qué lo usamos',
    whyText:
      'Tu cuenta y tus resultados, para darte el juego al que te apuntas: sin usuario y contraseña no podemos crear una cuenta. Las direcciones de internet y las copias cifradas, para que la web sea segura y no se pierdan tus resultados. En la ley europea, lo primero es un contrato contigo y lo segundo un interés legítimo (RGPD, artículo 6.1, b y f). No usamos tus datos para nada más.',
    seen: 'Quién lo ve',
    seenText:
      'Cualquiera puede ver tu nombre visible y tus resultados en las clasificaciones, y las pruebas que hagas públicas. Los jugadores con cuenta también pueden abrir tu perfil, con tus estadísticas. Los demás jugadores nunca ven tu usuario.',
    browser: 'En tu navegador',
    browserText:
      'Una cookie mantiene tu sesión abierta durante 30 días o hasta que la cierres. El navegador también recuerda tu idioma, lo que practicas, tus mejores rachas en los juegos y la prueba que estás jugando.',
    where: 'Dónde está',
    whereText:
      'El servidor está en Render y la base de datos en Neon, ambos en Fráncfort (Alemania). Las páginas te llegan a través de una red con ordenadores en todo el mundo. Como en cualquier web, estas empresas ven la dirección de internet de cada visitante. Nosotros solo la usamos para frenar avalanchas de peticiones, y no la guardamos. Cada noche se envía una copia cifrada de la base de datos a GitHub, donde se conserva 30 días. Render, Neon y GitHub son empresas de Estados Unidos. Para lo que tratan fuera de la Unión Europea, se apoyan en el Marco de Privacidad de Datos UE-EE. UU. o en los contratos tipo de la Comisión Europea.',
    leaving: 'Cómo borrarlo',
    leavingText: (
      <>
        Puedes borrar tu cuenta cuando quieras en <Link to="/account">la página de tu cuenta</Link>
        . Tus resultados y pruebas se borran con ella al momento, y de las copias cifradas en un
        plazo de 30 días.
      </>
    ),
    rights: 'Tus derechos',
    rightsText: (
      <>
        Puedes pedirnos una copia de tus datos, corregirlos, borrarlos, limitar su uso o
        llevártelos a otro sitio, y oponerte a lo que hacemos con ellos. Si crees que los
        tratamos mal, puedes reclamar ante la autoridad de protección de datos de tu país. En
        España es la <a href="https://www.aepd.es">AEPD</a>.
      </>
    ),
    contact: 'Contacto',
    contactText: (
      <>
        Escríbenos en <a href={ISSUES}>la página del proyecto en GitHub</a>. Necesitas una
        cuenta de GitHub, y cualquiera puede leer lo que escribas allí, así que no incluyas
        datos personales.
      </>
    ),
  },

  creditsPage: {
    code: 'Código',
    codeText: (
      <>
        Atlas Daily es de código abierto: <a href={REPOSITORY}>su código está en GitHub</a>,
        con la licencia MIT.
      </>
    ),
    data: 'Datos de los países',
    dataText: (
      <>
        Contiene información de{' '}
        <a href="https://github.com/mledoze/countries">mledoze/countries</a>, que se ofrece
        aquí con la licencia{' '}
        <a href="https://opendatacommons.org/licenses/odbl/1-0/">
          Open Database License (ODbL) 1.0
        </a>
        . La hemos cambiado: tenemos nuestra propia lista y categorías, y hemos corregido
        algunos nombres y capitales. Puedes{' '}
        <a href="/api/places?lang=es">descargar nuestra versión</a> con la misma licencia. Las
        capitales en español vienen de <a href="https://www.wikidata.org">Wikidata</a>, que
        es de dominio público. La población es sobre todo del{' '}
        <a href="https://data.worldbank.org/indicator/SP.POP.TOTL">Banco Mundial</a> (
        <a href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</a>),
        redondeada, y el resto de Wikidata y del{' '}
        <a href="https://www.ssb.no/en">instituto de estadística de Noruega</a> (
        <a href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</a>). La{' '}
        <a href={bordersFile}>lista de fronteras</a> también es de mledoze/countries.
      </>
    ),
    flags: 'Banderas',
    flagsText: (
      <>
        De <a href="https://github.com/lipis/flag-icons">flag-icons</a>, de Panayiotis
        Lipiridis, con la <a href="/flags/LICENSE.txt">licencia MIT</a>. Las banderas de
        Abjasia, Chipre del Norte, Osetia del Sur, Somalilandia y Transnistria son archivos de
        dominio público de{' '}
        <a href="https://commons.wikimedia.org">Wikimedia Commons</a>.
      </>
    ),
    map: 'Mapa',
    mapText: (
      <>
        Hecho con <a href="https://www.naturalearthdata.com">Natural Earth</a>, que es de
        dominio público. Hemos cambiado algunas fronteras para seguir la posición de las
        Naciones Unidas.
      </>
    ),
    typefaces: 'Tipografías',
    typefacesText: (
      <>
        <a href="https://github.com/RedHatOfficial/Overpass">Overpass</a> y{' '}
        <a href="https://github.com/indestructible-type/Besley">Besley</a>, ambas con la
        licencia <a href="https://openfontlicense.org">SIL Open Font License 1.1</a>.
      </>
    ),
    packages: 'Programas',
    packagesText: (
      <>
        Esta web incluye programas y tipografías de código abierto.{' '}
        <a href="/licences.txt">Aquí están sus avisos de copyright y sus licencias</a>.
      </>
    ),
  },
}

export default es
