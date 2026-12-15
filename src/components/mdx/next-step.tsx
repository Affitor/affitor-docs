export function NextStep({ title, href }: { title: string; href: string; description?: string; ctaLabel?: string }) {
  return <p><a href={href}>{title}</a></p>;
}
