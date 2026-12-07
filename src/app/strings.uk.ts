/** Ukrainian UI text: the same keys as strings.en.ts. */
import type { IssueCode } from '../geometry/types';
import { ukPlural as pl } from './i18n';
import type { IssueArgs, Strings } from './strings.en';

const n = (v: unknown, d = 2) => Number(v).toFixed(d);

export const uk: Strings = {
  appTitle: 'Конструктор трас джимхани',

  help: {
    button: 'Довідка й посібник користувача (? або F1)',
    title: 'Посібник користувача',
    close: 'Закрити (Esc)',
    keys: '? або F1 відкриває й закриває посібник · Esc закриває',
  },

  // File
  trackName: 'Назва траси',
  newTrack: 'Нова',
  open: 'Відкрити…',
  save: 'Зберегти',
  examples: 'Завантажити приклад…',
  confirmNew: 'Почати нову порожню трасу? (Поточна лишиться в історії скасування, доки ви не перезавантажите сторінку.)',
  confirmReplace: 'Замінити поточну трасу?',
  openFailed: (msg: string) => `Не вдалося відкрити файл: ${msg}`,

  // Modes
  modes: { layout: 'Траса', route: 'Маршрут', preview: 'Заїзд', print: 'Друк' },
  modeSoon: { route: 'Редагування маршруту з’явиться в M3', preview: 'Анімація з’явиться в M4' } as Record<string, string>,

  print: {
    title: 'Сторінки',
    paper: 'Формат паперу',
    orientation: 'Орієнтація',
    landscape: 'Альбомна',
    portrait: 'Книжкова',
    perPage: 'Панелей на сторінці',
    perPageN: (k: number) => `${k} на стор.`,
    bw: 'Для чорно-білого друку (стилі ліній)',
    context: 'Попередня частина маршруту сірим',
    showPivots: 'Показувати вільні центри',
    setupSheet: 'Спершу аркуш розстановки',
    panels: (k: number) => `Панелі (${k})`,
    panelRow: (turns: number, crossings: number, overdraw: number) =>
      `${turns} ${pl(turns, 'поворот', 'повороти', 'поворотів')} · ${crossings} ${pl(crossings, 'перетин', 'перетини', 'перетинів')} · ${overdraw.toFixed(1)} м накладання`,
    autoHint: 'Поділено автоматично. Клацніть точку на маршруті, щоб додати або прибрати розрив.',
    manualHint: 'Розриви вручну (зберігаються з трасою). Клацніть точку, щоб додати або прибрати розрив.',
    auto: 'Повернути автоматичний поділ',
    output: 'Вивід',
    print: 'Друк…',
    pngStrip: 'PNG-стрічка',
    pngEach: 'PNG для кожної панелі',
    working: 'Рендеринг…',
    pdfHint: 'Щоб отримати PDF, виберіть «Зберегти як PDF» у вікні друку.',
    noRoute: 'Додайте маршрут, щоб друкувати панелі.',
  },

  // Params
  params: 'Їзда',
  radius: 'Радіус повороту R',
  clearance: 'Зазор до конуса c',
  centreMode: 'Центр повороту',
  centreGraze: 'Впритул (центр усередину)',
  centreCone: 'На конусі',
  fluidity: 'Плавність',
  fluidityEnds: ['Геометрична', 'Плавна'] as readonly [string, string],
  fluidSolving: 'Розрахунок плавної лінії…',
  fluidReady: (ms: number) => `Плавна лінія готова (${ms < 20 ? 'з кешу' : `${Math.round(ms)} мс`}).`,
  fluidFailed: 'Не вдалося розрахувати плавну лінію; показано геометричну.',
  fluidRouteHint: 'Під час редагування маршруту використовується геометрична лінія; плавну показано блідо.',
  preset: { beginner: 'Новачок', intermediate: 'Середній', advanced: 'Досвідчений' },
  grid: 'Сітка',
  gridStep: 'Крок прив’язки',
  snapToGrid: 'Прив’язка до сітки',

  // Selection
  selection: 'Виділення',
  nothingSelected: 'Клацніть порожнє місце, щоб додати конус. Клацніть конус або ворота, щоб виділити їх.',
  cone: 'Конус',
  label: 'Позначка',
  relativeTo: 'Відносно',
  relativeNone: '— абсолютні —',
  deleteCone: 'Видалити конус',
  turnsUsing: (k: number) => `Використовується в ${k} ${pl(k, 'повороті', 'поворотах', 'поворотах')} (видалення прибере їх).`,
  startGate: 'Стартові ворота',
  finishGate: 'Фінішні ворота',
  startFinishGate: 'Ворота старту / фінішу',
  gateType: 'Тип',
  gateTypes: { box4: 'Коробка (4 конуси)', 'box6-lanes': 'Коробка з доріжками S/G (6 конусів)', line2: 'Лінія (2 конуси)' },
  width: 'Ширина',
  depth: 'Глибина',
  rotation: 'Кут',
  startLane: 'Стартова доріжка',
  lanes: { left: 'Ліва', right: 'Права' },
  placeFinish: 'Поставити фінішні ворота',
  removeFinish: 'Прибрати фінішні ворота',
  finishDefault: 'Фінішних воріт немає: маршрут закінчується в стартових воротах.',

  // Issues
  length: 'Довжина траєкторії',
  issues: 'Проблеми',
  noIssues: 'Проблем немає',
  noRoute: 'Маршруту ще немає. Перейдіть у «Маршрут» (2) і клацайте біля конусів, щоб побудувати його.',

  // Canvas
  snap: 'прив’язка',
  snapOff: 'без прив’язки',
  hintLayout: 'Клац: додати конус · Перетягування: перемістити · Alt: без прив’язки · Del: видалити · Пробіл/тягнути порожнє: зсунути вид · F: показати все',
  hintPlaceFinish: 'Клацніть, де стоятимуть фінішні ворота · Esc: скасувати',
  hintView: 'Перетягування: зсунути вид · Коліщатко: масштаб · F: показати все',

  // Route
  route: 'Маршрут',
  turns: 'Повороти',
  routeEmpty: 'Клацніть біля конуса з того боку, яким має проїхати мотоцикл, щоб додати перший поворот.',
  routeEnd: 'нові повороти додаються сюди',
  appendAtEnd: 'Назад у кінець',
  pivotTool: 'Вільний центр',
  pivotToolTitle: 'Наступне клацання ставить вільний центр (те саме, що Alt+клац). Tab змінює напрямок.',
  clearRoute: 'Очистити маршрут',
  confirmClearRoute: 'Видалити всі повороти маршруту?',
  turn: (k: number) => `Поворот ${k}`,
  turnsRange: (a: number, b: number) => `Повороти ${a}–${b}`,
  direction: 'Напрямок',
  dirs: { L: 'Ліворуч (проти годинникової)', R: 'Праворуч (за годинниковою)' },
  flip: 'Змінити',
  laps: 'Кола',
  centreDefault: (m: string) => `Типовий (${m})`,
  centrePinned: 'Центр закріплено вручну.',
  centreAuto: 'Авто-центр',
  insertBefore: 'Вставити перед',
  deleteTurn: 'Видалити поворот',
  deleteTurns: 'Видалити повороти',
  repeat: 'Повтор',
  repeatTimes: 'Разів',
  repeatApply: 'Застосувати',
  repeatRemove: 'Прибрати повтор',
  repeatOf: (k: number) => `×${k}`,
  rangeHint: 'Shift+клац по іншому повороту виділяє діапазон для повтору.',
  pivotTurn: 'Вільний центр',
  insertingBefore: (k: number) => `Вставлення перед поворотом ${k}`,
  clickToAdd: (label: string, lap: boolean) => (lap ? `Клац: додаткове коло (${label})` : `Клац: ${label}`),
  hintRoute: 'Клацніть біля конуса з боку проїзду · Alt+клац: вільний центр · Ctrl+клац: виділити поворот · Backspace: прибрати останній',
  hintRouteKeys: 'Tab: інший бік · Alt: вільний центр',

  // Preview
  preview: 'Заїзд',
  play: 'Пуск',
  pause: 'Пауза',
  playKey: 'Пробіл: пуск / пауза',
  rate: 'Швидкість відтворення',
  seconds: (t: number) => `${t.toFixed(2)} с`,
  follow: 'Стежити',
  trail: 'Слід',
  heatmap: 'Кольори швидкості',
  bike: 'Мотоцикл',
  rider: 'Модель райдера',
  simPreset: 'Шаблон',
  presetClub: 'Клубний райдер',
  presetElite: 'Райдер еліти',
  presetCustom: 'Власні',
  maxLean: 'Макс. нахил',
  leanRate: 'Швидкість нахилу',
  accel: 'Розгін',
  brake: 'Гальмування',
  vMax: 'Макс. швидкість',
  minTransition: 'Перехід',
  hudTime: 'Час',
  hudSpeed: 'Швидкість',
  hudLean: 'Нахил',
  hudTurn: 'Поворот',
  noRoutePreview: 'Спершу побудуйте маршрут (режим «Маршрут»), щоб переглянути заїзд.',

  issue: {
    NO_TANGENT: (a) =>
      `Немає лінії від повороту ${a.from} до повороту ${a.to}: протилежні повороти з центрами ближче ніж 2R. Змініть бік або зменште R.`,
    START_INSIDE_CIRCLE: () => 'Точка старту всередині кола першого повороту.',
    FINISH_INSIDE_CIRCLE: () => 'Точка фінішу всередині кола останнього повороту.',
    CONE_HIT: (a) => `Траєкторія проходить за ${n(a.d)} м від конуса ${a.cone} (зазор ${a.c} м).`,
    START_KINK: (a) => `Лінія старту виходить із воріт під кутом ${n(a.deg, 0)}° до їхньої осі.`,
    START_EXIT: () => 'Траєкторія не виходить зі стартових воріт через їхній передній проїзд.',
    FINISH_ENTRY: () => 'Траєкторія не заходить у фінішні ворота через їхній передній проїзд.',
    OUT_OF_BOUNDS: (a) => `Траса має розмір ${n(a.w, 1)} × ${n(a.l, 1)} м (межа для International GP: менше ${a.maxW} × ${a.maxL} м).`,
    R_BELOW_BIKE_MIN: (a) => `R ${a.r} м менший за мінімальний радіус мотоцикла ${a.min} м.`,
    GRAZE_FALLBACK: (a) =>
      `Поворот ${a.turn}: ${
        a.why === 'loop'
          ? 'таку довгу петлю тут не пройти впритул'
          : a.why === 'bend'
            ? 'лінія впритул не огинає цей конус'
            : 'розрахунок лінії впритул не зійшовся'
      }; центром узято конус.`,
    GRAZE_WIDENED: (a) => `Поворот ${a.turn}: проходить за ${n(a.g)} м від конуса (а не ${n(a.c)}), щоб лінія з’єдналася.`,
    GRAZE_OFF_ARC: (a) => `Поворот ${a.turn}: через закріплений центр точка дотику до конуса опинилася поза проїханою дугою.`,
    GRAZE_R_LT_C: (a) => `Поворот ${a.turn}: R менший за зазор до конуса; центром узято конус.`,
    MISSING_REF: (a) => `Поворот ${a.n} посилається на конус або вільний центр, якого немає.`,
    FLUID_NOT_CONVERGED: (a) => `Плавна лінія зійшлася не повністю (похибка обмежень ${n(a.err, 3)} м).`,
  } as Record<IssueCode, (a: IssueArgs) => string>,

  u: { m: 'м', s: 'с', kmh: 'км/год', ms: 'м/с', ms2: 'м/с²', degS: '°/с', pxm: 'пкс/м' },
  dirShort: { L: 'Л', R: 'П' },
  language: 'Мова',
  untitled: 'Траса без назви',
  sheet: {
    page: (a: number, b: number) => `Сторінка ${a}/${b}`,
    setup: 'Аркуш розстановки',
    head: ['Конус', 'x (м)', 'y (м)', 'Відст. (м)', 'Азимут'],
    note: 'Відстань і азимут від середини переднього краю стартових воріт; 0° = прямо вздовж траси, + = праворуч.',
    breakAdd: 'Розірвати панель тут',
    breakRemove: 'Прибрати цей розрив',
    cones: (k: number) => `${k} ${pl(k, 'конус', 'конуси', 'конусів')}`,
    fluidity: (f: string) => `плавність ${f}`,
  },

  undo: 'Скасувати',
  redo: 'Повторити',
  metres: (v: number) => `${v.toFixed(2)} м`,
};
