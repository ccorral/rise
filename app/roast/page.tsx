import { notFound } from 'next/navigation';
import { getBeanById } from '@/lib/beans/profiles';
import { RoastScreen } from '@/components/RoastScreen';

interface Props {
  searchParams: Promise<{ bean?: string }>;
}

export default async function RoastPage({ searchParams }: Props) {
  const { bean: beanId } = await searchParams;
  if (!beanId) notFound();

  const bean = getBeanById(beanId);
  if (!bean) notFound();

  return <RoastScreen bean={bean} />;
}
