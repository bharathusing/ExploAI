export const SITE_NAME = 'ExploAI';
export const REPO_URL = 'https://github.com/bharathusing/ExploAI';

/** "Edit on GitHub" link for a content file. */
export const editUrl = (collection: 'tools' | 'cards' | 'free' | 'battles', id: string) =>
  `${REPO_URL}/edit/main/content/${collection}/${id}.json`;

/** Cards published within this many days of the build count as "new" and make planets glow. */
export const NEW_WINDOW_DAYS = 30;

export const NAV = [
  { href: '/feed', label: "What's new", short: 'New', keys: 'G F' },
  { href: '/map', label: 'Explore', short: 'Explore', keys: 'G M' },
  { href: '/free', label: 'Free tools', short: 'Free', keys: 'G R' },
  { href: '/battles', label: 'Compare', short: 'Compare', keys: 'G B' },
  { href: '/terminal', label: 'Terminal', short: 'Term', keys: '`', devOnly: true },
] as const;
