import type { IconType } from 'react-icons';
import { FaAws } from 'react-icons/fa6';
import {
  SiAstro,
  SiComptia,
  SiDocker,
  SiGo,
  SiHuawei,
  SiJsonwebtokens,
  SiLinux,
  SiLinuxfoundation,
  SiMikrotik,
  SiNatsdotio,
  SiOpenapiinitiative,
  SiOpenid,
  SiPostgresql,
  SiRedis,
  SiSwift,
  SiTerraform,
  SiWireguard,
} from 'react-icons/si';
import consultingItLogo from './assets/companies/consulting-it.png';
import teramotLogo from './assets/companies/teramot.png';
import uaiLogo from './assets/companies/uai.png';
import uaiCrest from './assets/companies/uai-crest.png';
// Project previews: live pages captured in dark mode at 1280×800, except
// VT-Lens (the app's own screenshot, synthetic data), Ragnaros (the deck drawn
// around the ten keys of its system profile and a live dashboard strip, both
// rendered by the repo's own renderer) and the firewall (the last frame of the
// repo's demo GIF).
import openSecurityLabsPreview from './assets/projects/open-security-labs.webp';
import lensScreenshot from './assets/projects/vt-lens.webp';
import plumaScreenshot from './assets/projects/pluma.webp';
import ragnarosPhoto from './assets/projects/ragnaros-deck.webp';
import secretShareScreenshot from './assets/projects/secretshare.webp';
import securityFixesScreenshot from './assets/projects/security-fixes.webp';
import radarAudienceScreenshot from './assets/projects/vt-radar-audience-demo.webp';
import agentFirewallDemo from './assets/projects/agent-firewall.webp';
import blackiceScreenshot from './assets/projects/blackice.webp';
import comandleScreenshot from './assets/projects/comandle.webp';
import quartermasterScreenshot from './assets/projects/quartermaster.webp';
import archivistScreenshot from './assets/projects/archivist.webp';
import tidbitScreenshot from './assets/projects/tidbit.webp';
import pathfinderScreenshot from './assets/projects/pathfinder.webp';
// Cyber Monsters: the Vault Peeker card open on the live site, in each language, at 1280×800.
import cyberMonstersEs from './assets/projects/cyber-monsters-es.webp';
import cyberMonstersEn from './assets/projects/cyber-monsters-en.webp';

import { siteChromeByLanguage, siteNav, type HeaderLabels, type Language, type NavItem } from './siteContent';

export type StackTag = string | {
  label: string;
  icon?: IconType;
};

/** The topics the project shelf filters by. A project can sit under several. */
export type ProjectTopic = 'security' | 'ai' | 'linux' | 'web' | 'legios';

export type FeaturedRepo = {
  name: string;
  href: string;
  description: string;
  language: string;
  languageColor: string;
  tags: StackTag[];
  tone: string;
  topics: ProjectTopic[];
  previewImage?: string;
  previewKind?: 'screenshot' | 'photo';
  previewAlt?: string;
  previewAddress?: string;
  previewDarkAdapt?: boolean;
  previewCrop?: 'top' | 'bottom';
  previewSize?: { width: number; height: number };
  siteHref?: string;
};

/**
 * Work presented without a public repository or product URL. Its preview may
 * use a screenshot whose displayed metrics were replaced with synthetic data.
 */
export type PrivateProject = Omit<
  FeaturedRepo,
  'href' | 'siteHref'
>;

/** Work with a public site and private code (Cyber Monsters): its card links the site, never a repository. */
export type SiteProject = Omit<FeaturedRepo, 'href' | 'siteHref'> & { siteHref: string };


type PageContent = {
  documentTitle: string;
  seo: {
    description: string;
    locale: 'es_AR' | 'en_US';
  };
  header: HeaderLabels;
  navItems: NavItem[];
  heroEyebrow: string;
  /** Small tag and text of the announcement above the name, linking to /libro. */
  heroBookTag: string;
  heroBookLabel: string;
  heroStatement: string;
  heroSocialLabel: string;
  heroProjectsLabel: string;
  heroBlogLabel: string;
  heroContactLabel: string;
  /** A short note in the first person, with the photo, low on the page before the contact. */
  about: {
    eyebrow: string;
    photoAlt: string;
    text: string[];
  };
  experience: {
    eyebrow: string;
    title: string;
    items: Array<{
      role: string;
      company: string;
      period: string;
      description: string;
      tags: StackTag[];
      logo: string;
      logoMode: 'symbol' | 'wordmark' | 'institution';
      hideCompanyLabel?: boolean;
      /** Public writing about this role, shown under the description. */
      writing?: { label: string; links: Array<{ label: string; href: string }> };
    }>;
    /** Heading over the roles before the current one. */
    earlierLabel: string;
  };
  education: {
    eyebrow: string;
    title: string;
    academicTitle: string;
    certificationsTitle: string;
    institutionLogo: string;
    items: Array<{ title: string; place: string; period: string; status: string }>;
    certifications: Array<{
      name: string;
      detail: string;
      icon: IconType;
      tone: string;
    }>;
    /** The community programmes, shown under the certifications (they are not ones): AWS, then IBM. */
    communities: { label: string; name: string; text: string; href: string; kind: 'aws' | 'ibm' }[];
  };
  stack: {
    eyebrow: string;
    title: string;
    groups: Array<{
      title: string;
      tags: StackTag[];
      tone: string;
    }>;
  };
  research: {
    eyebrow: string;
    title: string;
    talksEyebrow: string;
    talksTitle: string;
    talksIntro: string;
    nextTalkLabel: string;
    allTalksLabel: string;
    hubLabel: string;
    /** Link to /speaker-kit, the page for event organizers. */
    speakerKitLabel: string;
    openTalkLabel: string;
    openRepoLabel: string;
    contributionLabel: string;
    contributionProof: string;
    githubProfileLabel: string;
    repos: FeaturedRepo[];
    /** Shown where a public card links its repository. */
    privateCodeLabel: string;
    privateProjects: PrivateProject[];
    /** Legios, the open source studio with Sol Soletti: its card and apps sit in the project shelf. */
    legios: {
      label: string;
      kind: string;
      intro: string;
      links: Array<{ label: string; href: string }>;
      projects: Array<{ name: string; href: string; repo: string; image: string; alt: string; text: string; language: string; languageColor: string; topics: ProjectTopic[] }>;
    };
    /** Extra work after the Podman contribution, at the end of the shelf. */
    moreWork: Array<{ label: string; kind: string; text: string; topics: ProjectTopic[]; links: Array<{ label: string; href: string }> }>;
    /** What the Podman card says it is. */
    contributionKind: string;
    /** Public sites with private code, on the shelf right after the first repository. */
    siteProjects: SiteProject[];
    /** The list beside the next talk: every talk with a recognition, newest first (IBM Rising Champions sits under the certifications). */
    recognitionTitle: string;
    /** The filter over the shelf: its name and one word per topic. */
    filtersLabel: string;
    topicLabels: Record<'all' | ProjectTopic, string>;
    shelfLabel: string;
    /** The full list under the shelf, closed until opened. */
    indexLabel: string;
    indexHint: string;
    moreTalksLabel: string;
    /** The arrows of every shelf on the page. */
    shelfPrevious: string;
    shelfNext: string;
  };
  contact: {
    eyebrow: string;
    title: string;
    text: string;
    emailLabel: string;
    copyEmailLabel: string;
    copiedEmailLabel: string;
    socialLabel: string;
    timezone: string;
  };
  footer: {
    tagline: string;
    backToTopLabel: string;
    location: string;
  };
};

