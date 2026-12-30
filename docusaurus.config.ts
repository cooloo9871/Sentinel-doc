import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const config: Config = {
  title: 'K8s Sentinel',
  tagline: '以 Cilium 與 Tetragon 打造的 Kubernetes 安全管理平台：執行期防護、網路策略、准入控制與事件應變',
  favicon: 'img/favicon.svg',

  future: {
    v4: true,
  },

  // GitHub Pages（Organization site）：https://sentineldoc.github.io
  url: 'https://sentineldoc.github.io',
  baseUrl: '/',
  organizationName: 'sentineldoc',
  projectName: 'sentineldoc.github.io',
  deploymentBranch: 'main',
  trailingSlash: false,

  onBrokenLinks: 'throw',
  onBrokenMarkdownLinks: 'warn',

  i18n: {
    defaultLocale: 'zh-TW',
    locales: ['zh-TW', 'en'],
    localeConfigs: {
      'zh-TW': { label: '繁體中文' },
      en: { label: 'English' },
    },
  },

  markdown: {
    mermaid: true,
  },

  themes: ['@docusaurus/theme-mermaid'],

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          routeBasePath: '/',
          exclude: ['**/superpowers/**'],
          // 每個中間版本號一個文件版本。docs/ 是最新版本，舊版本在 versioned_docs/。
          // 出新的中間版本時：npm run docusaurus docs:version <目前版本>，再把下方 current 的 label 改成新版本。
          lastVersion: 'current',
          versions: {
            current: {label: 'v0.100'},
            '0.99': {label: 'v0.99', path: 'v0.99', banner: 'none'},
            '0.98': {label: 'v0.98', path: 'v0.98', banner: 'none'},
            '0.97': {label: 'v0.97', path: 'v0.97', banner: 'none'},
            '0.96': {label: 'v0.96', path: 'v0.96', banner: 'none'},
            '0.95': {label: 'v0.95', path: 'v0.95', banner: 'none'},
            '0.94': {label: 'v0.94', path: 'v0.94', banner: 'none'},
            '0.93': {label: 'v0.93', path: 'v0.93', banner: 'none'},
            '0.92': {label: 'v0.92', path: 'v0.92', banner: 'none'},
            '0.91': {label: 'v0.91', path: 'v0.91', banner: 'none'},
            '0.90': {label: 'v0.90', path: 'v0.90', banner: 'none'},
            '0.89': {label: 'v0.89', path: 'v0.89', banner: 'none'},
            '0.88': {label: 'v0.88', path: 'v0.88', banner: 'none'},
            '0.87': {label: 'v0.87', path: 'v0.87', banner: 'none'},
            '0.86': {label: 'v0.86', path: 'v0.86', banner: 'none'},
            '0.85': {label: 'v0.85', path: 'v0.85', banner: 'none'},
            '0.84': {label: 'v0.84', path: 'v0.84', banner: 'none'},
            '0.83': {label: 'v0.83', path: 'v0.83', banner: 'none'},
            '0.82': {label: 'v0.82', path: 'v0.82', banner: 'none'},
            '0.81': {label: 'v0.81', path: 'v0.81', banner: 'none'},
          },
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: 'img/sentinel-social-card.png',
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: 'K8s Sentinel',
      logo: {
        alt: 'K8s Sentinel',
        src: 'img/sentinel-icon.svg',
        srcDark: 'img/sentinel-icon-dark.svg',
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'sentinelSidebar',
          position: 'left',
          label: '文件',
        },
        {
          type: 'docsVersionDropdown',
          position: 'right',
        },
        {
          type: 'localeDropdown',
          position: 'right',
        },
        {
          href: 'https://github.com/cooloo9871/K8s_Sentinel',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: '文件',
          items: [
            {label: '快速開始', to: '/'},
            {label: '安裝與部署', to: '/installation/'},
            {label: '功能操作教學', to: '/features/dashboard'},
          ],
        },
        {
          title: '相關連結',
          items: [
            {label: 'GitHub', href: 'https://github.com/cooloo9871/K8s_Sentinel'},
            {label: 'Cilium Tetragon', href: 'https://tetragon.io/'},
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} K8s Sentinel. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['bash', 'yaml', 'typescript', 'go'],
    },
    mermaid: {
      theme: {light: 'default', dark: 'dark'},
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
