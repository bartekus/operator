export type CreationOption = {
  id: string;
  label: string;
  icon: string;
  path: string;
};

export const CREATION_OPTIONS: CreationOption[] = [
  {
    id: 'github-repo',
    label: 'GitHub Repository',
    icon: 'github',
    path: '/new/repo',
  },
  {
    id: 'database',
    label: 'Database',
    icon: 'database',
    path: '/new/database',
  },
  {
    id: 'template',
    label: 'Template',
    icon: 'layers',
    path: '/new/template',
  },
  {
    id: 'docker',
    label: 'Docker Image',
    icon: 'container',
    path: '/new/docker',
  },
  {
    id: 'function',
    label: 'Function',
    icon: 'code',
    path: '/new/function',
  },
  {
    id: 'bucket',
    label: 'Bucket',
    icon: 'archive',
    path: '/new/bucket',
  },
  {
    id: 'empty',
    label: 'Empty Project',
    icon: 'folder',
    path: '/new/empty',
  },
];