const cloudTags: StackTag[] = [
  { label: 'ECS/Fargate', icon: FaAws },
  { label: 'IAM', icon: FaAws },
  { label: 'SSO Admin', icon: FaAws },
  { label: 'Secrets Manager', icon: FaAws },
  { label: 'CloudTrail', icon: FaAws },
  { label: 'GuardDuty', icon: FaAws },
  { label: 'VPC', icon: FaAws },
  { label: 'Terraform', icon: SiTerraform },
];

const complianceTags: StackTag[] = [
  'SOC 2 Type II',
  'ISO/IEC 27001',
  'ISMS/SGSI',
  'Audit Evidence',
  { label: 'OIDC', icon: SiOpenid },
  { label: 'Secrets Handling', icon: FaAws },
];

const backendTags: StackTag[] = [
  { label: 'Go', icon: SiGo },
  { label: 'chi', icon: SiGo },
  { label: 'AWS SDK v2', icon: FaAws },
  { label: 'NATS', icon: SiNatsdotio },
  { label: 'pgx', icon: SiPostgresql },
  'Atlas',
  { label: 'JWT/JWKS', icon: SiJsonwebtokens },
  { label: 'OpenAPI', icon: SiOpenapiinitiative },
];

const systemsTags: StackTag[] = [
  { label: 'Linux', icon: SiLinux },
  'TCP/IP',
  { label: 'WireGuard', icon: SiWireguard },
  { label: 'MikroTik', icon: SiMikrotik },
  'Sophos',
  'Nagios',
  { label: 'Docker', icon: SiDocker },
];

