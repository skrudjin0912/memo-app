"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Chip } from "./Chip";
import { Icon } from "./Icon";
import { blocksToHtml, domToBlocks } from "@/lib/editor";
import { getBody, type Category, type Memo, type MemoColor } from "@/lib/memos";
import {
  clearDraft,
  loadDraft,
  saveDraft,
  upsertSavedMemo,
  useHydrated,
  useMemoById,
  useMemosLoaded,
} from "@/lib/saved-memos";

const CATEGORIES: Category[] = ["업무", "개인", "아이디어"];

const COLORS: { value: MemoColor; label: string; dot: string }[] = [
  { value: "blue", label: "파랑", dot: "bg-label-blue" },
  { value: "green", label: "초록", dot: "bg-label-green" },
  { value: "orange", label: "주황", dot: "bg-label-orange" },
  { value: "pink", label: "분홍", dot: "bg-label-pink" },
];

type Active = { bold: boolean; block: string; list: boolean };

function FormatButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      // 눌러도 편집 영역의 선택이 풀리지 않게 한다
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-9 items-center justify-center rounded-sm px-space-12 text-label-md ${
        active ? "bg-label-blue-soft text-primary" : "text-text-secondary"
      }`}
    >
      {label}
    </button>
  );
}

function WriteForm({ editing }: { editing: Memo | null }) {
  const router = useRouter();
  const editorRef = useRef<HTMLDivElement>(null);

  // 이전에 쓰던 글이 있으면 이어서 쓴다 (화면이 붙은 뒤에만 그려지므로 안전하다)
  const [draft] = useState(() =>
    editing
      ? {
          title: editing.title,
          category: editing.category,
          color: editing.color,
          blocks: getBody(editing),
        }
      : loadDraft(),
  );
  const [title, setTitle] = useState(draft?.title ?? "");
  const [category, setCategory] = useState<Category>(draft?.category ?? "업무");
  const [color, setColor] = useState<MemoColor>(draft?.color ?? "blue");
  const [empty, setEmpty] = useState(!draft || draft.blocks.length === 0);
  const [edits, setEdits] = useState(0);
  const [draftSaved, setDraftSaved] = useState(!editing && draft !== null);
  const [active, setActive] = useState<Active>({
    bold: false,
    block: "p",
    list: false,
  });

  // 편집 영역 초기화
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.innerHTML = draft ? blocksToHtml(draft.blocks) : "";
    document.execCommand("defaultParagraphSeparator", false, "p");
  }, [draft]);

  // 커서가 있는 글자의 서식을 툴바에 표시
  useEffect(() => {
    const update = () => {
      const editor = editorRef.current;
      const sel = document.getSelection();
      if (!editor || !sel?.anchorNode || !editor.contains(sel.anchorNode)) return;
      setActive({
        bold: document.queryCommandState("bold"),
        block: String(document.queryCommandValue("formatBlock")).toLowerCase(),
        list: document.queryCommandState("insertUnorderedList"),
      });
    };
    document.addEventListener("selectionchange", update);
    return () => document.removeEventListener("selectionchange", update);
  }, []);

  // 쓰는 동안 임시 저장 (자동 저장됨)
  useEffect(() => {
    if (editing || edits === 0) return;
    const timer = setTimeout(() => {
      const editor = editorRef.current;
      if (!editor) return;
      const blocks = domToBlocks(editor);
      if (title.trim() === "" && blocks.length === 0) {
        clearDraft();
        setDraftSaved(false);
      } else {
        saveDraft({ title, category, color, blocks });
        setDraftSaved(true);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [editing, edits, title, category, color]);

  const onEditorChange = () => {
    const editor = editorRef.current;
    if (!editor) return;
    setEmpty(domToBlocks(editor).length === 0);
    setEdits((n) => n + 1);
  };

  const exec = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    onEditorChange();
  };

  const canSave = title.trim() !== "" || !empty;

  const save = () => {
    const editor = editorRef.current;
    if (!editor || !canSave) return;
    upsertSavedMemo({
      id: editing?.id ?? crypto.randomUUID(),
      title: title.trim() || "제목 없음",
      category,
      color,
      blocks: domToBlocks(editor),
      // 고친 메모는 처음 쓴 시각을 그대로 둔다
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    });
    if (editing) {
      router.replace(`/memo/${editing.id}`);
    } else {
      clearDraft();
      router.push("/");
    }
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
        <p className="min-h-[18px] text-caption-sm text-text-muted">
          {draftSaved ? "자동 저장됨" : ""}
        </p>
      </nav>

      <main className="mt-space-16 flex flex-1 flex-col gap-space-12">
        <label className="flex flex-col gap-space-4 rounded-lg bg-surface-card px-space-20 py-space-16 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary">
          <span className="text-caption-sm text-text-muted">제목</span>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setEdits((n) => n + 1);
            }}
            placeholder="제목을 입력하세요"
            className="bg-transparent text-title-md text-text-primary outline-none placeholder:text-text-muted"
          />
        </label>

        <div className="flex flex-col gap-space-12 px-space-8 py-space-4">
          <div className="flex items-center gap-space-8">
            <span className="text-caption-sm text-text-muted">분류</span>
            {CATEGORIES.map((c) => (
              <Chip
                key={c}
                label={c}
                selected={category === c}
                onClick={() => {
                  setCategory(c);
                  setEdits((n) => n + 1);
                }}
              />
            ))}
          </div>
          <div
            role="radiogroup"
            aria-label="색 라벨"
            className="flex items-center gap-space-8"
          >
            <span className="text-caption-sm text-text-muted">색</span>
            {COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={color === c.value}
                aria-label={c.label}
                onClick={() => {
                  setColor(c.value);
                  setEdits((n) => n + 1);
                }}
                className={`flex size-8 items-center justify-center rounded-full border-2 ${
                  color === c.value ? "border-primary" : "border-transparent"
                }`}
              >
                <span className={`size-[22px] rounded-full ${c.dot}`} />
              </button>
            ))}
          </div>
        </div>

        <section className="flex flex-col overflow-hidden rounded-lg bg-surface-card focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary">
          <div className="flex h-[52px] items-center gap-space-4 px-space-12">
            <FormatButton
              label="B"
              active={active.bold}
              onClick={() => exec("bold")}
            />
            <FormatButton
              label="제목"
              active={active.block === "h2"}
              onClick={() => exec("formatBlock", active.block === "h2" ? "p" : "h2")}
            />
            <FormatButton
              label="소제목"
              active={active.block === "h3"}
              onClick={() => exec("formatBlock", active.block === "h3" ? "p" : "h3")}
            />
            <FormatButton
              label="목록"
              active={active.list}
              onClick={() => exec("insertUnorderedList")}
            />
          </div>
          <hr className="border-t border-border-default" />
          <div className="relative px-space-20 py-space-16">
            {empty && (
              <p
                aria-hidden="true"
                className="pointer-events-none absolute text-body-md text-text-muted"
              >
                내용을 입력하세요
              </p>
            )}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="본문"
              onInput={onEditorChange}
              onPaste={(e) => {
                // 서식 없는 글자만 붙여 넣는다
                e.preventDefault();
                document.execCommand(
                  "insertText",
                  false,
                  e.clipboardData.getData("text/plain"),
                );
              }}
              className="flex min-h-40 flex-col gap-space-8 outline-none [&_b]:font-bold [&_b]:text-text-primary [&_div]:text-body-md [&_div]:text-text-secondary [&_h2]:text-title-lg [&_h2]:text-text-primary [&_h3]:text-title-md [&_h3]:text-text-primary [&_li]:relative [&_li]:pl-space-16 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:content-['•'] [&_p]:text-body-md [&_p]:text-text-secondary [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-space-4"
            />
          </div>
        </section>
      </main>

      <footer className="sticky bottom-0 bg-surface-page pb-space-34 pt-space-24">
        <button
          type="button"
          onClick={save}
          disabled={!canSave}
          className="flex h-14 w-full items-center justify-center rounded-md bg-primary px-space-24 text-button-md text-text-on-primary disabled:opacity-40"
        >
          저장하기
        </button>
      </footer>
    </div>
  );
}

/** editId가 있으면 그 메모를 고치고, 없으면 새 메모를 쓴다 */
export function MemoWrite({ editId }: { editId?: string }) {
  const hydrated = useHydrated();
  const loaded = useMemosLoaded();
  const memo = useMemoById(editId ?? "");
  // 고치는 메모는 DB에서 받아 온 뒤에 그려야 처음 값이 제대로 채워진다
  if (!hydrated || (editId && !loaded)) return null;
  if (editId && !memo) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col items-center justify-center gap-space-16 px-space-16">
        <p className="text-title-md text-text-primary">메모를 찾을 수 없어요</p>
        <Link href="/" className="text-label-md text-primary">
          홈으로 돌아가기
        </Link>
      </div>
    );
  }
  return <WriteForm editing={memo ?? null} />;
}
