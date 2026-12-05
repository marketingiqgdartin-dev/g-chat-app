export type Palette = {
  bg: string;
  header: string;
  headerText: string;
  headerMuted: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
  fab: string;
  outgoing: string;
  outgoingText: string;
  incoming: string;
  incomingText: string;
  chatBg: string;
  border: string;
  input: string;
  tabBar: string;
  tick: string;
  tickRead: string;
  danger: string;
  overlay: string;
  chip: string;
  quote: string;
  search: string;
  wallpaperDot: string;
  system: string;
  shadow: string;
};

export const lightPalette: Palette = {
  bg: '#FFFFFF',
  header: '#008069',
  headerText: '#FFFFFF',
  headerMuted: 'rgba(255,255,255,0.78)',
  surface: '#FFFFFF',
  text: '#111B21',
  muted: '#667781',
  accent: '#008069',
  accentSoft: '#E7F6F1',
  fab: '#00A884',
  outgoing: '#D9FDD3',
  outgoingText: '#111B21',
  incoming: '#FFFFFF',
  incomingText: '#111B21',
  chatBg: '#EFE7DE',
  border: '#E9EDEF',
  input: '#FFFFFF',
  tabBar: '#F6F6F6',
  tick: '#667781',
  tickRead: '#53BDEB',
  danger: '#E11D48',
  overlay: 'rgba(11,20,26,0.45)',
  chip: 'rgba(255,255,255,0.92)',
  quote: 'rgba(0,0,0,0.05)',
  search: '#F0F2F5',
  wallpaperDot: 'rgba(17,27,33,0.045)',
  system: 'rgba(255,255,255,0.86)',
  shadow: 'rgba(11,20,26,0.16)',
};

export const darkPalette: Palette = {
  bg: '#0B141A',
  header: '#1F2C34',
  headerText: '#E9EDEF',
  headerMuted: '#8696A0',
  surface: '#111B21',
  text: '#E9EDEF',
  muted: '#8696A0',
  accent: '#00A884',
  accentSoft: '#10352E',
  fab: '#00A884',
  outgoing: '#005C4B',
  outgoingText: '#E9EDEF',
  incoming: '#202C33',
  incomingText: '#E9EDEF',
  chatBg: '#0B141A',
  border: '#2A3942',
  input: '#2A3942',
  tabBar: '#1F2C34',
  tick: '#8696A0',
  tickRead: '#53BDEB',
  danger: '#F15C6D',
  overlay: 'rgba(0,0,0,0.62)',
  chip: '#1F2C34',
  quote: 'rgba(255,255,255,0.06)',
  search: '#202C33',
  wallpaperDot: 'rgba(233,237,239,0.035)',
  system: 'rgba(32,44,51,0.92)',
  shadow: 'rgba(0,0,0,0.45)',
};

export const NAME_COLORS = ['#1FA855', '#E07A3D', '#53BDEB', '#C58AF9', '#FF6B81', '#F0B429', '#00A884'];

export function nameColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash + char.charCodeAt(0)) % NAME_COLORS.length;
  return NAME_COLORS[hash];
}