const repoFacts = {
  openSecurityLabs: {
    name: 'Open-Security-Labs',
    href: 'https://github.com/ValentinTorassa/Open-Security-Labs',
    language: 'Astro',
    languageColor: '#ff7a45',
    tags: [{ label: 'Astro', icon: SiAstro }, 'Linux', 'Networking', 'Security'],
    tone: 'learning',
    topics: ['security', 'linux'] as ProjectTopic[],
    previewImage: openSecurityLabsPreview,
    previewKind: 'screenshot' as const,
    previewAddress: 'securitylabs.valentorassa.com',
    siteHref: 'https://securitylabs.valentorassa.com',
  },
  securityFixes: {
    name: 'VT-Security-Fixes',
    href: 'https://github.com/ValentinTorassa/VT-Security-Fixes',
    language: 'Shell',
    languageColor: '#89e051',
    tags: ['DEP-3', 'Ubuntu', 'CVE', 'Patch provenance'],
    tone: 'security',
    topics: ['security', 'linux'] as ProjectTopic[],
    previewImage: securityFixesScreenshot,
    previewKind: 'screenshot' as const,
    previewAddress: 'github.com/ValentinTorassa/VT-Security-Fixes',
  },
  secretShare: {
    name: 'VT-SecretShare',
    href: 'https://github.com/ValentinTorassa/VT-SecretShare',
    language: 'Go',
    languageColor: '#00add8',
    tags: [{ label: 'Go', icon: SiGo }, { label: 'Redis', icon: SiRedis }, 'WebCrypto', 'One-time links'],
    tone: 'security',
    topics: ['security', 'web'] as ProjectTopic[],
    siteHref: 'https://secretshare.valentorassa.com',
    previewImage: secretShareScreenshot,
    previewKind: 'screenshot' as const,
    previewAddress: 'secretshare.valentorassa.com',
  },
  pluma: {
    name: 'pluma',
    href: 'https://github.com/ValentinTorassa/pluma',
    language: 'TypeScript',
    languageColor: '#3178c6',
    tags: ['Next.js', 'TypeScript', 'Turso', 'Publishing API'],
    tone: 'product',
    topics: ['web'] as ProjectTopic[],
    siteHref: 'https://vtsecurity.com.ar',
    previewImage: plumaScreenshot,
    previewKind: 'screenshot' as const,
    previewAddress: 'vtsecurity.com.ar',
  },
  ragnaros: {
    name: 'VT-Ragnaros',
    href: 'https://github.com/ValentinTorassa/VT-Ragnaros',
    language: 'Python',
    languageColor: '#f7c95a',
    tags: ['Linux', 'USB', 'libusb', 'systemd'],
    tone: 'systems',
    topics: ['linux'] as ProjectTopic[],
    previewImage: ragnarosPhoto,
    previewAddress: 'VT-Ragnaros / USB',
  },
  lens: {
    name: 'VT-Lens',
    href: 'https://github.com/ValentinTorassa/VT-Lens',
    language: 'Rust',
    languageColor: '#d98a54',
    tags: ['Rust', 'Linux /proc', 'Processes', 'Networks'],
    tone: 'systems',
    topics: ['linux'] as ProjectTopic[],
    previewImage: lensScreenshot,
    previewKind: 'screenshot' as const,
    previewAddress: 'VT-Lens / demo',
  },
  blackice: {
    name: 'blackice',
    href: 'https://github.com/ValentinTorassa/blackice',
    language: 'Swift',
    languageColor: '#f05138',
    tags: [{ label: 'Swift', icon: SiSwift }, 'macOS', 'Network Extension', 'AI agents'],
    tone: 'security',
    topics: ['security', 'ai'] as ProjectTopic[],
    siteHref: 'https://blackice-macos.vercel.app',
    previewImage: blackiceScreenshot,
    previewKind: 'screenshot' as const,
    previewAddress: 'blackice-macos.vercel.app',
  },
  agentFirewall: {
    name: 'VT-Agent-Firewall',
    href: 'https://github.com/ValentinTorassa/VT-Agent-Firewall',
    language: 'Python',
    languageColor: '#f7c95a',
    tags: ['MCP', 'Prompt injection', 'Default-deny', 'Audit log'],
    tone: 'security',
    topics: ['security', 'ai'] as ProjectTopic[],
    previewImage: agentFirewallDemo,
    previewKind: 'screenshot' as const,
    previewAddress: 'VT-Agent-Firewall / demo',
  },
  comandle: {
    name: 'comandle',
    href: 'https://github.com/legiosai/comandle',
    language: 'JavaScript',
    languageColor: '#f1e05a',
    tags: ['Linux', 'Terminal', 'Web', 'Legios'],
    tone: 'learning',
    topics: ['linux', 'web', 'legios'] as ProjectTopic[],
    siteHref: 'https://comandle.valentorassa.com/?ref=portfolio',
    previewImage: comandleScreenshot,
    previewKind: 'screenshot' as const,
    previewAddress: 'comandle.valentorassa.com',
  },
};

const esRepos: FeaturedRepo[] = [
  {
    ...repoFacts.blackice,
    previewAlt: 'Página de blackice en modo oscuro: una app abre una conexión, blackice revisa las reglas y, si ninguna aplica, la frena hasta que vos o un agente la aprueben',
    description: 'Firewall de aplicaciones para macOS que se maneja desde la terminal, hecho con Esteban Suárez. Una conexión que ninguna regla cubre queda en espera hasta que vos o un agente de IA (fx, Claude Code, Codex u opencode) la aprueban o la rechazan, y cada cambio pide Touch ID. Firmado y notarizado, con instalador que verifica el SHA-256 y cask de Homebrew.',
  },
  {
    ...repoFacts.secretShare,
    previewAlt: 'Captura de la interfaz pública de VT-SecretShare',
    description: 'Enlaces para pasar un secreto que se leen una sola vez. El navegador lo cifra y la clave queda en el fragmento del enlace; el servidor en Go solo guarda el texto cifrado en Redis y lo borra al leerlo.',
  },
  {
    ...repoFacts.openSecurityLabs,
    previewAlt: 'Vista de la plataforma Open Security Labs',
    description: 'Laboratorios abiertos en español para aprender Linux, redes, backend y seguridad viendo cómo funcionan los sistemas por dentro. Son seis rutas; los ejercicios se hacen en tu máquina y no hace falta crear una cuenta.',
  },
  {
    ...repoFacts.comandle,
    previewAlt: 'Pantalla de comandle con el tablero vacío del comando del día y el teclado',
    description: 'Adiviná el comando de Linux o de seguridad del día en seis intentos, desde la terminal o el navegador. Al final te explica qué hace. Lleva más de 1.500 partidas.',
  },
  {
    ...repoFacts.agentFirewall,
    previewAlt: 'Demo de VT-Agent-Firewall en la terminal: cada pedido del agente, permitido o bloqueado, con su regla',
    description: 'Gateway local entre un agente de IA y sus herramientas: archivos, shell, red y MCP. Bloquea lo que la política no permite, pide aprobación humana y registra cada decisión. Es un laboratorio, probado contra 58 casos de prompt injection; no está pensado para producción.',
  },
  {
    ...repoFacts.securityFixes,
    previewAlt: 'El registro fixes.yaml de VT-Security-Fixes en GitHub',
    description: 'Parches DEP-3 para CVEs en paquetes de Ubuntu universe, cada uno con su CVE, su referencia upstream y su estado. Son candidatos: que un parche esté acá no quiere decir que Ubuntu lo haya publicado.',
  },
  {
    ...repoFacts.pluma,
    previewAlt: 'El blog de VT Security, publicado con pluma',
    description: 'La plataforma con la que publico el blog: editor, imágenes, comentarios y una API con permisos por token. El mismo código sirve dos sitios separados.',
  },
  {
    ...repoFacts.ragnaros,
    previewAlt: 'El deck de Ragnaros dibujado con lo que muestra el daemon: las diez teclas del perfil system y, abajo, la tira con la hora, la CPU, la RAM y la temperatura',
    description: 'Daemon para usar en Linux un control deck USB que no tenía soporte. Reconstruí su protocolo: teclas, perillas y pantallas funcionan con libusb y las acciones se configuran en perfiles YAML.',
  },
  {
    ...repoFacts.lens,
    previewAlt: 'VT Lens con datos sintéticos: procesos a la izquierda y sus conexiones a la derecha',
    description: 'App de escritorio en Rust que muestra qué conexiones tiene cada proceso de Linux y exporta lo que seleccionás a Markdown.',
  },
];

