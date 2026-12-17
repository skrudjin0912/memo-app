import { Suspense } from "react";
import { MemoWrite } from "@/components/MemoWrite";

async function EditContent({
  params,
}: {
  params: PageProps<"/memo/[id]/edit">["params"];
}) {
  const { id } = await params;
  // 메모가 바뀌면 입력 중이던 상태가 남지 않도록 id를 key로 쓴다
  return <MemoWrite key={id} editId={id} />;
}

export default function EditPage({ params }: PageProps<"/memo/[id]/edit">) {
  return (
    <Suspense fallback={null}>
      <EditContent params={params} />
    </Suspense>
  );
}
