import {
  siBilibili, siBluesky, siInstagram, siItchdotio, siProducthunt, siReddit, siSteam,
  siTiktok, siV2ex, siX, siXiaohongshu, siYcombinator, siYoutube,
} from 'simple-icons';

// Brand icons from Simple Icons (CC0).
const ICONS: Record<string, { path: string; hex: string }> = {
  bilibili: siBilibili, bluesky: siBluesky, instagram: siInstagram, itchdotio: siItchdotio,
  producthunt: siProducthunt, reddit: siReddit, steam: siSteam, tiktok: siTiktok, v2ex: siV2ex,
  x: siX, xiaohongshu: siXiaohongshu, ycombinator: siYcombinator, youtube: siYoutube,
};

export function iconPath(slug: string): string {
  return ICONS[slug]?.path ?? '';
}

export function iconSvg(slug: string, cls = 'icon'): string {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPath(slug)}"/></svg>`;
}
