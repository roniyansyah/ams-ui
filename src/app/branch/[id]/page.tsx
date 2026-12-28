import BranchPublicPage from '@/components/branch/BranchPublicPage';

export default async function BranchRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BranchPublicPage branchId={id} />;
}
