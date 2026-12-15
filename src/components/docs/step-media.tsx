import meta from '../../../content/docs-v2/meta.json';
import { Viewer } from './viewer';
const { media } = meta;

export function StepMedia({ name, alt }: { name: keyof typeof media; alt: string }) {
  const names: (keyof typeof media)[] = name === 'menu' ? ['menu', 'dialog', 'restore'] : [name];
  const steps = names.map(key => ({
    ...media[key], key, alt: key === name ? alt : media[key].alt,
  }));
  return <Viewer steps={steps} />;
}
