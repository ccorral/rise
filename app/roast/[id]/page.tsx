import { notFound } from 'next/navigation';
import Link from 'next/link';
import { PostRoastSummary } from '@/components/PostRoastSummary';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function PostRoastPage({ params }: Props) {
  const { id } = await params;
  if (!id) notFound();

  return <PostRoastSummary roastId={id} />;
}
