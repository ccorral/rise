import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DrillPlayer } from '@/components/drills/DrillPlayer';
import { PageSlide } from '@/components/drills/PageSlide';
import { DRILLS, drillById } from '@/lib/drills/catalog';

export const dynamicParams = false;

export function generateStaticParams() {
  return DRILLS.map((d) => ({ id: d.id }));
}

export async function generateMetadata(props: PageProps<'/drills/[id]'>): Promise<Metadata> {
  const { id } = await props.params;
  const drill = drillById(id);
  return drill ? { title: `${drill.title} | Test Batch`, description: drill.summary } : {};
}

export default async function DrillPage(props: PageProps<'/drills/[id]'>) {
  const { id } = await props.params;
  if (!drillById(id)) notFound();
  // Only the id crosses to the client: the drill's roast setups are functions.
  return <PageSlide><DrillPlayer id={id} /></PageSlide>;
}
