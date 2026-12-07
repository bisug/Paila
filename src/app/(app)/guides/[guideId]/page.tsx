import { guides } from "@/lib/data/guides";
import { GuideProfileClient } from "./GuideProfileClient";

export function generateStaticParams() {
  return guides.map((guide) => ({ guideId: guide.id }));
}

export default async function GuideProfilePage({
  params,
}: {
  params: Promise<{ guideId: string }>;
}) {
  const { guideId } = await params;
  return <GuideProfileClient guideId={guideId} />;
}
