import { HomePreview } from '@/components/drills/HomePreview';

// Temporary: layout options for the home screen. Not linked from anywhere.
export default async function Preview(props: PageProps<'/preview/[variant]'>) {
  const { variant } = await props.params;
  return <HomePreview variant={variant} />;
}
