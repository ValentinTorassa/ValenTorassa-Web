/**
 * Talks, classes and paper presentations: the single source for /eventos and
 * for the home page's speaking panel.
 *
 * To add or edit a talk, change this array only. Order does not matter: pages
 * sort by date, and a talk moves to "past" by itself once its last day is
 * before today in Argentina (America/Argentina/Buenos_Aires).
 *
 * Dates and times are Argentina time (UTC-3). Keep copy factual and use plain
 * hyphens, not em dashes.
 */

export type Localized = { es: string; en: string };

export type TalkMode = 'presencial' | 'virtual';

/**
 * confirmed: date and slot confirmed.
 * tentative: slot offered but not confirmed yet.
 * tbd: confirmed participation, day or time still to be announced.
 * closed: invitation-only audience, not open to the public.
 */
export type TalkStatus = 'confirmed' | 'tentative' | 'tbd' | 'closed';

export type Talk = {
  /** Stable slug, unique in the list. Also used as the anchor on /eventos (#id). */
  id: string;
  /** ISO `YYYY-MM-DD`. For a multi-day slot without a fixed day yet, the first day. */
  date: string;
  /** ISO `YYYY-MM-DD`, last day of a multi-day slot. */
  endDate?: string;
  /**
   * Only for past talks whose exact day is not on record: `date` then holds
   * the first day of that month or year.
   */
  datePrecision?: 'month' | 'year';
  /** Start time `HH:MM`, Argentina time. */
  time?: string;
  /** End time `HH:MM`, Argentina time. */
  endTime?: string;
  /** Event name, e.g. "Ekoparty 2026". Consecutive talks at the same event are grouped. */
  event: string;
  /** Village, track or workshop inside the event. */
  track?: string;
  title: Localized;
  /** Venue or room. Never a street address. */
  place?: Localized;
  city?: string;
  mode?: TalkMode;
  status: TalkStatus;
  /** Official event or talk page. */
  url?: string;
  /**
   * Sign-up page while places are open, e.g. Luma. The links page sends
   * visitors straight there ("Pedí tu lugar") instead of to the talk's page.
   * Remove it when registration closes.
   */
  registrationUrl?: string;
  /** Public recording (a YouTube video or live), when there is one. */
  recordingUrl?: string;
  /** Public PDF, when available. Hosted decks are configured in talkMedia. */
  slidesUrl?: string;
  /** First day the site's slide links appear, in Argentina time. Defaults to the talk day. */
  slidesReleaseDate?: string;
  note?: Localized;
  /** Award or distinction received for the talk. */
  recognition?: Localized;
  /** Keep it in the home page's "previous talks" list once it is past. */
  highlight?: boolean;
};

const ekoparty = 'Ekoparty 2026';
const cec = 'CEC Buenos Aires';

