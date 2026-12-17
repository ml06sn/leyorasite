import PptxGenJS from 'pptxgenjs';
import path from 'path';
import fs from 'fs';

const WORKSPACE_ROOT = process.cwd();
const OUTPUT_PATH = path.resolve(WORKSPACE_ROOT, 'LEYORA_Presentation.pptx');

function imgPath(fileName: string): string {
  return path.resolve(WORKSPACE_ROOT, 'src/assets/images', fileName);
}

// Color Palette (Deep Navy / Slate / Editorial Sky Accent)
const C = {
  navy: '0F172A',
  navyLight: '1E293B',
  sky: '0369A1',
  skyBright: '0EA5E9',
  emerald: '047857',
  amber: 'B45309',
  bgLight: 'F8FAFC',
  white: 'FFFFFF',
  border: 'CBD5E1',
  textDark: '0F172A',
  textMuted: '475569',
  textLight: '94A3B8',
  softSky: 'E0F2FE',
  softEmerald: 'D1FAE5',
  softAmber: 'FEF3C7',
};

const FONT_HEAD = 'Georgia';
const FONT_BODY = 'Calibri';

function addSlideHeader(
  slide: PptxGenJS.Slide,
  sectionNum: string,
  title: string,
  subtitle?: string,
  dark = false
) {
  slide.addText(sectionNum.toUpperCase(), {
    x: 0.65,
    y: 0.4,
    w: 8.0,
    h: 0.28,
    fontFace: FONT_BODY,
    fontSize: 10,
    bold: true,
    color: dark ? C.skyBright : C.sky,
    charSpacing: 1.5,
  });

  slide.addText(title, {
    x: 0.65,
    y: 0.68,
    w: 11.8,
    h: 0.55,
    fontFace: FONT_HEAD,
    fontSize: 26,
    bold: true,
    color: dark ? C.white : C.textDark,
  });

  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.65,
      y: 1.24,
      w: 11.8,
      h: 0.35,
      fontFace: FONT_BODY,
      fontSize: 13,
      color: dark ? C.textLight : C.textMuted,
    });
  }

  // Thin rule line
  slide.addShape('line', {
    x: 0.65,
    y: subtitle ? 1.66 : 1.32,
    w: 12.03,
    h: 0,
    line: { color: dark ? C.navyLight : C.border, width: 1 },
  });
}

function addSlideFooter(slide: PptxGenJS.Slide, slideNum: number, total: number, dark = false) {
  slide.addText('LEYORA — Информационная система бюро путешествий и турагентства', {
    x: 0.65,
    y: 7.05,
    w: 9.0,
    h: 0.28,
    fontFace: FONT_BODY,
    fontSize: 9.5,
    color: dark ? C.textLight : C.textMuted,
  });
  slide.addText(`${slideNum} / ${total}`, {
    x: 11.2,
    y: 7.05,
    w: 1.48,
    h: 0.28,
    align: 'right',
    fontFace: FONT_BODY,
    fontSize: 9.5,
    bold: true,
    color: dark ? C.skyBright : C.sky,
  });
}

function addCard(
  slide: PptxGenJS.Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  body: string,
  opts?: { accent?: string; dark?: boolean; tag?: string }
) {
  const isDark = opts?.dark ?? false;
  const accent = opts?.accent ?? C.sky;

  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: isDark ? C.navyLight : C.white },
    line: { color: isDark ? '334155' : C.border, width: 1 },
  });

  if (opts?.tag) {
    slide.addText(opts.tag, {
      x: x + 0.22,
      y: y + 0.18,
      w: w - 0.44,
      h: 0.24,
      fontFace: FONT_BODY,
      fontSize: 9.5,
      bold: true,
      color: accent,
    });
  }

  slide.addText(title, {
    x: x + 0.22,
    y: y + (opts?.tag ? 0.44 : 0.22),
    w: w - 0.44,
    h: 0.36,
    fontFace: FONT_BODY,
    fontSize: 14,
    bold: true,
    color: isDark ? C.white : C.textDark,
  });

  slide.addText(body, {
    x: x + 0.22,
    y: y + (opts?.tag ? 0.84 : 0.62),
    w: w - 0.44,
    h: h - (opts?.tag ? 1.0 : 0.78),
    fontFace: FONT_BODY,
    fontSize: 11.5,
    color: isDark ? 'CBD5E1' : C.textMuted,
    valign: 'top',
  });
}

function toTableRows(rows: (string | PptxGenJS.TableCell)[][]): PptxGenJS.TableRow[] {
  return rows.map((row) =>
    row.map((cell) => (typeof cell === 'string' ? { text: cell } : cell))
  );
}

