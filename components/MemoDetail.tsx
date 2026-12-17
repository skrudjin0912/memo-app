"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";
import {
  COLOR_STYLE,
  getBody,
  type Block,
  type Memo,
  type Part,
} from "@/lib/memos";
import {
  deleteMemo,
  setPinned,
  useMemoById,
  useMemosLoaded,
} from "@/lib/saved-memos";

function IconButton({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="flex size-10 items-center justify-center rounded-sm text-text-primary"
    >
      {children}
    </button>
  );
}

function Parts({ parts }: { parts: Part[] }) {
  return parts.map((part, i) =>
    typeof part === "string" ? (
      part
    ) : (
      <strong key={i} className="font-bold">
        {part.bold}
      </strong>
    ),
  );
}

function BodyBlock({ block }: { block: Block }) {
  switch (block.type) {
    case "h2":
      return <h2 className="text-title-lg text-text-primary">{block.text}</h2>;
    case "h3":
      return <h3 className="text-title-md text-text-primary">{block.text}</h3>;
    case "p":
      return (
        <p className="text-body-md text-text-secondary">
          <Parts parts={block.parts} />
        </p>
      );
    case "li":
      return (
        <p className="flex gap-space-8 text-body-md text-text-secondary">
          <span aria-hidden="true">•</span>
          <span className="flex-1">
            <Parts parts={block.parts} />
          </span>
        </p>
      );
  }
}

function DetailView({ memo }: { memo: Memo }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const editHref = `/memo/${memo.id}/edit`;

  const remove = () => {
    deleteMemo(memo.id);
    router.replace("/");
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col px-space-16 pt-space-48">
      <nav className="flex items-center justify-between">
        <Link
          href="/"
          aria-label="뒤로가기"
          className="flex size-10 items-center justify-center rounded-sm text-text-primary"
        >
          <Icon name="chevron-left" className="size-6" />
        </Link>
        <div className="flex gap-space-4">
          <button
            type="button"
            aria-label={memo.pinned ? "고정 해제" : "고정"}
            aria-pressed={memo.pinned}
            onClick={() => setPinned(memo.id, !memo.pinned)}
            className={`flex size-10 items-center justify-center rounded-sm ${
              memo.pinned ? "bg-label-blue-soft text-primary" : "text-text-primary"
            }`}
          >
            <Icon name="pin" className="size-6" />
          </button>
          <IconButton label="공유">
            <Icon name="share" className="size-6" />
          </IconButton>
          <div className="relative">
            <button
              type="button"
              aria-label="더보기"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
              className="flex size-10 items-center justify-center rounded-sm text-text-primary"
            >
              <Icon name="more" className="size-6" />
            </button>
            {menuOpen && (
              <>
                <button
                  type="button"
                  aria-label="메뉴 닫기"
                  tabIndex={-1}
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-10 cursor-default"
                />
                <div
                  role="menu"
                  className="absolute right-0 top-full z-20 mt-space-4 flex w-36 flex-col overflow-hidden rounded-md border border-border-default bg-surface-card py-space-4"
                >
                  <Link
                    role="menuitem"
                    href={editHref}
                    onClick={() => setMenuOpen(false)}
                    className="px-space-16 py-space-12 text-label-md text-text-primary"
                  >
                    수정
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirming(true);
                    }}
                    className="px-space-16 py-space-12 text-left text-label-md text-label-pink"
                  >
                    삭제
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className="mt-space-16 flex-1">
        <article className="flex flex-col gap-space-12 rounded-xl bg-surface-card px-space-20 pb-space-24 pt-space-20">
          <div className="flex items-center gap-space-8">
            <span
              className={`flex h-[26px] items-center rounded-full px-space-8 text-caption-sm ${COLOR_STYLE[memo.color]}`}
            >
              {memo.category}
            </span>
            <span className="text-caption-sm text-text-muted">
              {memo.fullDate}
            </span>
          </div>
          <h1 className="text-heading-lg text-text-primary">{memo.title}</h1>
          <hr className="border-t border-border-default" />
          <div className="flex flex-col gap-space-8">
            {getBody(memo).map((block, i) => (
              <BodyBlock key={i} block={block} />
            ))}
          </div>
        </article>
      </main>

      <footer className="sticky bottom-0 bg-surface-page pb-space-34 pt-space-24">
        <Link
          href={editHref}
          className="flex h-14 w-full items-center justify-center rounded-md bg-primary px-space-24 text-button-md text-text-on-primary"
        >
          수정하기
        </Link>
      </footer>

      {confirming && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-title"
          className="fixed inset-0 z-30 flex items-center justify-center bg-text-primary/40 px-space-24"
        >
          <div className="flex w-full max-w-[342px] flex-col gap-space-20 rounded-xl bg-surface-card p-space-24">
            <div className="flex flex-col gap-space-8">
              <h2 id="delete-title" className="text-title-lg text-text-primary">
                이 메모를 삭제할까요?
              </h2>
              <p className="text-body-sm text-text-secondary">
                삭제한 메모는 되돌릴 수 없어요.
              </p>
            </div>
            <div className="flex gap-space-8">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="flex h-12 flex-1 items-center justify-center rounded-md bg-surface-page text-label-md text-text-secondary"
              >
                취소
              </button>
              <button
                type="button"
                onClick={remove}
                className="flex h-12 flex-1 items-center justify-center rounded-md bg-label-pink text-label-md text-text-on-primary"
              >
                삭제
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col items-center justify-center gap-space-16 px-space-16">
      <p className="text-title-md text-text-primary">메모를 찾을 수 없어요</p>
      <Link href="/" className="text-label-md text-primary">
        홈으로 돌아가기
      </Link>
    </div>
  );
}

/** Supabase에 저장한 메모를 찾아 보여 준다 */
export function MemoDetail({ id }: { id: string }) {
  const loaded = useMemosLoaded();
  const memo = useMemoById(id);
  if (memo) return <DetailView memo={memo} />;
  return loaded ? <NotFound /> : null;
}