const enRepos: FeaturedRepo[] = [
  {
    ...repoFacts.blackice,
    previewAlt: 'The blackice page in dark mode: an app opens a connection, blackice checks the rules and, when none matches, holds it until you or an agent approve it',
    description: 'A macOS application firewall operated through a CLI, built with Esteban Suárez. A connection no rule covers waits until you or an AI agent (fx, Claude Code, Codex, or opencode) approves or denies it, and every change needs Touch ID. Signed and notarized, with an install script that checks the SHA-256 and a Homebrew cask.',
  },
  {
    ...repoFacts.secretShare,
    previewAlt: 'Screenshot of the public VT-SecretShare interface',
    description: 'Links for passing on a secret that can be read only once. The browser encrypts it and the key stays in the link fragment; the Go server stores only the ciphertext in Redis and deletes it on read.',
  },
  {
    ...repoFacts.openSecurityLabs,
    previewAlt: 'Preview of the Open Security Labs platform',
    description: 'Open Spanish-language labs for learning Linux, networking, backend systems, and security by seeing how they work underneath. Six learning paths; the exercises run on your own machine, with no account needed.',
  },
  {
    ...repoFacts.comandle,
    previewAlt: 'comandle with the empty board for the command of the day and the keyboard',
    description: 'Guess the Linux or security command of the day in six tries, from the terminal or the browser. At the end it explains what the command does. More than 1,500 games played so far.',
  },
  {
    ...repoFacts.agentFirewall,
    previewAlt: 'VT-Agent-Firewall demo in the terminal: each agent request, allowed or blocked, with its rule',
    description: 'A local gateway between an AI agent and its tools: files, shell, network, and MCP. It blocks whatever the policy does not allow, asks a human for approval, and logs every decision. It is a lab, tested against 58 prompt injection cases, and not meant for production.',
  },
  {
    ...repoFacts.securityFixes,
    previewAlt: 'The VT-Security-Fixes fixes.yaml registry on GitHub',
    description: 'DEP-3 patches for CVEs in Ubuntu universe packages, each with its CVE, upstream reference, and status. They are candidates: a patch being here does not mean Ubuntu has released it.',
  },
  {
    ...repoFacts.pluma,
    previewAlt: 'The VT Security blog, published with pluma',
    description: 'The platform I publish the blog with: an editor, images, comments, and an API with scoped tokens. The same codebase serves two separate sites.',
  },
  {
    ...repoFacts.ragnaros,
    previewAlt: 'The Ragnaros deck drawn with what the daemon shows: the ten keys of the system profile and, below, the strip with the time, CPU, RAM and temperature',
    description: 'A daemon that makes a USB control deck work on Linux, which it did not support. I reverse-engineered its protocol: keys, knobs, and displays run over libusb, and actions are set in YAML profiles.',
  },
  {
    ...repoFacts.lens,
    previewAlt: 'VT Lens with synthetic data: processes on the left and their connections on the right',
    description: 'A Rust desktop app that shows which connections each Linux process has and exports your selection as Markdown.',
  },
];

const radarFacts = {
  name: 'VT-Radar',
  language: 'TypeScript',
  languageColor: '#3178c6',
  tags: ['Next.js', 'TypeScript', 'Tailscale', 'Gatus'],
  tone: 'product',
  topics: ['web'] as ProjectTopic[],
  previewImage: radarAudienceScreenshot,
  previewKind: 'screenshot' as const,
  previewSize: { width: 2143, height: 734 },
};

const esPrivateProjects: PrivateProject[] = [
  {
    ...radarFacts,
    previewAddress: 'VT-Radar · datos sintéticos',
    previewAlt: 'Captura de la vista Audiencia de VT-Radar editada con métricas sintéticas',
    description: 'Tablero de solo lectura con el estado de mis proyectos, servicios y publicaciones. Está detrás de un login y de Tailscale; la captura usa datos de ejemplo.',
  },
];

const enPrivateProjects: PrivateProject[] = [
  {
    ...radarFacts,
    previewAddress: 'VT-Radar · synthetic data',
    previewAlt: 'Screenshot of the VT-Radar Audience view edited with synthetic metrics',
    description: 'Read-only dashboard with the status of my projects, services, and publishing. It sits behind a login and Tailscale; the screenshot uses sample data.',
  },
];

/** Public posts on Teramot's engineering blog, both written by Valentín. */
const teramotPosts = [
  { label: 'How to Get SOC 2 Certified Without Dying in the Attempt', href: 'https://docs.teramot.com/blog/soc-2-without-dying/' },
  { label: 'When Can Software Honestly Say Done?', href: 'https://docs.teramot.com/blog/when-can-software-say-done/' },
];

