import DashboardView from "@/components/DashboardView";

export default async function ManageRecordPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DashboardView initialTargetId={id} />;
}
