import { existsSync } from 'node:fs';
import { imageSizeFromFile } from 'image-size/fromFile';
import { join } from 'node:path';
import { Demo, ZoomImage } from './viewer';

/** "/a/shot.png" + "dark" -> "/a/shot-dark.png" */
function variant(src: string, suffix: string) {
  const dot = src.lastIndexOf('.');
  return `${src.slice(0, dot)}-${suffix}${src.slice(dot)}`;
}

const inPublic = (path: string) => existsSync(join(process.cwd(), 'public', path));
const THEMES = ['light', 'dark'] as const;

// Reserve the original aspect ratio before lazy images load, including on a date jump.
async function dimensions(src: string) {
  if (!inPublic(src)) return {};
  const { width, height } = await imageSizeFromFile(join(process.cwd(), 'public', src));
  return { width, height };
}

export async function Still({ src, alt, themed = false }: { src: string; alt: string; themed?: boolean }) {
  const sources = themed ? THEMES : [null];
  return (
    <ZoomImage alt={alt}>
      {await Promise.all(sources.map(async theme => {
        const desktop = theme ? variant(src, theme) : src;
        const phone = theme && variant(src, `phone-${theme}`);
        return (
          <picture key={desktop} className={theme ? `cl-${theme}` : undefined}>
            {phone && inPublic(phone) && (
              <source media="(max-width: 640px)" srcSet={phone} {...await dimensions(phone)} />
            )}
            <img src={desktop} {...await dimensions(desktop)} alt={alt} loading="lazy" decoding="async" />
          </picture>
        );
      }))}
    </ZoomImage>
  );
}

/**
 * <Media src="/docs/changelog/<slug>/shot.png" alt="..." /> in a changelog entry.
 * Picks shot-light / shot-dark with the site theme. A .mp4 plays as a silent loop with its
 * shot-<theme>.poster.png. An optional shot-phone-<theme>.png replaces the desktop shot at
 * 640 px and below. Entry pages are static, so the phone check runs at build time.
 */
export function Media({ src, alt, caption, todo }: { src?: string; alt?: string; caption?: string; todo?: string }) {
  if (todo) throw new Error(`Changelog media placeholder left in an entry: ${todo}`);
  if (!src?.startsWith('/')) throw new Error(`<Media> src must be a /docs/changelog/... path, got ${src}`);
  if (!alt) throw new Error(`<Media src="${src}"> needs alt text`);

  const video = src.endsWith('.mp4');
  return (
    <figure className="cl-media">
      {video ? (
        THEMES.map((theme) => <Demo key={theme} theme={theme} src={variant(src, theme)} alt={alt} />)
      ) : (
        <Still src={src} alt={alt} themed />
      )}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
