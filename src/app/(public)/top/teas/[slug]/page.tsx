import { notFound, permanentRedirect } from 'next/navigation';

import { retiredTeaListHref } from '../../retired-tea-list';

export default async function RetiredTeaListPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const target = await retiredTeaListHref((await params).slug);
  if (!target) notFound();
  permanentRedirect(target);
}
