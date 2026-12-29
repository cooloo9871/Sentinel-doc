import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  sentinelSidebar: [
    {
      type: 'category',
      label: '開始使用',
      collapsed: false,
      items: ['intro', 'architecture'],
    },
    {
      type: 'category',
      label: '安裝與部署',
      collapsed: false,
      items: [
        'prerequisites',
        'installation/cilium-install',
        'installation/tetragon-install',
        'installation/index',
        'installation/job-install',
        'installation/script-install',
        'installation/offline-install',
        'installation/openshift',
        'installation/without-cilium',
        'installation/trivy-operator',
        'installation/trivy-network',
        'installation/persistent-storage',
        'login',
        'login-reference',
        'limits-reference',
        'installation/audit-webhook',
      ],
    },
    {
      type: 'category',
      label: '功能操作教學',
      collapsed: false,
      items: [
        'features/dashboard',
        'features/network-topology',
        'features/network-topology-reference',
        'features/network-topology-concepts',
        {
          type: 'category',
          label: 'Tracing Policy',
          collapsed: false,
          items: [
            'features/tracing-policy',
            'features/form-editor',
            'features/yaml-editor',
            'features/execution-mode',
            'features/image-lockdown',
            'features/behavior-discovery',
            'features/protected-workload-changes',
          ],
        },
        {
          type: 'category',
          label: 'Admission Policy',
          collapsed: false,
          items: [
            'features/admission-policy',
            'features/vulnerability-admission',
          ],
        },
        {
          type: 'category',
          label: 'Network Policy',
          collapsed: false,
          items: [
            'features/network-policy',
          ],
        },
        'features/templates',
        {
          type: 'category',
          label: 'Quarantine',
          collapsed: false,
          items: [
            'features/quarantine',
          ],
        },
        {
          type: 'category',
          label: '弱點掃描',
          collapsed: false,
          items: [
            'features/vulnerabilities',
            'features/registry-scanning',
          ],
        },
        {
          type: 'category',
          label: '通知與事件',
          collapsed: false,
          items: [
            'features/notifications',
            'features/admission-events',
          ],
        },
        {
          type: 'category',
          label: '叢集資訊',
          collapsed: false,
          items: [
            'features/namespace-view',
          ],
        },
        {
          type: 'category',
          label: '系統設定',
          collapsed: false,
          items: [
            'features/users',
            'features/users-reference',
            'features/roles-manage',
            'features/roles',
            'features/namespace-access',
            {
              type: 'category',
              label: 'Active Directory',
              collapsed: false,
              items: [
                'features/active-directory',
                'features/active-directory-access',
                'features/active-directory-troubleshooting',
                'features/active-directory-reference',
                'features/active-directory-concepts',
              ],
            },
            {
              type: 'category',
              label: 'LDAP',
              collapsed: false,
              items: [
                'features/ldap',
                'features/ldap-access',
                'features/ldap-troubleshooting',
                'features/ldap-reference',
                'features/ldap-concepts',
              ],
            },
            'features/audit-log',
            'features/audit-log-syslog-reference',
            'features/alerts',
            'features/alerts-reference',
            'features/syslog',
            'features/syslog-reference',
            'features/event-retention',
            'features/event-retention-reference',
            'features/internal-networks',
            'features/internal-networks-reference',
          ],
        },
      ],
    },
    'uninstall',
    'troubleshooting',
  ],
};

export default sidebars;