const awsBuilderProfile = 'https://builder.aws.com/community/vtsecurity';
/** The Podman contribution (research.contributionLabel): how its card names the pull request, and where it is. */
export const podmanContribution = { ref: 'podman#28637', href: 'https://github.com/podman-container-tools/podman/pull/28637' };
const legiosApps = {
  quartermaster: { name: 'quartermaster', href: 'https://quartermaster.legios.com.ar/', repo: 'https://github.com/legiosai/quartermaster', image: quartermasterScreenshot, language: 'TypeScript', languageColor: '#3178c6', topics: ['ai', 'legios'] as ProjectTopic[] },
  archivist: { name: 'archivist', href: 'https://archivist.legios.com.ar/', repo: 'https://github.com/legiosai/archivist', image: archivistScreenshot, language: 'TypeScript', languageColor: '#3178c6', topics: ['web', 'legios'] as ProjectTopic[] },
  tidbit: { name: 'tidbit', href: 'https://tidbit.legios.com.ar/', repo: 'https://github.com/legiosai/tidbit', image: tidbitScreenshot, language: 'JavaScript', languageColor: '#f1e05a', topics: ['web', 'legios'] as ProjectTopic[] },
  pathfinder: { name: 'pathfinder', href: 'https://pathfinder.legios.com.ar/', repo: 'https://github.com/legiosai/pathfinder', image: pathfinderScreenshot, language: 'JavaScript', languageColor: '#f1e05a', topics: ['web', 'legios'] as ProjectTopic[] },
};
/** Cyber Monsters: the site is public and the code is not, so its card links the site only. The
 * pages are built by a Python pipeline. */
const cyberMonstersFacts = {
  name: 'Cyber Monsters',
  siteHref: 'https://cybermonsters.vtsecurity.com.ar',
  language: 'Python',
  languageColor: '#f7c95a',
  tags: ['CISA KEV', 'CVE', 'CVSS'],
  tone: 'security',
  topics: ['security'] as ProjectTopic[],
  previewKind: 'screenshot' as const,
  previewAddress: 'cybermonsters.vtsecurity.com.ar',
};
/** IBM Rising Champions: on 3 Dec 2026 IBM wrote that he earned one or more badges in the 2026 program. */
const ibmRisingChampions = { name: 'IBM Rising Champions', href: 'https://developer.ibm.com/community/ibm-rising-champions/' };
const legiosLinks = [
  { label: 'legios.com.ar', href: 'https://legios.com.ar/' },
  { label: 'github.com/legiosai', href: 'https://github.com/legiosai' },
];
const devSetupLinks = [
  { label: 'VT Terminal', href: 'https://github.com/ValentinTorassa/VT-Terminal-Project' },
  { label: 'VT IDE', href: 'https://github.com/ValentinTorassa/VT-Terminal-Project/tree/main/ide' },
];
const awsStandbyArticle =
  'https://builder.aws.com/content/3KsTKSPIcI2vPjk1pr5gAQPPdTE/un-standby-frio-en-aws-para-mi-servidor-casero-que-medi-y-que-falta-probar';

