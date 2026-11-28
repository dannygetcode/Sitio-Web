import type { Metadata } from 'next';
import { MarcoAdmin } from './marco';

export const metadata: Metadata = { title: { default: 'Panel', template: '%s · Panel · Lanas de Sali' }, robots: { index: false } };

export default function LayoutAdmin({ children }: LayoutProps<'/admin'>) {
  return <MarcoAdmin>{children}</MarcoAdmin>;
}
