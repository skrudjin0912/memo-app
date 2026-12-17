"use client";

import { useState } from "react";
import Link from "next/link";
import { Chip } from "./Chip";
import { Icon } from "./Icon";
import {
  COLOR_STYLE,
  formatFullDate,
  type Category,
  type Memo,
} from "@/lib/memos";
import { useAllMemos, useHydrated, useMemosLoaded } from "@/lib/saved-memos";

type Filter = "전체" | Category;

const FILTERS: Filter[] = ["전체", "업무", "개인", "아이디어"];

function CardHeader({
  title,
  pin = false,
  action = false,
}: {
  title: string;
  pin?: boolean;
  action?: boolean;
}) {
  return (
    <div className="flex h-10 items-center gap-space-4 pb-space-4 pl-space-20 pr-space-16 pt-space-12">
      {pin && <Icon name="pin" className="size-4 text-primary" />}
      <h2 className="flex-1 text-label-md text-text-primary">{title}</h2>
      {action && (
        <button
          type="button"
          className="flex items-center gap-space-4 text-caption-md text-text-muted"
        >
          전체 보기
          <Icon name="chevron-right" className="size-4" />
        </button>
      )}
    </div>
  );
}

function MemoItem({ memo }: { memo: Memo }) {
  return (
    <Link
      href={`/memo/${memo.id}`}
      className="flex h-[72px] w-full items-center gap-space-16 px-space-20 py-space-12"
    >
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-sm ${COLOR_STYLE[memo.color]}`}
      >
        <Icon name="note" className="size-[22px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-space-4">
        <span className="truncate text-title-md text-text-primary">
          {memo.title}
        </span>
        <span className="truncate text-body-sm text-text-secondary">
          {memo.preview}
        </span>
      </span>
      <span className="shrink-0 text-caption-sm text-text-muted">
        {memo.date}
      </span>
    </Link>
  );
}

function MemoCard({
  header,
  memos,
}: {
  header: React.ReactNode;
  memos: Memo[];
}) {
  if (memos.length === 0) return null;
  return (
    <section className="flex flex-col overflow-hidden rounded-xl bg-surface-card pb-space-8">
      {header}
      {memos.map((memo) => (
        <MemoItem key={memo.id} memo={memo} />
      ))}
    </section>
  );
}

export function MemoHome() {
  const [filter, setFilter] = useState<Filter>("전체");
  const hydrated = useHydrated();
  const loaded = useMemosLoaded();

  const all = useAllMemos();
  const visible = all.filter((m) => filter === "전체" || m.category === filter);
  const pinned = visible.filter((m) => m.pinned);
  const recent = visible.filter((m) => !m.pinned);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col px-space-16 pt-space-48">
      <header className="flex flex-col gap-space-8">
        <p className="min-h-[22px] text-caption-md text-text-secondary">
          {hydrated ? formatFullDate(new Date()) : ""}
        </p>
        <h1 className="text-heading-xl text-text-primary">
          주요 메모
          <br />
          <span className="text-primary">{loaded ? all.length : "-"}개</span>가
          있어요
        </h1>
        <div className="flex gap-space-8 overflow-x-auto pt-space-8">
          {FILTERS.map((f) => (
            <Chip
              key={f}
              label={f}
              selected={filter === f}
              onClick={() => setFilter(f)}
            />
          ))}
        </div>
      </header>

      <main className="mt-space-24 flex flex-1 flex-col gap-space-16">
        <MemoCard
          header={<CardHeader title="고정한 메모" pin />}
          memos={pinned}
        />
        <MemoCard
          header={<CardHeader title="최근 메모" action />}
          memos={recent}
        />
      </main>

      <footer className="sticky bottom-0 bg-surface-page pb-space-34 pt-space-24">
        <Link
          href="/write"
          className="flex h-14 w-full items-center justify-center gap-space-8 rounded-md bg-primary px-space-24 text-button-md text-text-on-primary"
        >
          <Icon name="plus" className="size-5" />새 메모 쓰기
        </Link>
      </footer>
    </div>
  );
}