export const contentByLanguage: Record<Language, PageContent> = {
  es: {
    documentTitle: 'Valentín Torassa Colombero · Ciberseguridad y Backend',
    seo: {
      description: 'Valentín Torassa Colombero, ingeniero en Sistemas Informáticos por la UAI y arquitecto de software en Rosario. Charlas, proyectos y un libro sobre Linux y ciberseguridad.',
      locale: 'es_AR',
    },
    header: siteChromeByLanguage.es.header,
    navItems: siteNav('home', 'es'),
    heroEyebrow: 'CIBERSEGURIDAD · BACKEND · LINUX',
    heroBookTag: 'Nuevo',
    heroBookLabel: 'Leé gratis el capítulo 1 de mi libro',
    heroStatement: 'Diseño sistemas, creo herramientas para Linux y comparto lo que aprendo.',
    heroSocialLabel: 'Redes y contacto',
    heroProjectsLabel: 'Ver proyectos',
    heroBlogLabel: 'Leer el blog',
    heroContactLabel: 'Contacto',
    about: {
      eyebrow: 'sobre mí',
      photoAlt: 'Valentín Torassa Colombero',
      text: [
        'Soy Valentín, ingeniero en Sistemas Informáticos por la Universidad Abierta Interamericana. Trabajo en seguridad cloud y backend, y lidero ciberseguridad y compliance en Teramot.',
        'Doy charlas sobre seguridad en agentes de IA y comparto lo que aprendo en mi blog.',
      ],
    },
    experience: {
      eyebrow: 'experiencia',
      title: 'Trayectoria profesional',
      items: [
        {
          role: 'Cybersecurity Engineer & Software Architect',
          company: 'Teramot',
          period: 'nov. 2025 - actualidad',
          description:
            'Lidero ciberseguridad y compliance en una startup de IA. Coordiné la auditoría SOC 2 de Teramot, del Tipo 1 (dic. 2025) al informe final del Tipo 2 (sep. 2026). Soy el arquitecto principal de Aleph, el backend en Go con el que agentes de IA acceden a datos de empresa.',
          tags: ['Go', 'AWS SDK v2', 'MCP', 'OAuth 2.1', 'OIDC', 'NATS', 'PostgreSQL', 'OpenTelemetry'],
          logo: teramotLogo,
          logoMode: 'symbol',
          writing: { label: 'En el blog de ingeniería de Teramot', links: teramotPosts },
        },
        {
          role: 'Analista de Ciberseguridad y Compliance',
          company: 'Teramot',
          period: 'jun. 2025 - nov. 2025',
          description:
            'Armé el área de seguridad, automaticé controles y evidencia de auditoría e hice el hardening de la infraestructura AWS donde viven los datos sensibles que usan los agentes de IA.',
          tags: ['SOC 2', 'ISO/IEC 27001', 'AWS'],
          logo: teramotLogo,
          logoMode: 'symbol',
        },
        {
          role: 'Analista de Ciberseguridad',
          company: 'Consulting IT',
          period: 'ago. 2024 - jul. 2025',
          description:
            'Seguridad para clientes de outsourcing: diseño y hardening de redes, automatización y operación del SOC con Sophos Central, Avast Business y Nagios.',
          tags: ['SOC', 'Firewalls', 'Networking'],
          logo: consultingItLogo,
          logoMode: 'wordmark',
          hideCompanyLabel: true,
        },
        {
          role: 'Ayudante de Cátedra · Arquitectura de Computadoras II',
          company: 'Universidad Abierta Interamericana',
          period: 'sept. 2024 - jun. 2025',
          description:
            'Ayudé en las clases de arquitectura de procesadores, jerarquía de memoria y entrada/salida.',
          tags: [],
          logo: uaiLogo,
          logoMode: 'institution',
          hideCompanyLabel: true,
        },
      ],
      earlierLabel: 'Antes',
    },
    education: {
      eyebrow: 'formación',
      title: 'Academia y certificaciones',
      academicTitle: 'Formación académica',
      certificationsTitle: 'Certificaciones',
      institutionLogo: uaiCrest,
      items: [
        {
          title: 'Ingeniería en Sistemas Informáticos',
          place: 'Universidad Abierta Interamericana',
          period: 'abr. 2022 - dic. 2026',
          status: 'Graduado',
        },
        {
          title: 'Analista de Sistemas Informáticos',
          place: 'Universidad Abierta Interamericana',
          period: 'abr. 2022 - dic. 2024',
          status: 'Título intermedio',
        },
        {
          title: 'Módulo Pedagógico para Auxiliares en Docencia',
          place: 'UAI · Diplomatura Académica en Docencia Universitaria',
          period: '2026',
          status: 'Certificado obtenido',
        },
      ],
      communities: [
        { label: 'Comunidad', name: 'AWS Community Builder', text: 'Primer año en el programa.', href: awsBuilderProfile, kind: 'aws' },
        { label: 'Comunidad', name: ibmRisingChampions.name, text: 'Insignia IBM Contributor 2026.', href: ibmRisingChampions.href, kind: 'ibm' },
      ],
      certifications: [
        {
          name: 'CompTIA Security+',
          detail: 'SY0-701 · vigente hasta feb. 2029',
          icon: SiComptia,
          tone: 'security',
        },
        {
          name: 'AWS Certified Cloud Practitioner',
          detail: 'CLF-C02 · vigente hasta jul. 2028',
          icon: FaAws,
          tone: 'aws',
        },
        {
          name: 'Linux Foundation Certified IT Associate',
          detail: 'LFCA · vigente hasta abr. 2028',
          icon: SiLinuxfoundation,
          tone: 'linux',
        },
        {
          name: 'Huawei HCIA Datacom',
          detail: 'Huawei Certified ICT Associate · Datacom',
          icon: SiHuawei,
          tone: 'huawei',
        },
      ],
    },
    stack: {
      eyebrow: 'stack',
      title: 'Con qué trabajo',
      groups: [
        {
          title: 'Seguridad cloud',
          tags: cloudTags,
          tone: 'cloud',
        },
        {
          title: 'Compliance',
          tags: complianceTags,
          tone: 'compliance',
        },
        {
          title: 'Backend',
          tags: backendTags,
          tone: 'backend',
        },
        {
          title: 'Sistemas y redes',
          tags: systemsTags,
          tone: 'systems',
        },
      ],
    },
    research: {
      eyebrow: 'open source',
      title: 'Proyectos seleccionados',
      talksEyebrow: 'charlas',
      talksTitle: 'Charlas y reconocimiento',
      talksIntro: 'Muchas de mis charlas salen de algo que construí: el firewall para agentes, los parches para Ubuntu, el aporte a Podman. Cada una tiene su página con las slides.',
      nextTalkLabel: 'Próxima charla',
      allTalksLabel: 'Ver todas las charlas',
      hubLabel: 'Slides y papers',
      speakerKitLabel: 'Invitarme a tu evento',
      openTalkLabel: 'Ver agenda oficial',
      openRepoLabel: 'Repositorio',
      contributionLabel: 'Contribución a Podman',
      contributionProof: 'Soporte de reintentos para manifest push, integrado upstream.',
      contributionKind: 'Contribución',
      githubProfileLabel: 'Ver todos los repositorios',
      siteProjects: [
        {
          ...cyberMonstersFacts,
          previewImage: cyberMonstersEs,
          previewAlt: 'La carta Vault Peeker de Cyber Monsters dada vuelta: el monstruo a la izquierda y, a la derecha, el truco contado como una historia, la gravedad, la chance de ataque y cómo se arregla',
          description: 'Cada lunes, cinco vulnerabilidades que ya se están explotando, convertidas en cartas de monstruo. Son las que más importan entre las que CISA sumó la semana anterior a su catálogo KEV, explicadas en simple, en español y en inglés.',
        },
      ],
      recognitionTitle: 'Reconocimientos',
      filtersLabel: 'Filtrar por tema',
      topicLabels: { all: 'Todos', security: 'Seguridad', ai: 'IA y agentes', linux: 'Linux', web: 'Web', legios: 'Legios' },
      shelfLabel: 'Proyectos',
      indexLabel: 'Índice completo',
      indexHint: 'Cada proyecto con su descripción y sus enlaces',
      moreTalksLabel: 'Más charlas',
      shelfPrevious: 'Ver anteriores',
      shelfNext: 'Ver siguientes',
      repos: esRepos,
      privateCodeLabel: 'Acceso privado',
      privateProjects: esPrivateProjects,
      legios: {
        label: 'Legios',
        kind: 'Estudio open source',
        intro: 'Legios es el estudio open source que armamos con Sol Soletti. Publicamos las herramientas que primero necesitamos nosotros; comandle también es de Legios.',
        links: legiosLinks,
        projects: [
          { ...legiosApps.quartermaster, alt: 'Página de quartermaster con el panel de cuota de cada cuenta', text: 'Cuánta cuota te queda en todas tus cuentas de agentes: cada perfil de Claude Code, Codex y opencode, sin red y sin credenciales.' },
          { ...legiosApps.archivist, alt: 'Página de archivist con la vista de la biblioteca', text: 'Manga, cómics, películas y series desde tu propio disco, con lector, reproductor, API y servidor MCP. Se acuerda de dónde te quedaste.' },
          { ...legiosApps.tidbit, alt: 'Portada de tidbit con el buscador de términos', text: 'Términos de tecnología explicados en palabras simples, en español e inglés, con API JSON y servidor MCP.' },
          { ...legiosApps.pathfinder, alt: 'Portada de pathfinder con el buscador de certificaciones', text: 'Certificaciones de IT para comparar por precio, formato y dominios del examen, con un asesor de IA y preguntas de práctica. En español e inglés, y funciona sin conexión.' },
        ],
      },
      moreWork: [
        {
          label: 'Dotfiles',
          kind: 'Configuración',
          text: 'Mi configuración de terminal y editor para macOS y Linux.',
          topics: ['linux'],
          links: devSetupLinks,
        },
        {
          label: 'Homelab',
          kind: 'Infraestructura',
          text: 'Mi servidor casero como plano reproducible: monitoreo, restore probado cada semana y un standby frío en AWS.',
          topics: ['linux'],
          links: [
            { label: 'Repositorio', href: 'https://github.com/ValentinTorassa/homelab-blueprint' },
            { label: 'Artículo en AWS Builder Center', href: awsStandbyArticle },
          ],
        },
      ],
    },
    contact: {
      eyebrow: 'contacto',
      title: 'Escribime.',
      text: 'Estoy en Rosario, Argentina. Respondo mails sobre seguridad cloud, backend, agentes de IA y Linux, e invitaciones a charlas y clases.',
      emailLabel: 'Enviar email',
      copyEmailLabel: 'Copiar email',
      copiedEmailLabel: 'Email copiado',
      socialLabel: 'Perfiles sociales',
      timezone: 'UTC-3 · Rosario',
    },
    footer: siteChromeByLanguage.es.footer,
  },
  en: {
    documentTitle: 'Valentin Torassa Colombero · Cybersecurity & Backend',
    seo: {
      description: 'Valentín Torassa Colombero, Information Systems Engineering graduate and software architect in Rosario, Argentina. Talks, projects and a book on Linux and security.',
      locale: 'en_US',
    },
    header: siteChromeByLanguage.en.header,
    navItems: siteNav('home', 'en'),
    heroEyebrow: 'CYBERSECURITY · BACKEND · LINUX',
    heroBookTag: 'New',
    heroBookLabel: 'Read chapter 1 of my book, free',
    heroStatement: 'I design systems, build tools for Linux, and share what I learn.',
    heroSocialLabel: 'Social profiles and contact',
    heroProjectsLabel: 'Explore projects',
    heroBlogLabel: 'Read the blog',
    heroContactLabel: 'Contact',
    about: {
      eyebrow: 'about me',
      photoAlt: 'Valentín Torassa Colombero',
      text: [
        "I'm Valentín. I graduated from Universidad Abierta Interamericana with a degree in Information Systems Engineering. I work on cloud security and backend systems and lead cybersecurity and compliance at Teramot.",
        'I give talks on security for AI agents and share what I learn on my blog.',
      ],
    },
    experience: {
      eyebrow: 'experience',
      title: 'Professional experience',
      items: [
        {
          role: 'Cybersecurity Engineer & Software Architect',
          company: 'Teramot',
          period: 'Nov. 2025 - present',
          description:
            'I lead cybersecurity and compliance at an AI startup. I coordinated Teramot’s SOC 2 audit, from the Type 1 (Dec. 2025) to the final Type 2 report (Sep. 2026). I am the principal architect of Aleph, the Go backend through which AI agents access company data.',
          tags: ['Go', 'AWS SDK v2', 'MCP', 'OAuth 2.1', 'OIDC', 'NATS', 'PostgreSQL', 'OpenTelemetry'],
          logo: teramotLogo,
          logoMode: 'symbol',
          writing: { label: 'On the Teramot engineering blog', links: teramotPosts },
        },
        {
          role: 'Cybersecurity & Compliance Analyst',
          company: 'Teramot',
          period: 'Jun. 2025 - Nov. 2025',
          description:
            'Built the security function, automated controls and audit evidence, and hardened the AWS infrastructure that holds the sensitive data AI agents use.',
          tags: ['SOC 2', 'ISO/IEC 27001', 'AWS'],
          logo: teramotLogo,
          logoMode: 'symbol',
        },
        {
          role: 'Cybersecurity Analyst',
          company: 'Consulting IT',
          period: 'Aug. 2024 - Jul. 2025',
          description:
            'Security for outsourcing clients: network design and hardening, automation, and SOC operations with Sophos Central, Avast Business, and Nagios.',
          tags: ['SOC', 'Firewalls', 'Networking'],
          logo: consultingItLogo,
          logoMode: 'wordmark',
          hideCompanyLabel: true,
        },
        {
          role: 'Teaching Assistant · Computer Architecture II',
          company: 'Universidad Abierta Interamericana',
          period: 'Sep. 2024 - Jun. 2025',
          description:
            'Helped teach processor architecture, memory hierarchy, and I/O.',
          tags: [],
          logo: uaiLogo,
          logoMode: 'institution',
          hideCompanyLabel: true,
        },
      ],
      earlierLabel: 'Before',
    },
    education: {
      eyebrow: 'education',
      title: 'Education and certifications',
      academicTitle: 'Academic background',
      certificationsTitle: 'Certifications',
      institutionLogo: uaiCrest,
      items: [
        {
          title: 'Information Systems Engineering',
          place: 'Universidad Abierta Interamericana',
          period: 'Apr. 2022 - Dec. 2026',
          status: 'Graduated',
        },
        {
          title: 'Information Systems Analyst',
          place: 'Universidad Abierta Interamericana',
          period: 'Apr. 2022 - Dec. 2024',
          status: 'Intermediate degree',
        },
        {
          title: 'Pedagogical Module for Teaching Assistants',
          place: 'UAI · Academic Diploma in University Teaching pathway',
          period: '2026',
          status: 'Certificate obtained',
        },
      ],
      communities: [
        { label: 'Community', name: 'AWS Community Builder', text: 'First year in the programme.', href: awsBuilderProfile, kind: 'aws' },
        { label: 'Community', name: ibmRisingChampions.name, text: 'IBM Contributor 2026 badge.', href: ibmRisingChampions.href, kind: 'ibm' },
      ],
      certifications: [
        {
          name: 'CompTIA Security+',
          detail: 'SY0-701 · valid through Feb. 2029',
          icon: SiComptia,
          tone: 'security',
        },
        {
          name: 'AWS Certified Cloud Practitioner',
          detail: 'CLF-C02 · valid through Jul. 2028',
          icon: FaAws,
          tone: 'aws',
        },
        {
          name: 'Linux Foundation Certified IT Associate',
          detail: 'LFCA · valid through Apr. 2028',
          icon: SiLinuxfoundation,
          tone: 'linux',
        },
        {
          name: 'Huawei HCIA Datacom',
          detail: 'Huawei Certified ICT Associate · Datacom',
          icon: SiHuawei,
          tone: 'huawei',
        },
      ],
    },
    stack: {
      eyebrow: 'stack',
      title: 'What I work with',
      groups: [
        {
          title: 'Cloud security',
          tags: cloudTags,
          tone: 'cloud',
        },
        {
          title: 'Compliance',
          tags: complianceTags,
          tone: 'compliance',
        },
        {
          title: 'Backend',
          tags: backendTags,
          tone: 'backend',
        },
        {
          title: 'Systems and networks',
          tags: systemsTags,
          tone: 'systems',
        },
      ],
    },
    research: {
      eyebrow: 'open source',
      title: 'Selected work',
      talksEyebrow: 'talks',
      talksTitle: 'Talks and recognition',
      talksIntro: 'Many of my talks come out of something I built: the agent firewall, the Ubuntu patches, the Podman contribution. Each one has its own page with the slides.',
      nextTalkLabel: 'Upcoming talk',
      allTalksLabel: 'See all talks',
      hubLabel: 'Slides and papers',
      speakerKitLabel: 'Invite me to your event',
      openTalkLabel: 'View official schedule',
      openRepoLabel: 'Repository',
      contributionLabel: 'Podman contribution',
      contributionProof: 'Retry support for manifest push, merged upstream.',
      contributionKind: 'Contribution',
      githubProfileLabel: 'View all repositories',
      siteProjects: [
        {
          ...cyberMonstersFacts,
          previewImage: cyberMonstersEn,
          previewAlt: 'The Vault Peeker card from Cyber Monsters, flipped: the monster on the left and, on the right, the trick told as a story, the severity, the attack odds, and how to fix it',
          description: 'Every Monday, five vulnerabilities that are already being exploited, turned into monster cards. They are the ones that matter most among those CISA added to its KEV catalog the week before, explained in plain words, in Spanish and English.',
        },
      ],
      recognitionTitle: 'Recognition',
      filtersLabel: 'Filter by topic',
      topicLabels: { all: 'All', security: 'Security', ai: 'AI and agents', linux: 'Linux', web: 'Web', legios: 'Legios' },
      shelfLabel: 'Projects',
      indexLabel: 'Full index',
      indexHint: 'Every project with its description and links',
      moreTalksLabel: 'More talks',
      shelfPrevious: 'Show previous',
      shelfNext: 'Show next',
      repos: enRepos,
      privateCodeLabel: 'Private access',
      privateProjects: enPrivateProjects,
      legios: {
        label: 'Legios',
        kind: 'Open source studio',
        intro: 'Legios is the open source studio Sol Soletti and I started. We publish the tools we needed first ourselves; comandle is a Legios project too.',
        links: legiosLinks,
        projects: [
          { ...legiosApps.quartermaster, alt: 'The quartermaster page with the quota panel for each account', text: 'How much quota you have left across all your agent accounts: every Claude Code profile, Codex, and opencode, offline and without credentials.' },
          { ...legiosApps.archivist, alt: 'The archivist page with the library view', text: 'Manga, comics, films, and series from your own disk, with a reader, a player, an API, and an MCP server. It remembers where you stopped.' },
          { ...legiosApps.tidbit, alt: 'The tidbit home page with the term search', text: 'Technology terms explained in plain words, in Spanish and English, with a JSON API and an MCP server.' },
          { ...legiosApps.pathfinder, alt: 'The pathfinder home page with the certification search', text: 'IT certifications to compare by price, format, and exam domains, with an AI advisor and practice questions. In Spanish and English, and it works offline.' },
        ],
      },
      moreWork: [
        {
          label: 'Dotfiles',
          kind: 'Setup',
          text: 'My terminal and editor setup for macOS and Linux.',
          topics: ['linux'],
          links: devSetupLinks,
        },
        {
          label: 'Homelab',
          kind: 'Infrastructure',
          text: 'My home server as a reproducible blueprint: monitoring, a restore tested every week, and a cold standby in AWS.',
          topics: ['linux'],
          links: [
            { label: 'Repository', href: 'https://github.com/ValentinTorassa/homelab-blueprint' },
            { label: 'Article on AWS Builder Center', href: awsStandbyArticle },
          ],
        },
      ],
    },
    contact: {
      eyebrow: 'contact',
      title: 'Get in touch.',
      text: 'I am in Rosario, Argentina. I answer email about cloud security, backend systems, AI agents, and Linux, and invitations to talks and classes.',
      emailLabel: 'Send email',
      copyEmailLabel: 'Copy email',
      copiedEmailLabel: 'Email copied',
      socialLabel: 'Social profiles',
      timezone: 'UTC-3 · Rosario',
    },
    footer: siteChromeByLanguage.en.footer,
  },
};
