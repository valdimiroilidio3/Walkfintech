import { CardStudioWorkspace } from "@/components/app/cards/studio/CardStudioWorkspace";

export const dynamic = "force-dynamic";

export default async function PersonalizarCartaoPage({
  params,
}: {
  params: Promise<{ cardId: string }>;
}) {
  const { cardId } = await params;
  return <CardStudioWorkspace cardId={cardId} />;
}
