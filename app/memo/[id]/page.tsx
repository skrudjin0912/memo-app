import { Suspense } from "react";
import { MemoDetail } from "@/components/MemoDetail";

async function MemoContent({
  params,
}: {
  params: PageProps<"/memo/[id]">["params"];
}) {
  const { id } = await params;
  return <MemoDetail id={id} />;
}

export default function MemoPage({ params }: PageProps<"/memo/[id]">) {
  return (
    <Suspense fallback={null}>
      <MemoContent params={params} />
    </Suspense>
  );
}