export async function generatePresentation(): Promise<string> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.author = 'LEYORA Travel Bureau';
  pptx.company = 'LEYORA';
  pptx.subject = 'Разработка информационной системы бюро путешествий и турагентства';
  pptx.title = 'LEYORA — Информационная система бюро путешествий';

  const TOTAL_SLIDES = 17;

  // =========================================================================
  // SLIDE 1: TITLE SLIDE
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.navy };

    const hero = imgPath('hero_travel_horizon_1796037829712.jpg');
    if (fs.existsSync(hero)) {
      s.addImage({ path: hero, x: 6.4, y: 0, w: 6.933, h: 7.5, sizing: { type: 'cover', w: 6.933, h: 7.5 } });
      // Gradient-like dark overlay strip on left seam
      s.addShape('rect', {
        x: 6.4,
        y: 0,
        w: 6.933,
        h: 7.5,
        fill: { color: C.navy, transparency: 55 },
      });
    }

    s.addShape('rect', { x: 0.75, y: 1.05, w: 0.9, h: 0.06, fill: { color: C.skyBright } });

    s.addText('LEYORA', {
      x: 0.75,
      y: 1.28,
      w: 5.5,
      h: 0.75,
      fontFace: FONT_HEAD,
      fontSize: 44,
      bold: true,
      color: C.white,
    });

    s.addText('Разработка информационной системы\nбюро путешествий и турагентства', {
      x: 0.75,
      y: 2.15,
      w: 5.6,
      h: 1.35,
      fontFace: FONT_BODY,
      fontSize: 22,
      bold: true,
      color: 'E2E8F0',
    });

    s.addText(
      'Веб-платформа полного цикла: поиск туров, отелей и ж/д направлений, классы Эконом и Люкс, мультивалютность, защищённый платёжный шлюз, Push-уведомления, live-чат и CRM-панель менеджера.',
      {
        x: 0.75,
        y: 3.65,
        w: 5.4,
        h: 1.25,
        fontFace: FONT_BODY,
        fontSize: 13,
        color: C.textLight,
      }
    );

    const pills = [
      'React 19 + TypeScript',
      'Node.js + Express + WS',
      'PostgreSQL (Cloud SQL)',
      'Firebase Auth',
    ];
    pills.forEach((label, idx) => {
      const px = 0.75 + (idx % 2) * 2.65;
      const py = 5.2 + Math.floor(idx / 2) * 0.55;
      s.addShape('roundRect', {
        x: px,
        y: py,
        w: 2.48,
        h: 0.42,
        rectRadius: 0.06,
        fill: { color: C.navyLight },
        line: { color: '334155', width: 1 },
      });
      s.addText(label, {
        x: px,
        y: py,
        w: 2.48,
        h: 0.42,
        align: 'center',
        valign: 'middle',
        fontFace: FONT_BODY,
        fontSize: 10.5,
        bold: true,
        color: C.skyBright,
      });
    });

    s.addText('2026 · Презентация проекта', {
      x: 0.75,
      y: 6.75,
      w: 5.0,
      h: 0.3,
      fontFace: FONT_BODY,
      fontSize: 11,
      color: C.textLight,
    });
  }

  // =========================================================================
  // SLIDE 2: АКТУАЛЬНОСТЬ И ПРОБЛЕМАТИКА
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '01 · Актуальность проекта',
      'Проблематика рынка и цель разработки LEYORA',
      'Почему современному туристическому агентству необходима единая цифровая платформа'
    );

    addCard(
      s,
      0.65,
      1.95,
      5.85,
      2.25,
      'Разрозненность сервисов бронирования',
      'Клиенты вынуждены искать авиатуры на одних площадках, железнодорожные билеты — на других, а проживание и визовую информацию — у менеджеров по телефону. Это увеличивает время оформления путёвки и снижает конверсию.',
      { tag: 'ПРОБЛЕМА №1', accent: C.amber }
    );

    addCard(
      s,
      6.83,
      1.95,
      5.85,
      2.25,
      'Отсутствие прозрачности валют и статусов',
      'Путешественники из разных стран не видят итоговую стоимость в своей национальной валюте при оформлении. После оплаты клиент не получает оперативных уведомлений о готовности билетов и ваучеров.',
      { tag: 'ПРОБЛЕМА №2', accent: C.amber }
    );

    addCard(
      s,
      0.65,
      4.45,
      12.03,
      2.25,
      'Цель системы LEYORA — единое окно для туриста и менеджера по продажам',
      'Создать отказоустойчивую веб-систему на стеке React + Node.js + PostgreSQL, объединяющую каталог туров, отелей и поездов, гибкое сравнение классов Эконом и Люкс, автоматический пересчёт цен по стране проживания клиента, защищённую онлайн-оплату, личный кабинет с отзывами, чат поддержки в реальном времени и операционную CRM-панель менеджера.',
      { tag: 'РЕШЕНИЕ LEYORA', accent: C.emerald }
    );

    addSlideFooter(s, 2, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 3: КЛЮЧЕВЫЕ ВОЗМОЖНОСТИ СИСТЕМЫ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '02 · Функциональный охват',
      'Ключевые модули информационной системы',
      'Полный цикл взаимодействия клиента с туристическим агентством'
    );

    const modules = [
      {
        tag: 'МОДУЛЬ 1',
        title: 'Поиск туров и ж/д маршрутов',
        body: 'Фильтрация по 10 странам, городам, вокзалам, отелям, типу транспорта (авиа, поезд, комбинированный) и классу мест.',
      },
      {
        tag: 'МОДУЛЬ 2',
        title: 'Места Эконом и Люкс класса',
        body: 'Параллельное сравнение тарифов, привилегий и остатка свободных мест в реальном времени для каждого тура и поезда.',
      },
      {
        tag: 'МОДУЛЬ 3',
        title: 'Страна и валюта пользователя',
        body: 'При регистрации клиент выбирает страну проживания — цены каталога и оплата пересчитываются в RUB, KZT, EUR, USD, THB и др.',
      },
      {
        tag: 'МОДУЛЬ 4',
        title: 'Онлайн-оплата через шлюз',
        body: 'Защищённый чекаут картой (МИР/Visa/Mastercard с проверкой Луна), по СБП или корпоративному счёту с выдачей чека.',
      },
      {
        tag: 'МОДУЛЬ 5',
        title: 'Push-уведомления и live-чат',
        body: 'WebSocket-канал для мгновенных оповещений о статусе поездки (Notification API) и диалога с менеджером в реальном времени.',
      },
      {
        tag: 'МОДУЛЬ 6',
        title: 'Кабинет клиента и CRM менеджера',
        body: 'История заказов и отзывы для туристов; аналитика выручки, смена статусов, управление каталогом и диалогами для менеджеров.',
      },
    ];

    modules.forEach((m, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      addCard(s, 0.65 + col * 4.1, 1.95 + row * 2.42, 3.83, 2.2, m.title, m.body, {
        tag: m.tag,
        accent: C.sky,
      });
    });

    addSlideFooter(s, 3, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 4: АРХИТЕКТУРА ИНФОРМАЦИОННОЙ СИСТЕМЫ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.navy };
    addSlideHeader(
      s,
      '03 · Системная архитектура',
      'Трёхуровневая клиент-серверная архитектура',
      'Взаимодействие фронтенда, серверного API, WebSocket-брокера и облачной БД PostgreSQL',
      true
    );

    // Tier 1: Frontend
    addCard(
      s,
      0.65,
      2.0,
      3.6,
      4.55,
      'Клиентский слой (Frontend)',
      '• React 19 SPA + TypeScript\n• Tailwind CSS v4 (светлая и тёмная темы)\n• Firebase Client SDK (Google Sign-In)\n• Контекст AuthContext (Bearer JWT в памяти)\n• WebSocket-клиент (/ws) + Browser Notification API\n• Модальные окна бронирования, оплаты и отзывов',
      { tag: 'УРОВЕНЬ ПРЕДСТАВЛЕНИЯ', accent: C.skyBright, dark: true }
    );

    // Arrow 1 -> 2
    s.addText('HTTPS REST API\n+ WSS (/ws)', {
      x: 4.3,
      y: 3.7,
      w: 0.72,
      h: 0.8,
      align: 'center',
      fontFace: FONT_BODY,
      fontSize: 8.5,
      bold: true,
      color: C.skyBright,
    });

    // Tier 2: Backend
    addCard(
      s,
      5.05,
      2.0,
      3.8,
      4.55,
      'Сервер приложений (Node.js)',
      '• Express.js сервер на порту 3000\n• Middleware проверки Firebase ID Token\n• RBAC-контроль прав (client / manager)\n• Транзакционный движок бронирования\n• Эмуляция шлюза оплаты с Luhn-проверкой\n• WebSocket-сервер чата и push-событий',
      { tag: 'БИЗНЕС-ЛОГИКА', accent: C.skyBright, dark: true }
    );

    // Arrow 2 -> 3
    s.addText('Drizzle ORM\npg Pool', {
      x: 8.9,
      y: 3.7,
      w: 0.65,
      h: 0.8,
      align: 'center',
      fontFace: FONT_BODY,
      fontSize: 8.5,
      bold: true,
      color: C.skyBright,
    });

    // Tier 3: Database & Identity
    addCard(
      s,
      9.58,
      2.0,
      3.1,
      4.55,
      'Данные и безопасность',
      '• Cloud SQL PostgreSQL\n• 10 реляционных таблиц с внешними ключами\n• Пул соединений (SQL_HOST, SQL_USER)\n• Автоматический сидинг каталога\n• Firebase Admin SDK для верификации токенов',
      { tag: 'ХРАНЕНИЕ ДАННЫХ', accent: C.skyBright, dark: true }
    );

    addSlideFooter(s, 4, TOTAL_SLIDES, true);
  }

  // =========================================================================
  // SLIDE 5: ТЕХНОЛОГИЧЕСКИЙ СТЕК
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '04 · Стек технологий',
      'Инструменты и библиотеки разработки',
      'Выбор современных и надёжных технологий для веб-приложения и базы данных'
    );

    const rows = toTableRows([
      [
        { text: 'Слой системы', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'Технология / Пакет', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'Назначение в проекте LEYORA', options: { bold: true, fill: { color: C.navy }, color: C.white } },
      ],
      ['Фронтенд UI', 'React 19, TypeScript, Vite 8', 'Компонентный SPA-интерфейс, строгая типизация и быстрая сборка'],
      ['Стилизация и темы', 'Tailwind CSS v4 (@custom-variant dark)', 'Адаптивная сетка, поддержка светлой и тёмной темы интерфейса'],
      ['Бэкенд-сервер', 'Node.js 22, Express 4, TSX', 'REST API каталога, бронирований, оплат, отзывов и панели менеджера'],
      ['База данных и ORM', 'PostgreSQL (Cloud SQL), Drizzle ORM, pg', 'Типобезопасная схема, транзакции списания мест и связи между таблицами'],
      ['Реальное время', 'WebSocket (ws) + Notification API', 'Мгновенный чат с менеджерами, статус присутствия онлайн и push-уведомления'],
      ['Аутентификация', 'Firebase Auth + Firebase Admin SDK', 'Вход через Google OAuth, проверка JWT-токенов на каждом защищённом маршруте'],
      ['Экспорт отчётов', 'PptxGenJS', 'Автоматическая генерация презентации проекта в формате PowerPoint (.pptx)'],
    ]);

    s.addTable(rows, {
      x: 0.65,
      y: 1.95,
      w: 12.03,
      colW: [2.4, 3.6, 6.03],
      rowH: 0.56,
      fontFace: FONT_BODY,
      fontSize: 11.5,
      color: C.textDark,
      border: { pt: 1, color: C.border },
      fill: { color: C.white },
      valign: 'middle',
    });

    addSlideFooter(s, 5, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 6: СХЕМА БАЗЫ ДАННЫХ POSTGRESQL (ER-МОДЕЛЬ)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '05 · База данных PostgreSQL',
      'Реляционная схема данных (10 таблиц)',
      'Нормализованная структура в Drizzle ORM (src/db/schema.ts) с внешними ключами и индексами'
    );

    const tables = [
      { name: 'countries', cols: 'id, code, name, region, currency_code, visa_info, climate' },
      { name: 'hotels', cols: 'id, country_id → countries, name, city, stars, economy/luxury_price_usd' },
      { name: 'tours', cols: 'id, country_id, hotel_id, title, transport_type, economy/luxury_seats, prices' },
      { name: 'trains', cols: 'id, country_id, train_number, stations, departure/arrival_time, seats, prices' },
      { name: 'users', cols: 'id, uid (Firebase), email, full_name, country_code, currency_code, role' },
      { name: 'bookings', cols: 'id, booking_code, user_id, tour_id/train_id, cabin_class, total_local, status' },
      { name: 'payments', cols: 'id, booking_id, gateway_tx_id, method, card_last4, card_brand, status' },
      { name: 'reviews', cols: 'id, user_id, tour_id/train_id, rating (1–5), title, comment, trip_class' },
      { name: 'notifications', cols: 'id, user_id, booking_id, title, message, type, is_read, created_at' },
      { name: 'chat_messages', cols: 'id, client_uid, sender_uid, sender_name, sender_role, body, created_at' },
    ];

    tables.forEach((t, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 0.65 + col * 6.12;
      const y = 1.9 + row * 0.96;

      s.addShape('roundRect', {
        x,
        y,
        w: 5.9,
        h: 0.84,
        rectRadius: 0.06,
        fill: { color: C.white },
        line: { color: C.border, width: 1 },
      });
      s.addShape('rect', {
        x,
        y,
        w: 1.55,
        h: 0.84,
        fill: { color: C.navy },
      });
      s.addText(t.name, {
        x: x + 0.08,
        y,
        w: 1.4,
        h: 0.84,
        align: 'center',
        valign: 'middle',
        fontFace: 'Consolas',
        fontSize: 10.5,
        bold: true,
        color: C.skyBright,
      });
      s.addText(t.cols, {
        x: x + 1.68,
        y: y + 0.08,
        w: 4.1,
        h: 0.68,
        valign: 'middle',
        fontFace: FONT_BODY,
        fontSize: 10.5,
        color: C.textDark,
      });
    });

    addSlideFooter(s, 6, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 7: КАТАЛОГ СТРАН, ОТЕЛЕЙ И ТУРОВ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '06 · Наполненность каталога',
      'Страны, партнёрские отели и 14 авторских туров',
      'Европа, Азия, Кавказ и Ближний Восток с визовой информацией и климатом'
    );

    // 3 showcase image cards
    const showcase = [
      {
        img: 'tour_amalfi_coast_1796037829668.jpg',
        title: 'Италия · Амальфи и Венеция',
        desc: 'Виллы Равелло, палаццо на Гранд-канале и переезды Frecciarossa.',
      },
      {
        img: 'tour_kyoto_japan_1796037829527.jpg',
        title: 'Япония · Киото и Фудзи',
        desc: 'Скоростные экспрессы Синкансэн, традиционные рёканы и озеро Аси.',
      },
      {
        img: 'tour_france_riviera_1796038724690.jpg',
        title: 'Франция · Париж и Ницца',
        desc: 'Экспресс TGV Inoui 300 км/ч и отели Лазурного берега.',
      },
    ];

    showcase.forEach((item, idx) => {
      const cx = 0.65 + idx * 4.1;
      s.addShape('roundRect', {
        x: cx,
        y: 1.92,
        w: 3.83,
        h: 3.55,
        rectRadius: 0.08,
        fill: { color: C.white },
        line: { color: C.border, width: 1 },
      });
      const p = imgPath(item.img);
      if (fs.existsSync(p)) {
        s.addImage({ path: p, x: cx + 0.08, y: 2.0, w: 3.67, h: 2.2, sizing: { type: 'cover', w: 3.67, h: 2.2 } });
      }
      s.addText(item.title, {
        x: cx + 0.18,
        y: 4.3,
        w: 3.47,
        h: 0.34,
        fontFace: FONT_BODY,
        fontSize: 13.5,
        bold: true,
        color: C.textDark,
      });
      s.addText(item.desc, {
        x: cx + 0.18,
        y: 4.66,
        w: 3.47,
        h: 0.68,
        fontFace: FONT_BODY,
        fontSize: 11,
        color: C.textMuted,
      });
    });

    // Summary stats bar
    const stats = [
      { val: '10', lbl: 'стран в справочнике' },
      { val: '14', lbl: 'готовых туристических программ' },
      { val: '11', lbl: 'партнёрских отелей 4★–5★' },
      { val: '8', lbl: 'железнодорожных экспрессов' },
    ];
    stats.forEach((st, idx) => {
      const sx = 0.65 + idx * 3.07;
      s.addShape('roundRect', {
        x: sx,
        y: 5.72,
        w: 2.83,
        h: 1.05,
        rectRadius: 0.08,
        fill: { color: C.navy },
      });
      s.addText(st.val, {
        x: sx + 0.2,
        y: 5.82,
        w: 2.43,
        h: 0.48,
        fontFace: FONT_HEAD,
        fontSize: 24,
        bold: true,
        color: C.skyBright,
      });
      s.addText(st.lbl, {
        x: sx + 0.2,
        y: 6.32,
        w: 2.43,
        h: 0.34,
        fontFace: FONT_BODY,
        fontSize: 10.5,
        color: 'CBD5E1',
      });
    });

    addSlideFooter(s, 7, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 8: ЖЕЛЕЗНОДОРОЖНЫЕ НАПРАВЛЕНИЯ И КЛАССЫ ЭКОНОМ / ЛЮКС
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '07 · Железнодорожные маршруты и тарифы',
      'Поезда в разные направления: Эконом и Люкс',
      'Интегрированное расписание скоростных и панорамных поездов с отдельными квотами мест'
    );

    const trainImg = imgPath('tour_swiss_alps_train_1796037829145.jpg');
    if (fs.existsSync(trainImg)) {
      s.addImage({ path: trainImg, x: 0.65, y: 1.95, w: 4.5, h: 4.75, sizing: { type: 'cover', w: 4.5, h: 4.75 } });
      s.addShape('rect', { x: 0.65, y: 5.6, w: 4.5, h: 1.1, fill: { color: C.navy, transparency: 15 } });
      s.addText('Glacier Express · Швейцария\nСанкт-Мориц → Церматт (7ч 47м)', {
        x: 0.85,
        y: 5.75,
        w: 4.1,
        h: 0.8,
        fontFace: FONT_BODY,
        fontSize: 12,
        bold: true,
        color: C.white,
      });
    }

    addCard(
      s,
      5.4,
      1.95,
      3.5,
      2.3,
      'Вагоны и номера Эконом',
      '• Оптимальная стоимость для семей и самостоятельных поездок\n• 2 класс / Standard / Ordinary Car\n• Базовые трансферы, завтраки и панорамные окна',
      { tag: 'ЭКОНОМ-КЛАСС', accent: C.sky }
    );

    addCard(
      s,
      9.15,
      1.95,
      3.53,
      2.3,
      'Вагоны и сьюты Люкс',
      '• Excellence Class, Executive, Green Car, TGV 1ère Classe\n• Ужин от шеф-повара, бизнес-лаунжи и индивидуальные сьюты 5★\n• Приоритетный багаж и персональный консьерж',
      { tag: 'ЛЮКС-КЛАСС', accent: C.emerald }
    );

    const trainRows = toTableRows([
      [
        { text: 'Рейс', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'Маршрут', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'В пути', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'Эконом / Люкс', options: { bold: true, fill: { color: C.navy }, color: C.white } },
      ],
      ['GEX-902', 'Санкт-Мориц — Церматт', '7ч 47м', '$195 / $540'],
      ['SHK-104', 'Токио — Киото (Shinkansen)', '2ч 15м', '$115 / $265'],
      ['FR-9515', 'Рим — Неаполь (Frecciarossa)', '1ч 12м', '$68 / $185'],
      ['TGV-6175', 'Париж — Ницца (TGV Inoui)', '5ч 42м', '$98 / $255'],
      ['AVE-2104', 'Барселона — Севилья (AVE)', '5ч 32м', '$89 / $225'],
    ]);

    s.addTable(trainRows, {
      x: 5.4,
      y: 4.45,
      w: 7.28,
      colW: [1.15, 3.18, 1.15, 1.8],
      rowH: 0.37,
      fontFace: FONT_BODY,
      fontSize: 10,
      color: C.textDark,
      border: { pt: 1, color: C.border },
      fill: { color: C.white },
      valign: 'middle',
    });

    addSlideFooter(s, 8, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 9: РЕГИСТРАЦИЯ И АВТОМАТИЧЕСКАЯ МУЛЬТИВАЛЮТНОСТЬ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '08 · Локализация и валюты',
      'Определение валюты по стране проживания клиента',
      'Пользователь указывает свою страну при регистрации — вся система автоматически перестраивает цены'
    );

    addCard(
      s,
      0.65,
      1.95,
      5.1,
      4.7,
      'Сценарий регистрации в LEYORA',
      '1. Вход через Google OAuth (Firebase Auth).\n\n2. Открывается обязательная анкета завершения регистрации (RegistrationModal): ФИО, телефон, номер загранпаспорта и выбор страны проживания.\n\n3. Сервер сопоставляет код страны (countryCode) с национальной валютой (currencyCode) и сохраняет профиль в PostgreSQL.\n\n4. Все цены туров, отелей, поездов и сумма чека в платёжном шлюзе фиксируются в выбранной валюте.',
      { tag: 'ПЕРСОНАЛИЗАЦИЯ', accent: C.sky }
    );

    const currRows = toTableRows([
      [
        { text: 'Страна проживания', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'Валюта', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'Символ', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'Пример тура ($1 500)', options: { bold: true, fill: { color: C.navy }, color: C.white } },
      ],
      ['Россия (RU)', 'RUB · Российский рубль', '₽', '144 750 ₽'],
      ['Казахстан (KZ)', 'KZT · Казахстанский тенге', '₸', '742 500 ₸'],
      ['Беларусь (BY)', 'BYN · Белорусский рубль', 'Br', '4 920 Br'],
      ['Узбекистан (UZ)', 'UZS · Узбекский сум', 'сўм', '19 200 000 сўм'],
      ['Европа (FR, IT, ES, DE)', 'EUR · Евро', '€', '1 410 €'],
      ['ОАЭ (AE)', 'AED · Дирхам ОАЭ', 'AED', '5 505 AED'],
      ['Турция (TR)', 'TRY · Турецкая лира', '₺', '51 750 ₺'],
      ['Таиланд (TH)', 'THB · Тайский бат', '฿', '52 200 ฿'],
      ['Швейцария (CH) / США (US)', 'CHF / USD', 'CHF / $', '1 320 CHF / 1 500 $'],
    ]);

    s.addTable(currRows, {
      x: 6.0,
      y: 1.95,
      w: 6.68,
      colW: [2.25, 2.05, 0.85, 1.53],
      rowH: 0.46,
      fontFace: FONT_BODY,
      fontSize: 10,
      color: C.textDark,
      border: { pt: 1, color: C.border },
      fill: { color: C.white },
      valign: 'middle',
    });

    addSlideFooter(s, 9, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 10: ИНТЕРАКТИВНЫЙ ПОИСК И ТЁМНАЯ ТЕМА
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.navy };
    addSlideHeader(
      s,
      '09 · Поиск и интерфейс',
      'Интеллектуальный поиск и поддержка тёмной темы',
      'Мгновенная фильтрация маршрутов и комфортная работа в любое время суток',
      true
    );

    addCard(
      s,
      0.65,
      1.95,
      5.8,
      2.2,
      'Многокритериальный поиск билетов и туров',
      '• Поиск по названию страны, городу, отелю, станции или номеру поезда.\n• Сегментированный переключатель: «Все» / «Туры» / «Поезда».\n• Фильтр уровня комфорта: показать «Эконом и Люкс», «Только Эконом» или «Только Люкс».',
      { tag: 'ПОИСКОВАЯ ПАНЕЛЬ', accent: C.skyBright, dark: true }
    );

    addCard(
      s,
      0.65,
      4.38,
      5.8,
      2.25,
      'Светлая и тёмная тема интерфейса',
      '• Реализована через Tailwind CSS v4 (@custom-variant dark) с сохранением выбора пользователя.\n• Оптическая компенсация контраста текста и мягкие тёмные поверхности (#020617 / #0F172A).\n• Переключатель темы доступен прямо на панели управления каталогом.',
      { tag: 'DARK MODE', accent: C.skyBright, dark: true }
    );

    const cappImg = imgPath('tour_cappadocia_dawn_1796037830035.jpg');
    if (fs.existsSync(cappImg)) {
      s.addImage({ path: cappImg, x: 6.75, y: 1.95, w: 5.93, h: 4.68, sizing: { type: 'cover', w: 5.93, h: 4.68 } });
      s.addShape('rect', { x: 6.75, y: 5.75, w: 5.93, h: 0.88, fill: { color: C.navy, transparency: 15 } });
      s.addText('Каппадокия и ночной экспресс · Турция\nВыбор класса и отеля прямо из результатов поиска', {
        x: 6.95,
        y: 5.86,
        w: 5.5,
        h: 0.65,
        fontFace: FONT_BODY,
        fontSize: 12,
        bold: true,
        color: C.white,
      });
    }

    addSlideFooter(s, 10, TOTAL_SLIDES, true);
  }

  // =========================================================================
  // SLIDE 11: ОФОРМЛЕНИЕ ПУТЁВКИ И ТРАНЗАКЦИОННОЕ БРОНИРОВАНИЕ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '10 · Онлайн-бронирование',
      'Пошаговый процесс оформления путёвки',
      'Атомарная транзакция в PostgreSQL исключает двойное бронирование (overbooking)'
    );

    const steps = [
      {
        num: '01',
        title: 'Выбор класса и отеля',
        desc: 'Клиент выбирает тур или поезд, класс (Эконом/Люкс), дату отправления и отель размещения.',
      },
      {
        num: '02',
        title: 'Данные пассажиров',
        desc: 'Указывается количество путешественников (1–10), ФИО по паспорту и пожелания к поездке.',
      },
      {
        num: '03',
        title: 'Транзакция в БД',
        desc: 'Сервер проверяет остаток мест, атомарно списывает квоту и генерирует уникальный код MRD-2026-XXXX.',
      },
      {
        num: '04',
        title: 'Пересчёт и Push',
        desc: 'Сумма фиксируется в локальной валюте клиента, создаётся запись в истории заказов и Push-уведомление.',
      },
    ];

    steps.forEach((st, idx) => {
      const x = 0.65 + idx * 3.07;
      s.addShape('roundRect', {
        x,
        y: 2.0,
        w: 2.83,
        h: 4.5,
        rectRadius: 0.08,
        fill: { color: C.white },
        line: { color: C.border, width: 1 },
      });
      s.addShape('roundRect', {
        x: x + 0.22,
        y: 2.25,
        w: 0.68,
        h: 0.48,
        rectRadius: 0.06,
        fill: { color: C.sky },
      });
      s.addText(st.num, {
        x: x + 0.22,
        y: 2.25,
        w: 0.68,
        h: 0.48,
        align: 'center',
        valign: 'middle',
        fontFace: 'Consolas',
        fontSize: 15,
        bold: true,
        color: C.white,
      });
      s.addText(st.title, {
        x: x + 0.22,
        y: 2.95,
        w: 2.39,
        h: 0.6,
        fontFace: FONT_BODY,
        fontSize: 15,
        bold: true,
        color: C.textDark,
      });
      s.addText(st.desc, {
        x: x + 0.22,
        y: 3.65,
        w: 2.39,
        h: 2.5,
        fontFace: FONT_BODY,
        fontSize: 12,
        color: C.textMuted,
      });
    });

    addSlideFooter(s, 11, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 12: БЕЗОПАСНЫЙ ПЛАТЁЖНЫЙ ШЛЮЗ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '11 · Платежи и эквайринг',
      'Интеграция безопасного платёжного шлюза',
      'Поддержка банковских карт, СБП и корпоративной оплаты с проверкой данных на сервере'
    );

    addCard(
      s,
      0.65,
      1.95,
      3.83,
      2.65,
      'Банковские карты (МИР / Visa / MC)',
      '• Автоопределение платёжной системы по BIN\n• Серверная проверка номера карты по алгоритму Луна (Luhn)\n• Валидация срока ММ/ГГ и кода CVC/CVV\n• В БД сохраняются только card_last4 и ID транзакции',
      { tag: 'МЕТОД 1', accent: C.sky }
    );

    addCard(
      s,
      4.75,
      1.95,
      3.83,
      2.65,
      'Система Быстрых Платежей (СБП)',
      '• Мгновенный безналичный перевод по QR-коду без комиссии\n• Подтверждение статуса заказа в одной транзакции с записью платежа\n• Удобно для мобильных устройств',
      { tag: 'МЕТОД 2', accent: C.emerald }
    );

    addCard(
      s,
      8.85,
      1.95,
      3.83,
      2.65,
      'Корпоративный счёт (ЮЛ)',
      '• Оформление деловых поездок и командировок по корпоративному депозиту\n• Формирование транзакции GW-XXXXXXXXXXXX\n• Автоматическая смена статуса заказа на «Подтверждена»',
      { tag: 'МЕТОД 3', accent: C.amber }
    );

    addCard(
      s,
      0.65,
      4.85,
      12.03,
      1.8,
      'Пост-платёжный контур безопасности и уведомлений',
      'После успешного вызова POST /api/payments/checkout сервер внутри ACID-транзакции создаёт запись в таблице payments, переводит booking.paymentStatus в «paid» и booking.status в «confirmed», отправляет WebSocket-событие booking:updated менеджеру и мгновенное Push-уведомление клиенту.',
      { tag: 'АРХИТЕКТУРА ОПЛАТЫ', accent: C.navy }
    );

    addSlideFooter(s, 12, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 13: ЛИЧНЫЙ КАБИНЕТ ПОЛЬЗОВАТЕЛЯ И ИСТОРИЯ ЗАКАЗОВ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '12 · Клиентский сервис',
      'Личный кабинет путешественника и история заказов',
      'Три функциональные вкладки для полного контроля над поездками, уведомлениями и профилем'
    );

    addCard(
      s,
      0.65,
      1.95,
      3.83,
      4.65,
      '1. История заказов',
      '• Полный список оформленных туров и ж/д билетов с кодами MRD-...\n• Отображение отеля, класса (Эконом/Люкс), имён пассажиров и чека оплаты\n• Кнопка «Оплатить онлайн» для неоплаченных броней\n• Прямой переход к публикации отзыва о поездке',
      { tag: 'ВКЛАДКА 1', accent: C.sky }
    );

    addCard(
      s,
      4.75,
      1.95,
      3.83,
      4.65,
      '2. Журнал уведомлений',
      '• Хронологическая лента событий по каждой путёвке\n• Статус подключения браузерных Push-уведомлений\n• Счётчик непрочитанных сообщений в панели навигации\n• Кнопка «Отметить все прочитанными»',
      { tag: 'ВКЛАДКА 2', accent: C.emerald }
    );

    addCard(
      s,
      8.85,
      1.95,
      3.83,
      4.65,
      '3. Профиль и смена валюты',
      '• Редактирование ФИО, телефона и номера загранпаспорта\n• Смена страны проживания в любой момент — система мгновенно переключит валюту расчётов для будущих бронирований',
      { tag: 'ВКЛАДКА 3', accent: C.amber }
    );

    addSlideFooter(s, 13, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 14: PUSH-УВЕДОМЛЕНИЯ И ЧАТ В РЕАЛЬНОМ ВРЕМЕНИ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.navy };
    addSlideHeader(
      s,
      '13 · Коммуникации Real-Time',
      'Push-уведомления и чат с менеджером по WebSocket',
      'Двусторонний постоянный канал связи (/ws) без задержек и имитаций',
      true
    );

    addCard(
      s,
      0.65,
      1.95,
      5.85,
      4.65,
      'Push-уведомления о статусе поездки',
      'Жизненный цикл статуса заказа:\nОжидает подтверждения → Подтверждена → Билеты и ваучер готовы → В пути → Завершена.\n\n• Как только менеджер меняет статус в CRM, сервер сохраняет уведомление в PostgreSQL и отправляет событие push:notification по WebSocket.\n• Клиент видит всплывающий toast-баннер в приложении и системное браузерное Push-уведомление (Notification API).',
      { tag: 'LIVE PUSH ENGINE', accent: C.skyBright, dark: true }
    );

    addCard(
      s,
      6.83,
      1.95,
      5.85,
      4.65,
      'Чат поддержки с менеджерами',
      '• Виджет «Чат с менеджером» доступен с любой страницы сайта.\n• При открытии клиент видит реальное количество менеджеров в сети (presence:update).\n• Все сообщения сохраняются в таблице chat_messages и привязаны к client_uid.\n• Ответ менеджера из его панели мгновенно доставляется клиенту и дублируется в уведомления.',
      { tag: 'WEBSOCKET CHAT', accent: C.skyBright, dark: true }
    );

    addSlideFooter(s, 14, TOTAL_SLIDES, true);
  }

  // =========================================================================
  // SLIDE 15: ПАНЕЛЬ УПРАВЛЕНИЯ МЕНЕДЖЕРА ПО ПРОДАЖАМ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '14 · Панель администратора / CRM',
      'Рабочее место менеджера по продажам',
      'Доступ защищён ролевой моделью RBAC (role === "manager") на сервере и в интерфейсе'
    );

    const kpis = [
      { title: 'Аналитика продаж', desc: 'Выручка в USD-эквиваленте, число оплаченных заказов, соотношение Люкс / Эконом и база клиентов.' },
      { title: 'Управление заказами', desc: 'Сводная таблица броней, проверка оплаты и смена статуса поездки с авто-отправкой Push клиенту.' },
      { title: 'Консоль чатов', desc: 'Список обращений клиентов с индикатором «в сети / офлайн» и моментальные ответы в реальном времени.' },
      { title: 'Конструктор каталога', desc: 'Добавление новых туров и ж/д маршрутов в PostgreSQL без перезапуска сервера.' },
      { title: 'Клиенты и роли', desc: 'Просмотр зарегистрированных путешественников, их стран/валют и назначение новых менеджеров.' },
    ];

    kpis.forEach((k, idx) => {
      const y = 1.92 + idx * 0.96;
      s.addShape('roundRect', {
        x: 0.65,
        y,
        w: 12.03,
        h: 0.82,
        rectRadius: 0.06,
        fill: { color: C.white },
        line: { color: C.border, width: 1 },
      });
      s.addText(`0${idx + 1}. ${k.title}`, {
        x: 0.9,
        y,
        w: 3.5,
        h: 0.82,
        valign: 'middle',
        fontFace: FONT_BODY,
        fontSize: 13,
        bold: true,
        color: C.sky,
      });
      s.addText(k.desc, {
        x: 4.5,
        y,
        w: 7.9,
        h: 0.82,
        valign: 'middle',
        fontFace: FONT_BODY,
        fontSize: 11.5,
        color: C.textDark,
      });
    });

    addSlideFooter(s, 15, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 16: СИСТЕМА ОТЗЫВОВ И БЕЗОПАСНОСТЬ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addSlideHeader(
      s,
      '15 · Доверие и защита данных',
      'Система отзывов и архитектура безопасности',
      'Проверенная обратная связь путешественников и защита персональных и платёжных данных'
    );

    addCard(
      s,
      0.65,
      1.95,
      5.85,
      4.65,
      'Система отзывов путешественников',
      '• Авторизованные пользователи могут оставить отзыв о конкретном туре или ж/д маршруте.\n• Рейтинг от 1 до 5 звёзд, заголовок, развёрнутый комментарий и указание класса поездки (Эконом / Люкс).\n• Отзывы автоматически связываются с именем и страной автора и выводятся в публичном каталоге.\n• Помогает новым клиентам оценить реальный уровень сервиса.',
      { tag: 'ОТЗЫВЫ КЛИЕНТОВ', accent: C.amber }
    );

    addCard(
      s,
      6.83,
      1.95,
      5.85,
      4.65,
      'Реализованные меры безопасности',
      '• Аутентификация: проверка Firebase ID Token на каждом приватном API и при подключении к WebSocket.\n• Авторизация: изоляция заказов пользователя по userId и проверка роли менеджера (requireManager).\n• Защита БД: параметризованные запросы Drizzle ORM исключают SQL-инъекции.\n• Токены хранятся только в оперативной памяти клиента (не в localStorage).\n• Секреты БД и ключи находятся исключительно на стороне сервера.',
      { tag: 'БЕЗОПАСНОСТЬ', accent: C.emerald }
    );

    addSlideFooter(s, 16, TOTAL_SLIDES);
  }

  // =========================================================================
  // SLIDE 17: ИТОГИ И ПЕРСПЕКТИВЫ РАЗВИТИЯ
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.navy };
    addSlideHeader(
      s,
      '16 · Заключение',
      'Итоги разработки и перспективы развития LEYORA',
      'Информационная система полностью готова к эксплуатации и масштабированию',
      true
    );

    const endImg = imgPath('tour_norway_fjords_1796037830276.jpg');
    if (fs.existsSync(endImg)) {
      s.addImage({ path: endImg, x: 0.65, y: 1.95, w: 5.1, h: 4.65, sizing: { type: 'cover', w: 5.1, h: 4.65 } });
      s.addShape('rect', { x: 0.65, y: 5.75, w: 5.1, h: 0.85, fill: { color: C.navy, transparency: 15 } });
      s.addText('LEYORA · Путешествия без границ', {
        x: 0.85,
        y: 5.95,
        w: 4.7,
        h: 0.45,
        fontFace: FONT_HEAD,
        fontSize: 16,
        bold: true,
        color: C.white,
      });
    }

    addCard(
      s,
      6.05,
      1.95,
      6.63,
      2.2,
      'Достигнутые результаты',
      '• Разработано полноценное Full-Stack приложение (React + Node.js + PostgreSQL).\n• Внедрены 14 туров, 8 ж/д экспрессов, 11 отелей, 10 стран и 13 валют.\n• Реализованы Эконом/Люкс классы, шлюз оплаты, Push-уведомления, live-чат, отзывы, тёмная тема и панель менеджера.',
      { tag: 'ВЫПОЛНЕНО', accent: C.skyBright, dark: true }
    );

    addCard(
      s,
      6.05,
      4.4,
      6.63,
      2.2,
      'Дальнейшее развитие проекта',
      '• Интеграция с внешними GDS-системами (Amadeus / Sabre) и API РЖД для живых тарифов.\n• Генерация PDF-маршрут-квитанций и посадочных талонов.\n• Интеллектуальный подбор маршрута по бюджету и сезону.',
      { tag: 'ROADMAP', accent: C.skyBright, dark: true }
    );

    addSlideFooter(s, 17, TOTAL_SLIDES, true);
  }

  await pptx.writeFile({ fileName: OUTPUT_PATH });
  return OUTPUT_PATH;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  generatePresentation()
    .then((file) => {
      console.log(`Presentation successfully generated at: ${file}`);
    })
    .catch((err) => {
      console.error('Failed to generate presentation:', err);
      process.exit(1);
    });
}
