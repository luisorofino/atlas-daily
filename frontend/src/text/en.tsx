import { Link } from 'react-router'
import bordersFile from '../borders.json?url&no-inline'
import type { Difficulty } from '../quizzes'
import { ISSUES, REPOSITORY } from '../repository'

// Every word of the pages in English. The other languages have the same shape, so the
// site doesn't build if one of them misses a text. The names of the places and the
// messages about wrong passwords and so on come from the backend.

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

const en = {
  // The sections and what is around every page.
  daily: 'Daily',
  practice: 'Practice',
  quizzesTitle: 'Quizzes',
  gamesTitle: 'Games',
  map: 'Map',
  countries: 'Countries',
  main: 'Main',
  explore: 'Explore',
  skipToContent: 'Skip to the content',
  logIn: 'Log in',
  profile: 'Profile',
  credits: 'Credits',
  privacy: 'Privacy',
  cancel: 'Cancel',
  language: 'Language',

  // Waiting, and what can go wrong.
  loading: 'Loading…',
  loadingSlow: 'Loading… If the server was asleep, this can take about a minute.',
  wakingUp: 'The server is waking up. This can take about a minute.',
  loadingMap: 'Loading the map…',
  noPlaces: 'The countries could not be loaded.',
  noMap: 'The map could not be loaded.',
  noConnection: 'We could not reach the server. Check your connection.',
  notReady: 'The server is not ready. Try again in a minute.',
  tryAgain: 'Try again',
  noPage: 'This page doesn’t exist.',
  goToDaily: 'Go to the daily',

  // The places. The regions are the ones the backend sends.
  regions: {
    Africa: 'Africa',
    Americas: 'Americas',
    Asia: 'Asia',
    Europe: 'Europe',
    Oceania: 'Oceania',
  } as Record<string, string>,
  dependencies: 'Dependencies',
  unrecognised: 'Unrecognised or partly recognised',

  // What each kind of question asks, and what goes before its answer in a list.
  kinds: {
    flag: { ask: () => 'Whose flag is this?', about: () => 'This flag: ' },
    capital: {
      ask: (place) => `What is the capital of ${place}?`,
      about: (place) => `Capital of ${place}: `,
    },
    shape: { ask: () => 'Which place has this shape?', about: () => 'This shape: ' },
    map: {
      ask: (place) => `Where is ${place}? Click it on the map.`,
      about: () => 'On the map: ',
    },
  } as Record<string, { ask: (place: string) => string; about: (place: string) => string }>,

  // A round, in practice and in the daily.
  round: {
    stop: 'Stop',
    question: (n: number, length: number) => `Question ${n} of ${length}`,
    score: (score: number) => `Score ${score}`,
    flagToIdentify: 'Flag to identify',
    shapeToIdentify: 'Outline to identify',
    rightAnswer: ', right answer',
    wrongAnswer: ', your wrong answer',
    answer: 'Answer',
    dontKnow: 'I don’t know',
    next: 'Next',
    seeResult: 'See result',
    continue: 'Continue',
    right: '✓ Right!',
    wrong: (answer: string) => `✗ Wrong. The answer is ${answer}.`,
    wrongOnMap: (place: string, picked?: string) =>
      `✗ Wrong.${picked ? ` You picked ${picked}.` : ''} ${place} is marked on the map.`,
    sameFlag: (place: string, twin: string) =>
      `This one is ${place}, but the flag of ${twin} looks the same.`,
    alsoCapital: (capitals: string) => `Also a capital: ${capitals}.`,
    placeMissing: 'This place is missing. Reload the page.',
  },

  // The result of a round, and the list of answers.
  result: {
    score: (right: number, length: number) => `You got ${right} of ${length}`,
    scoreInTime: (right: number, length: number, time: string) =>
      `You got ${right} of ${length} in ${time}`,
    stopped: (right: number) => `You stopped with ${right} right`,
    playAgain: 'Play again',
    practiseMistakes: 'Practise the mistakes',
    change: 'Change what to practise',
    toLearn: 'To learn',
    answers: 'Answers',
    right: '✓ Right',
    notAnswered: '✗ Not answered',
    youAnswered: (choice: string) => `You answered ${choice}`,
    didntKnow: 'You didn’t know',
  },

  // Choosing what to practise.
  setup: {
    what: 'What to practise',
    flags: 'Flags',
    capitals: 'Capitals',
    map: 'Places on the map',
    shapes: 'Shapes',
    how: 'How to answer',
    options: 'Choose from four options',
    typed: 'Type the answer (harder)',
    howMany: 'How many questions',
    all: 'All',
    other: 'Another number',
    typeHowMany: 'Type how many questions',
    ofAll: (most: number) => `of ${most}`,
    include: 'Include',
    which: 'Which places',
    byRegion: 'By region',
    byHand: 'Choose by hand',
    regions: 'Regions',
    places: 'Places',
    find: 'Find a place',
    selectAll: 'Select all shown',
    clear: 'Clear',
    noMatch: 'No place matches.',
    start: 'Start',
    summary: (places: number, questions: number) =>
      `${count(places, 'place')}, ${count(questions, 'question')}`,
    tickSomething: 'Nothing to ask: tick what to practise.',
    tickCategory: 'Nothing to ask: tick which places to include.',
    chooseRegion: 'Nothing to ask: choose at least one region.',
    choosePlace: 'Nothing to ask: choose at least one place.',
    noneInRegions: (places: number) =>
      `Nothing to ask: ${count(places, 'chosen place')} with no question of this kind.`,
    noneByHand: (places: number) =>
      `Nothing to ask: ${count(places, 'picked place')} with no question of this kind.`,
    silent: (places: number) => `${count(places, 'picked place')} with no question to ask.`,
  },

  // The daily challenges.
  challenge: {
    nextIn: 'Next daily in',
    // The list: what it is, and what you have left.
    title: 'Daily challenges',
    about: 'New ones every day, the same for everyone. You have one attempt at each.',
    left: (n: number) =>
      n === 0 ? 'All done for today' : `${n === 1 ? 'challenge' : 'challenges'} left today`,
    inTotal: (n: number) => `${n === 1 ? 'challenge' : 'challenges'} today`,
    toDo: 'To do',
    done: 'Done today',
    today: 'Today’s challenges',
    newIn: 'New ones in',
    starts: (time: string) => `At ${time}, your time`,
    join: (
      <>
        <Link to="/account">Log in</Link> or <Link to="/signup">sign up</Link> to play the
        daily. You can <Link to="/practice">practise</Link> without an account.
      </>
    ),
    leaderboard: 'Leaderboard',
    // What the card of a challenge says and offers, by how it is going.
    progress: {
      'not started': () => 'Not played yet',
      playing: () => 'Started: the clock is running',
      finished: (score: number, length: number, time: string) =>
        `✓ ${score} of ${length} in ${time}`,
      stopped: () => 'Stopped',
    },
    actions: {
      'not started': 'Play',
      playing: 'Continue',
      finished: 'See result',
      stopped: 'See answers',
    },
    all: 'All dailies',
    loggedOut:
      'You were logged out. If you had started, log in to go on: the clock keeps running.',
    oneAttempt: 'You have one attempt.',
    clockRuns: 'The clock runs from Start to your last answer, even if you close the page.',
    start: 'Start',
    goToNew: 'Go to the new daily',
    stopTitle: 'Stop this daily?',
    stopNoReplay: 'You will see the answers, so you can’t play it again today.',
    stopNoRanking: 'It won’t count for the leaderboard.',
    stopStreak: 'Your streak ends.',
    keepPlaying: 'Keep playing',
    stopForToday: 'Stop for today',
  },

  // The leaderboard and the past days.
  player: {
    logIn: 'You need an account to see the profiles of the players.',
    you: 'This is how the other players see you.',
    yourAccount: 'Your account',
    seeProfile: 'See your profile as others do',
    dailies: 'Daily challenges',
    days: 'Days finished',
    average: 'Average right',
    best: 'Best result',
    quizzes: 'Quizzes with a result',
    quiz: 'Quiz',
    noResults: 'No quiz played with a clock yet.',
    made: 'Quizzes they made',
  },

  days: {
    day: 'Day',
    today: 'Today',
    yesterday: 'Yesterday',
    place: 'Place',
    player: 'Player',
    right: 'Right',
    time: 'Time',
    you: '(you)',
    nobody: 'Nobody has finished it yet.',
    players: (n: number) => `${count(n, 'player')}.`,
    title: 'Your days',
    streak: 'Streak',
    bestStreak: 'Best streak',
    yourBest: 'Your best',
    days: (n: number) => count(n, 'day'),
    score: (right: number, length: number) => `${right} of ${length}`,
    notFinished: 'Not finished',
    older: 'Show older days',
  },

  // The map.
  worldMap: {
    choose: 'Choose a place on the map to see what it is.',
    alsoShow: 'Also show',
    toBeAsked: (
      <>
        To be asked where places are, tick “Places on the map” in{' '}
        <Link to="/practice">Practice</Link>.
      </>
    ),
    label: 'World map',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    wholeWorld: 'Whole world',
    keys: 'Arrow keys move the map, plus and minus zoom, and Enter picks the place in the centre.',
  },

  countryList: {
    title: (n: number) => `${n} countries`,
  },

  // Everything about one place.
  details: {
    capital: (n: number): string => (n > 1 ? 'Capitals' : 'Capital'),
    noCapital: 'None',
    region: 'Region',
    category: 'Category',
    categories: {
      sovereign: 'Country',
      dependency: 'Dependency',
      unrecognised: 'Unrecognised or partly recognised',
    } as Record<string, string>,
    population: (year: number | null) => (year ? `Population (${year})` : 'Population'),
    area: 'Size',
    seeOnMap: 'See it on the map',
    close: 'Close',
  },

  // The quizzes. "what" is by what you type, and then by what you see.
  quizzes: {
    lead: 'Name as many as you can before the time runs out.',
    ours: 'From Atlas Daily',
    yours: 'Yours',
    players: 'From other players',
    find: 'Find a quiz by its name',
    found: (n: number) =>
      n === 0 ? 'No quiz fits.' : `${n} ${n === 1 ? 'quiz' : 'quizzes'} found.`,
    difficulty: 'Difficulty',
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard', extreme: 'Extreme' } as Record<
      Difficulty,
      string
    >,
    anyLevel: 'Any',
    recent: 'Recently played',
    mostPlayed: 'Most played',
    plays: (n: number) => (n === 1 ? 'Played once' : `Played ${n} times`),
    what: {
      name: {
        list: 'Name the places',
        map: 'Name the places on the map',
        flag: 'Name the place of each flag',
        shape: 'Name the place of each shape',
        capital: 'Name the place of each capital',
        none: 'Name the places without seeing which ones you have',
      },
      capital: {
        list: 'Name the capitals',
        map: 'Name the capitals of the places on the map',
        flag: 'Name the capital for each flag',
        shape: 'Name the capital for each shape',
        none: 'Name the capitals without seeing which ones you have',
      },
    } as Record<'name' | 'capital', Record<string, string>>,
    size: (answers: number, time: string) => `${count(answers, 'answer')} in ${time}`,
    by: (name: string) => `By ${name}`,
    public: 'Public',
    private: 'Private',
    all: 'All quizzes',
    otherLanguage: (name: string) =>
      `This quiz is in ${name}. Change the language in your profile to play it.`,
    start: 'Start',
    again: 'Play again',
    untimed: 'Play without a clock',
    untimedNote: 'Without a clock, it doesn’t count for the high scores.',
    joinNote: 'Log in before you start if you want to be in the high scores.',
    typeName: 'Type a name',
    typeCapital: 'Type a capital',
    skip: 'Skip',
    giveUp: 'Give up',
    giveUpTitle: 'End the quiz?',
    giveUpNote: 'You will see the answers. What you have found so far counts.',
    dropClock: 'Drop the clock',
    dropClockTitle: 'Go on without a clock?',
    dropClockNote:
      'You keep your answers and can take as long as you like, but this game won’t count for the high scores. You can’t bring the clock back.',
    right: 'Right',
    already: 'You already have that one.',
    notAnAnswer: 'That isn’t one of the answers.',
    notThisOne: 'Not this one.',
    took: (time: string) => `In ${time}.`,
    saving: 'Saving your result…',
    record: 'Your best result so far!',
    best: (found: number, time: string) => `Your best is ${found} in ${time}.`,
    notCounted: 'This time doesn’t count for the high scores.',
    youMissed: 'You missed',
    youGot: 'You got',
    missing: 'Missing',
    highscores: 'High scores',
    nobody: 'Nobody has played it with a clock yet.',
    ranking: (players: number, length: number) =>
      `${count(players, 'player')}. Best result of each, out of ${length}.`,
  },

  // Making a quiz.
  maker: {
    make: 'Make your own quiz',
    change: 'Change the quiz',
    logIn: 'You need an account to make quizzes.',
    notYours: 'Only the person who made this quiz can change it.',
    title: 'Title',
    titleHint: (language: string) =>
      `3 to 60 characters. The quiz only appears on the pages in ${language}.`,
    clue: 'What you see',
    clues: {
      list: 'An empty list',
      map: 'The map',
      flag: 'Flags, one by one',
      shape: 'Shapes, one by one',
      capital: 'Capitals, one by one',
      none: 'Nothing, only how many you have',
    } as Record<string, string>,
    answer: 'What you type',
    answers: { name: 'The name of the place', capital: 'Its capital' },
    byRules: 'By rules',
    byHand: 'Choose them one by one',
    categories: {
      sovereign: 'Countries',
      dependency: 'Dependencies',
      unrecognised: 'Unrecognised places',
    } as Record<string, string>,
    letters: 'Letters',
    anyLetters: 'Any',
    starts: 'Starts with…',
    contains: 'Contains…',
    inName: 'In the name',
    inCapital: 'In the capital',
    cut: 'How many',
    cuts: {
      all: 'All of them',
      'population most': 'Those with the most people',
      'population least': 'Those with the fewest people',
      'area most': 'The biggest',
      'area least': 'The smallest',
    } as Record<string, string>,
    howMany: 'How many of them',
    time: 'Time',
    who: 'Who can see it',
    public: 'Everybody',
    private: 'Only me',
    count: (n: number) => (n === 0 ? 'No place fits yet.' : `${count(n, 'answer')}.`),
    see: 'See the answers',
    clears: 'Saving this change clears the high scores, because it is another quiz now.',
    try: 'Try it',
    tried: (found: number, length: number, time: string) =>
      `You tried it: ${found} of ${length} in ${time}.`,
    save: 'Save',
    copy: 'Copy the link',
    copied: 'Copied.',
    delete: 'Delete',
    deleteTitle: (title: string) => `Delete “${title}”?`,
    deleteNote: 'Its high scores go too. This can’t be undone.',
    keep: 'Keep it',
  },

  // Accounts.
  account: {
    username: 'Username',
    password: 'Password',
    displayName: 'Display name',
    inviteCode: 'Invite code',
    inviteHint: 'For now, you need one from somebody who already plays.',
    closed: 'For now, no new accounts can be created. You can still practise without one.',
    recoveryCode: 'Recovery code',
    newPassword: 'New password',
    show: (field: string) => `Show ${field.toLowerCase()}`,
    passwordHint: 'At least 10 characters. Three or four random words work well.',
    logIn: 'Log in',
    forgot: 'I forgot my password',
    noAccount: (
      <>
        No account yet? <Link to="/signup">Sign up</Link>. You don’t need an account to
        practise.
      </>
    ),
    signUp: 'Sign up',
    create: 'Create account',
    usernameHint: 'Only for logging in. Nobody else sees it.',
    displayNameHint:
      'Other players see this one, so it can’t be your username. You can change it later.',
    haveAccount: (
      <>
        Already have an account? <Link to="/account">Log in</Link>
      </>
    ),
    privacy: (
      <>
        No email needed. See <Link to="/privacy">what we store about you</Link>.
      </>
    ),
    forgotTitle: 'Forgot your password?',
    useCode:
      'Use the recovery code you got when you signed up. It works once: you will get a new one.',
    setPassword: 'Set new password',
    saveCode: 'Save your recovery code',
    onlyWayBack:
      'If you forget your password, this code is the only way back into your account. We can’t show it again.',
    copy: 'Copy',
    copied: 'Copied. Now paste it somewhere safe.',
    saved: 'I have saved it',
    continue: 'Continue',
    changeName: 'Change name',
    nameChanged: 'Your name has changed.',
    newDisplayName: 'New display name',
    othersSee: 'Other players see this name.',
    logOut: 'Log out',
    thisDevice: 'On this device only. Your days and your streak stay.',
    changePassword: 'Change password',
    passwordChanged: 'Your password has changed. Other devices have been logged out.',
    currentPassword: 'Current password',
    deleteAccount: 'Delete my account',
    deleteNote:
      'This deletes your results, your streaks and the quizzes you made, with their high scores.',
    deleteTitle: 'Delete your account?',
    deleteConfirm: 'This can’t be undone, not even by us. Type your password to go on.',
    deleted: 'Your account and everything in it have been deleted.',
  },

  // The games. Each one has its texts under its own name.
  games: {
    lead: 'One question after another, until you miss.',
    all: 'All games',
    start: 'Start',
    find: 'Find a game by its name',
    found: (n: number) =>
      n === 0 ? 'No game has that in its name.' : `${n} ${n === 1 ? 'game' : 'games'} found.`,
    // The ways to play them.
    options: {
      both: 'Both',
      population: 'People',
      area: 'Land',
      map: 'With the map',
      noMap: 'Without the map',
    } as Record<string, string>,
    named: 'Named so far',
    bestStreaks: 'Best streak:',
    streak: (n: number) => `Streak ${n}`,
    best: (n: number) => `Best streak ${n}`,
    over: (streak: number) =>
      streak > 0 ? `✗ Your streak ends at ${streak}.` : '✗ Not this time.',
    unknown: 'We don’t know any place with that name.',
    onlyCountries: 'That isn’t one of the 195 countries, and only those count here.',

    bigger: {
      title: 'Bigger or smaller?',
      about: 'Two countries: which one has more people, or more land?',
      rules: [
        'You see two countries. Pick the one with more people, or with more land.',
        'The longer your streak, the more alike they are.',
      ],
      choose: 'What to compare',
    },
    which: { population: 'Which has more people?', area: 'Which has more land?' },

    neighbours: {
      title: 'Neighbours',
      about: 'Name every country that borders another one.',
      rules: [
        'You see a country. Name every country that it has a land border with.',
        'With three wrong countries you lose. Spelling mistakes don’t count as wrong.',
        'Only the 195 countries count, and not their faraway territories.',
        'Without the map it’s harder: you only see it at the end.',
      ],
      choose: 'How to play',
      ask: 'Name every country that borders it.',
    },
    itself: 'That is the country itself.',
    notNeighbour: (place: string, left: number) =>
      `${place} doesn’t border it. ${left === 1 ? 'One more mistake and you lose.' : `${left} mistakes left.`}`,
    neighboursAre: (names: string) => `Its neighbours: ${names}.`,
    youMissed: (names: string) => `You missed: ${names}.`,

    route: {
      title: 'Route',
      about: 'Get from one country to another by naming the ones in between.',
      rules: [
        'You see two countries. Name others until they are joined by land, in any order.',
        'You can name three more than the shortest way needs.',
        'Only the 195 countries count, and not their faraway territories.',
        'Without the map it’s harder: you only see it at the end.',
      ],
      choose: 'How to play',
      ask: (between: number) => `Join them by land. The shortest way has ${between} in between.`,
    },
    left: (n: number) => (n === 1 ? '1 try left' : `${n} tries left`),
    onTheWay: (place: string) => `${place} is on a shortest way.`,
    detour: (place: string) => `${place} isn’t on a shortest way.`,
    perfect: 'You found a shortest way.',
    joined: (used: number, between: number, shortest: string) =>
      `You named ${used}, and ${between} were enough. ${shortest}`,
    shortest: (way: string) => `A shortest way: ${way}.`,
  },

  // What the admin sees in the profile of another player.
  manage: {
    title: 'Manage this player',
    onlyYou: 'Only you see this, because you are the admin.',
    rename: 'Change their name',
    delete: 'Delete this account',
    deleteTitle: (name: string) => `Delete the account of ${name}?`,
    deleteNote:
      'Their results and the quizzes they made go too, with the high scores. This can’t be undone.',
  },

  privacyPage: {
    stored: 'What we store',
    storedText:
      'If you create an account: your username, your display name, your language and the date. Of your password and your recovery code we only keep a hash, which nobody can read, not even us. We also store how you play: your answers and times in the daily challenges, your best result in each quiz when you last played it, the quizzes you make, and on how many devices you are logged in. Without an account, we store nothing about you.',
    notStored: 'What we don’t store',
    notStoredText:
      'We don’t ask for your email, your real name or your age. There are no ads, and no other company measures what you do here.',
    why: 'Why we use it',
    whyText:
      'Your account and your results, to give you the game you sign up for: without a username and a password we can’t make an account. Internet addresses and encrypted copies, to keep the site safe and not lose your results. In European law, the first is a contract with you and the second a legitimate interest (GDPR, article 6.1, b and f). We don’t use your data for anything else.',
    seen: 'Who sees it',
    seenText:
      'Anyone can see your display name and your results in the leaderboards, and the quizzes you make public. Players with an account can also open your profile, with your statistics. Other players never see your username.',
    browser: 'In your browser',
    browserText:
      'A cookie keeps you logged in, for 30 days or until you log out. The browser also remembers your language, what you practise, your best streaks in the games and the quiz you are playing.',
    where: 'Where it is',
    whereText:
      'The server is at Render and the database at Neon, both in Frankfurt, Germany. The pages reach you through a network with computers all over the world. As with any website, these companies see the internet address of each visitor. We only use it to stop floods of requests, and don’t save it. Every night an encrypted copy of the database goes to GitHub, where it is kept for 30 days. Render, Neon and GitHub are companies from the United States. For what they handle outside the European Union, they rely on the EU–US Data Privacy Framework or on the standard contracts of the European Commission.',
    leaving: 'Deleting it',
    leavingText: (
      <>
        You can delete your account at any time on <Link to="/account">your account page</Link>.
        Your results and quizzes go with it at once, and from the encrypted copies within 30
        days.
      </>
    ),
    rights: 'Your rights',
    rightsText: (
      <>
        You can ask us for a copy of your data, to correct it, to delete it, to limit how we use
        it, or to take it elsewhere, and you can object to what we do with it. If you think that
        we handle it badly, you can complain to the data protection authority of your country.
        In Spain it is the <a href="https://www.aepd.es">AEPD</a>.
      </>
    ),
    contact: 'Contact',
    contactText: (
      <>
        Write to us on <a href={ISSUES}>this project’s page on GitHub</a>. You need a GitHub
        account, and anyone can read what you write there, so leave out personal details.
      </>
    ),
  },

  creditsPage: {
    code: 'Code',
    codeText: (
      <>
        Atlas Daily is open source: <a href={REPOSITORY}>its code is on GitHub</a>, under the
        MIT licence.
      </>
    ),
    data: 'Country data',
    dataText: (
      <>
        Contains information from{' '}
        <a href="https://github.com/mledoze/countries">mledoze/countries</a>, which is made
        available here under the{' '}
        <a href="https://opendatacommons.org/licenses/odbl/1-0/">
          Open Database License (ODbL) 1.0
        </a>
        . We changed it: we keep our own list and categories, and corrected some names and
        capitals. You can <a href="/api/places">download our version</a> under the same
        licence. The capitals in other languages come from{' '}
        <a href="https://www.wikidata.org">Wikidata</a>, which is in the public domain. The
        population is mostly from the{' '}
        <a href="https://data.worldbank.org/indicator/SP.POP.TOTL">World Bank</a> (
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), rounded, and
        the rest from Wikidata and <a href="https://www.ssb.no/en">Statistics Norway</a> (
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). The{' '}
        <a href={bordersFile}>list of borders</a> is from mledoze/countries too.
      </>
    ),
    flags: 'Flags',
    flagsText: (
      <>
        From <a href="https://github.com/lipis/flag-icons">flag-icons</a> by Panayiotis
        Lipiridis, under the <a href="/flags/LICENSE.txt">MIT licence</a>. The flags of
        Abkhazia, Northern Cyprus, Somaliland, South Ossetia and Transnistria are public
        domain files from <a href="https://commons.wikimedia.org">Wikimedia Commons</a>.
      </>
    ),
    map: 'Map',
    mapText: (
      <>
        Made with <a href="https://www.naturalearthdata.com">Natural Earth</a>, which is in
        the public domain. We changed some borders to follow the position of the United
        Nations.
      </>
    ),
    typefaces: 'Typefaces',
    typefacesText: (
      <>
        <a href="https://github.com/RedHatOfficial/Overpass">Overpass</a> and{' '}
        <a href="https://github.com/indestructible-type/Besley">Besley</a>, both under the{' '}
        <a href="https://openfontlicense.org">SIL Open Font License 1.1</a>.
      </>
    ),
    packages: 'Software',
    packagesText: (
      <>
        This site includes open source software and typefaces.{' '}
        <a href="/licences.txt">Their copyright notices and licences are here</a>.
      </>
    ),
  },
}

export type Texts = typeof en
export default en
