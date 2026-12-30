import { OG_CONTENT_TYPE, OG_SIZE, renderSiteImage } from '@/features/share';
import { SITE_TAGLINE } from '@/lib/constants/site';

export const alt = `Matchoji: ${SITE_TAGLINE}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderSiteImage();
}
