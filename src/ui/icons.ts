import {
  siBilibili, siBluesky, siFacebook, siInstagram, siItchdotio, siProducthunt, siReddit, siSteam,
  siTiktok, siV2ex, siX, siXiaohongshu, siYcombinator, siYoutube,
} from 'simple-icons';

// Brand icons from Simple Icons (CC0).
const ICONS: Record<string, { path: string; hex: string }> = {
  bilibili: siBilibili, bluesky: siBluesky, facebook: siFacebook,
  // LinkedIn is not in Simple Icons: a neutral briefcase instead of its logo.
  linkedin: { hex: '0A66C2', path: 'M9 3a2 2 0 0 0-2 2v1H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3V5a2 2 0 0 0-2-2H9zm0 2h6v1H9V5zm-5 3h16v4h-7v-1h-2v1H4V8zm0 6h7v1h2v-1h7v5H4v-5z' }, instagram: siInstagram, itchdotio: siItchdotio,
  producthunt: siProducthunt, reddit: siReddit, steam: siSteam, tiktok: siTiktok, v2ex: siV2ex,
  x: siX, xiaohongshu: siXiaohongshu, ycombinator: siYcombinator, youtube: siYoutube,
};

export function iconPath(slug: string): string {
  return ICONS[slug]?.path ?? '';
}

export function iconSvg(slug: string, cls = 'icon'): string {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPath(slug)}"/></svg>`;
}