export const talks: Talk[] = [
  {
    id: 'uai-defensa-trabajo-final-2026',
    date: '2026-12-15',
    time: '19:00',
    event: 'UAI',
    title: {
      es: 'Defensa del Trabajo Final: blackice',
      en: 'Final project defense: blackice',
    },
    place: { es: 'UAI Rosario', en: 'UAI Rosario' },
    city: 'Rosario',
    mode: 'presencial',
    status: 'closed',
    note: {
      es: 'Defensa del Trabajo Final de Ingeniería en Sistemas Informáticos. El trabajo es blackice, un firewall de aplicaciones para macOS que se maneja desde la terminal.',
      en: 'Defense of the final project of the Information Systems Engineering degree. The project is blackice, an application firewall for macOS driven from the terminal.',
    },
  },
  {
    id: 'libro-tecnoteca-2026',
    date: '2026-12-16',
    time: '16:00',
    endTime: '17:30',
    event: 'Tecnoteca Rosario',
    title: {
      es: 'Presentación del libro «No podés defender lo que no entendés»',
      en: 'Book presentation: «No podés defender lo que no entendés»',
    },
    place: { es: 'LAB 2', en: 'LAB 2' },
    city: 'Rosario',
    mode: 'presencial',
    status: 'confirmed',
    slidesReleaseDate: '2026-12-12',
    url: 'https://luma.com/qvbvetbz',
    registrationUrl: 'https://luma.com/qvbvetbz',
    note: {
      es: 'Cómo una charla en la conferencia de Debian terminó en un libro, con un ejemplo técnico explicado para cualquiera y preguntas al final. Entrada gratuita, 60 lugares con inscripción.',
      en: 'How a talk at the Debian conference became a book, with one technical example explained for anyone and questions at the end. Free entry, 60 places, registration required.',
    },
  },
  {
    id: 'uai-seguridad-final-2026',
    date: '2026-12-18',
    event: 'UAI',
    title: { es: 'Partida guardada', en: 'Saved game' },
    place: { es: 'UAI Rosario', en: 'UAI Rosario' },
    city: 'Rosario',
    mode: 'presencial',
    status: 'closed',
    note: {
      es: 'Charla para el final de Seguridad Informática, en la cursada de Santiago Roatta. Cuenta la carrera como una partida de seis mundos y, en el camino, explica las cuatro propiedades de la información: íntegra, auténtica, disponible y confidencial.',
      en: "Talk for the Information Security final exam, in Santiago Roatta's course. It tells the degree as a game of six worlds and, along the way, explains the four properties of information: integrity, authenticity, availability and confidentiality.",
    },
  },
  {
    id: 'rossec-2026',
    date: '2026-11-06',
    time: '14:50',
    endTime: '15:15',
    event: 'ROS:SEC 2026',
    track: 'OWASP Rosario',
    title: {
      es: 'Dónde se rompe OAuth cuando llama un agente',
      en: 'Where OAuth breaks when an agent calls',
    },
    place: { es: 'Sede de Gobierno de Santa Fe', en: 'Santa Fe Government Headquarters' },
    city: 'Rosario',
    mode: 'presencial',
    status: 'confirmed',
    url: 'https://rosariosecurity.com/',
    note: {
      es: 'Charla de 25 minutos sobre OAuth, MCP y permisos cuando el cliente es un agente de IA.',
      en: 'A 25-minute talk on OAuth, MCP, and permissions when the client is an AI agent.',
    },
    highlight: true,
  },
  {
    id: 'instituto-san-pablo-2026',
    date: '2026-11-04',
    time: '19:00',
    endTime: '20:00',
    event: 'Instituto Superior San Pablo',
    track: 'Analista Funcional',
    title: {
      es: 'Funciona, pero ¿es seguro?',
      en: 'It works, but is it secure?',
    },
    place: { es: 'Instituto Superior San Pablo', en: 'Instituto Superior San Pablo' },
    city: 'Villa Constitución',
    mode: 'presencial',
    status: 'closed',
    slidesReleaseDate: '2026-10-28',
    note: {
      es: 'Programar con IA entendiendo el contexto: lo que el pedido no dice, cómo se revisa antes de producción y por qué la seguridad empieza en el relevamiento. Para alumnos y ex alumnos de Analista Funcional.',
      en: 'Coding with AI while understanding the context: what the request does not say, how to review before production, and why security starts at requirements gathering. For students and alumni of the Functional Analyst program.',
    },
  },
  {
    id: 'uai-auditoria-controles-2026',
    date: '2026-10-28',
    time: '08:30',
    endTime: '09:30',
    event: 'UAI',
    track: 'Auditoría y Seguridad',
    title: {
      es: 'Cómo comprobar que los controles funcionan',
      en: 'How to check that controls actually work',
    },
    place: { es: 'Charla invitada en la UAI', en: 'Guest talk at UAI' },
    mode: 'virtual',
    status: 'closed',
    note: {
      es: 'Los casos de Airbus A320 y Boeing 737 MAX, y cinco controles de un caso académico de semáforos inteligentes, cada uno con su prueba y su evidencia.',
      en: 'The Airbus A320 and Boeing 737 MAX cases, and five controls from an academic smart traffic light case, each with its test and its evidence.',
    },
  },
  {
    id: 'cacic-2026-podman',
    date: '2026-10-06',
    event: 'CACIC 2026',
    track: 'Workshop de Ingeniería de Software',
    title: {
      es: 'Contribuciones a Proyectos de Software Libre como Estrategia de Formación en Ingeniería de Software: un Marco Metodológico Aplicado al Ecosistema Podman',
      en: 'Contribuciones a Proyectos de Software Libre como Estrategia de Formación en Ingeniería de Software: un Marco Metodológico Aplicado al Ecosistema Podman',
    },
    mode: 'virtual',
    status: 'confirmed',
    url: 'https://www.frcu.utn.edu.ar/cacic-2026',
    slidesUrl: 'https://drive.google.com/file/d/1mPDE4FnB6czxPlq86ihIzeVnuskxvRTZ/view',
    note: {
      es: 'Paper presentado en modalidad virtual.',
      en: 'Paper presented virtually.',
    },
  },
  {
    id: 'cacic-2026-ubuntu',
    date: '2026-10-06',
    event: 'CACIC 2026',
    track: 'Workshop de Seguridad Informática',
    title: {
      es: 'Marco Metodológico para Parches de Seguridad Comunitarios en Ubuntu Universe: Trazabilidad de CVEs, Backports y Aportes SRU',
      en: 'Marco Metodológico para Parches de Seguridad Comunitarios en Ubuntu Universe: Trazabilidad de CVEs, Backports y Aportes SRU',
    },
    mode: 'virtual',
    status: 'confirmed',
    url: 'https://www.frcu.utn.edu.ar/cacic-2026',
    slidesUrl: 'https://drive.google.com/file/d/1gLp4l69ylvFnNOVsMU_btKjvUgpi0Qpf/view',
    note: {
      es: 'Paper presentado en modalidad virtual.',
      en: 'Paper presented virtually.',
    },
    highlight: true,
  },
  {
    id: 'ekoparty-2026-owasp-village',
    date: '2026-10-07',
    time: '15:30',
    endTime: '16:15',
    event: ekoparty,
    track: 'OWASP Village',
    title: {
      es: 'Dónde se rompe OAuth cuando el que llama es un agente',
      en: 'Where OAuth breaks when the caller is an agent',
    },
    place: { es: cec, en: cec },
    city: 'Buenos Aires',
    mode: 'presencial',
    status: 'confirmed',

    slidesUrl: 'https://drive.google.com/file/d/11qHadCzOQ-Lr7NtYDCUxBMLvR3JhglAs/view',
  },
  {
    id: 'ekoparty-2026-cyberfinance',
    date: '2026-10-08',
    time: '11:15',
    endTime: '12:00',
    event: ekoparty,
    track: 'CyberFinance',
    title: {
      es: 'Cuando el webhook llega dos veces: estados imposibles en flujos de pago',
      en: 'When the webhook arrives twice: impossible states in payment flows',
    },
    place: { es: `${cec}, Sala E`, en: `${cec}, Room E` },
    city: 'Buenos Aires',
    mode: 'presencial',
    status: 'confirmed',

    slidesUrl: 'https://drive.google.com/file/d/1FJstqPbD8Af0KCtKqlGQD65ko8MVYv0e/view',
    highlight: true,
  },
  {
    id: 'ekoparty-2026-bluespace',
    date: '2026-10-09',
    time: '09:00',
    endTime: '09:45',
    event: ekoparty,
    track: 'BlueSpace (Purple Arena)',
    title: {
      es: 'Logs bajo fuego: leer el rastro de un ataque que está pasando al lado',
      en: 'Logs under fire: reading the trail of an attack happening next door',
    },
    place: { es: `${cec}, Sala D`, en: `${cec}, Room D` },
    city: 'Buenos Aires',
    mode: 'presencial',
    status: 'confirmed',

    slidesUrl: 'https://drive.google.com/file/d/16Bf12aZ-_Yt0zhHgGhPFsEsE5kvaxQI1/view',
  },
  {
    id: 'ekoparty-2026-ai-resilience-hub',
    date: '2026-10-07',
    time: '12:00',
    endTime: '13:00',
    event: ekoparty,
    track: 'AI Resilience Hub',
    title: {
      es: 'Prompt injection en agentes con tools: permisos, aislamiento y auditoría',
      en: 'Prompt injection in tool-using agents: permissions, isolation, and auditing',
    },
    place: { es: `${cec}, Sala C2`, en: `${cec}, Room C2` },
    city: 'Buenos Aires',
    mode: 'presencial',
    status: 'confirmed',

    slidesUrl: 'https://drive.google.com/file/d/1jZFSgB1WZZr4TdQ0YitQpLKp00Q4Q_XA/view',
  },
  {
    id: 'ekoparty-2026-devsecops-space',
    date: '2026-10-09',
    time: '10:30',
    event: ekoparty,
    track: 'DevSecOps Space',
    title: {
      es: 'GitOps: cuando la fuente de verdad también es el riesgo',
      en: 'GitOps: when the source of truth is also the risk',
    },
    place: { es: `${cec}, Sala A3`, en: `${cec}, Room A3` },
    city: 'Buenos Aires',
    mode: 'presencial',
    status: 'confirmed',
    url: 'https://ekodevsecops.space/',
    slidesUrl: 'https://drive.google.com/file/d/1blK_CCeJVIuVX4OOj5JArldnGEgwETz4/view',
  },
  {
    id: 'jcc-2026',
    date: '2026-10-21',
    time: '18:00',
    event: 'JCC 2026',
    title: {
      es: 'El problema no es el prompt: seguridad real en aplicaciones con IA',
      en: 'The problem is not the prompt: real security in AI applications',
    },
    place: { es: 'FCEIA, UNR', en: 'FCEIA, UNR' },
    city: 'Rosario',
    mode: 'presencial',
    status: 'confirmed',
    slidesReleaseDate: '2026-10-14',
    url: 'https://jcc.dcc.fceia.unr.edu.ar/2026/',
    slidesUrl: 'https://drive.google.com/file/d/1LyPKFPVF150lI5hS65ALVes8JyJBwWyf/view',
    note: {
      es: 'Charla invitada en las Jornadas de Ciencias de la Computación: 45 minutos más preguntas.',
      en: 'Invited talk at the Jornadas de Ciencias de la Computación: 45 minutes plus Q&A.',
    },
    highlight: true,
  },

  {
    id: 'hacking-day-2026',
    date: '2026-10-02',
    time: '11:15',
    endTime: '12:00',
    event: 'Hacking Day 2026',
    title: {
      es: 'Firewall para agentes de IA: prompt injection en vivo',
      en: 'Firewall for AI agents: live prompt injection',
    },
    place: { es: 'Auditorio Principal', en: 'Main Auditorium' },
    city: 'Paraná, Entre Ríos',
    mode: 'presencial',
    status: 'confirmed',
    slidesReleaseDate: '2026-09-28',
    url: 'https://www.hackingday.com.ar/',
    slidesUrl: 'https://drive.google.com/file/d/1ELc0PAu_XoN2Z0rSs594N_mPxt2WtPee/view',
    note: {
      es: 'Charla de 45 minutos sobre permisos, policy enforcement y controles fuera del modelo.',
      en: 'A 45-minute talk on permissions, policy enforcement, and controls outside the model.',
    },
    highlight: true,
  },
  {
    id: 'joven-argentina-fnga-2026',
    date: '2026-09-28',
    time: '20:30',
    event: 'Joven Argentina (FNGA)',
    title: {
      es: 'Ciberseguridad desde la ingeniería',
      en: 'Cybersecurity from an engineering perspective',
    },
    city: 'Rosario',
    mode: 'presencial',
    status: 'closed',
    slidesReleaseDate: '2026-09-27',
    note: {
      es: 'Sesión compartida con Matías Ocariz, fiscal especializado en cibercrimen.',
      en: 'Joint session with Matías Ocariz, a prosecutor specialized in cybercrime.',
    },
  },
  {
    id: 'uai-redes-vlans-2026',
    date: '2026-10-15',
    time: '18:00',
    event: 'UAI',
    track: 'Redes y Teleprocesamiento',
    title: { es: 'Un muelle, cinco cargas: VLANs en una red hogareña', en: 'One dock, five cargoes: VLANs in a home network' },
    place: { es: 'UAI Rosario', en: 'UAI Rosario' },
    city: 'Rosario',
    mode: 'presencial',
    status: 'closed',
    note: {
      es: 'Clase de la cursada, con Martín Luraschi y Manuel Regiardo: la teoría de VLANs sobre una red hogareña y después la práctica con un MikroTik.',
      en: 'A class in the course, with Martín Luraschi and Manuel Regiardo: VLAN theory on a home network, then hands-on configuration on a MikroTik.',
    },
  },
  {
    id: 'uai-clase-invitada-2026-09',
    date: '2026-09-25',
    time: '18:30',
    event: 'UAI',
    title: { es: 'Sistemas operativos Linux', en: 'Linux operating systems' },
    place: { es: 'UAI Rosario', en: 'UAI Rosario' },
    city: 'Rosario',
    mode: 'presencial',
    status: 'closed',
    recordingUrl: 'https://www.youtube.com/watch?v=-8NueWzHkh0',
    slidesUrl: 'https://drive.google.com/file/d/1WDZIur1X77AJtnx35nQ93twQf8FNBnwA/view',
    note: {
      es: 'Clase invitada en la cursada de Santiago Roatta.',
      en: "Guest lecture in Santiago Roatta's course.",
    },
  },
  {
    id: 'uai-webinar-2026-08',
    date: '2026-08-19',
    event: 'Webinar UAI',
    track: 'Tecnología Informática',
    title: {
      es: 'Orquestación, workers y arquitectura moderna: cómo diseñar sistemas que escalan',
      en: 'Orchestration, workers, and modern architecture: designing systems that scale',
    },
    mode: 'virtual',
    status: 'confirmed',
    note: {
      es: 'Webinar técnico sobre sistemas distribuidos, workers y decisiones de arquitectura.',
      en: 'Technical webinar on distributed systems, workers, and architectural decisions.',
    },
  },
  {
    id: 'debconf26',
    date: '2026-07-24',
    event: 'DebConf26',
    title: {
      es: 'Abstraction Leaks: Why Understanding Linux Internals Still Matters',
      en: 'Abstraction Leaks: Why Understanding Linux Internals Still Matters',
    },
    city: 'Santa Fe',
    mode: 'presencial',
    status: 'confirmed',
    url: 'https://debconf26.debconf.org/talks/75-abstraction-leaks-why-understanding-linux-internals-still-matters/',
    note: {
      es: 'Por qué comprender kernel, procesos, memoria y redes sigue siendo esencial detrás de las abstracciones modernas.',
      en: 'Why understanding kernels, processes, memory, and networking still matters behind modern abstractions.',
    },
    highlight: true,
  },
  {
    id: 'vincular-inteligente-2026',
    date: '2026-05-22',
    event: 'Vincular Inteligente 2026',
    title: {
      es: 'Seguridad con IA: monitoreo inteligente y respuesta temprana',
      en: 'Security with AI: intelligent monitoring and early response',
    },
    status: 'confirmed',
    url: 'https://vincular-inteligente-2026.vercel.app/',
    note: {
      es: 'Monitoreo inteligente, respuesta temprana y automatización aplicada a defensa.',
      en: 'Intelligent monitoring, early response, and automation applied to defensive security.',
    },
  },
  {
    id: 'cybersectuc-meetup-3',
    date: '2026-05-01',
    datePrecision: 'month',
    event: 'CyberSecTuc Meetup #3',
    title: {
      es: 'La realidad de un Ingeniero en Ciberseguridad',
      en: 'The reality of working as a Cybersecurity Engineer',
    },
    status: 'confirmed',
    note: {
      es: 'Charla sobre carrera, criterio técnico y trabajo práctico en seguridad.',
      en: 'A practical talk about career development, technical judgment, and security work.',
    },
  },
  {
    id: 'cacic-2024',
    date: '2024-10-01',
    datePrecision: 'month',
    event: 'CACIC 2024',
    title: {
      es: 'Análisis y Desarrollo de Herramientas de Reverse Shell para Pruebas de Penetración',
      en: 'Análisis y Desarrollo de Herramientas de Reverse Shell para Pruebas de Penetración',
    },
    status: 'confirmed',
    note: {
      es: 'Reverse shells aplicadas a pruebas de penetración y análisis ofensivo.',
      en: 'Reverse shells applied to penetration testing and offensive analysis.',
    },
    recognition: {
      es: 'Expositor Distinguido en Seguridad Informática',
      en: 'Distinguished Speaker in Information Security',
    },
    highlight: true,
  },
  {
    id: 'sacs-jaiio-2024',
    // SACS ran inside the 53 JAIIO, Bahía Blanca, 12-16 Aug 2024.
    date: '2024-08-01',
    datePrecision: 'month',
    event: 'SACS / 53 JAIIO 2024',
    title: {
      es: 'Botnets: estado del arte y taxonomía de una amenaza sigilosa',
      en: 'Botnets: estado del arte y taxonomía de una amenaza sigilosa',
    },
    status: 'confirmed',
    note: {
      es: 'Investigación sobre botnets, comportamiento distribuido y taxonomía de amenazas.',
      en: 'Research on botnets, distributed behavior, and threat taxonomy.',
    },
    recognition: { es: 'Mejor Exposición', en: 'Best Presentation' },
    highlight: true,
  },
];
