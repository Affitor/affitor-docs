import type { Metadata } from 'next';
import { NotFoundBody } from '@/components/not-found-body';

export const metadata: Metadata = { title: { absolute: 'Page not found · Affitor' } };

import { DocsShell } from '@/components/docs-shell';

export default function DocsNotFound() {
  return <DocsShell url=""><NotFoundBody /></DocsShell>;
}
