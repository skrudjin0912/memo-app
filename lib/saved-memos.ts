import { useMemo, useSyncExternalStore } from "react";
import {
  blocksToPlainText,
  formatFullDate,
  type Block,
  type Category,
  type Memo,
  type MemoColor,
} from "./memos";
import { getSupabase } from "./supabase";

/** Supabase memos 테이블의 한 줄 */
type Row = {
  id: string;
  title: string;
  category: Category;
  color: MemoColor;
  blocks: Block[];
  pinned: boolean;
  created_at: string;
};

/** 저장하려는 메모 (고정 여부는 따로 다룬다) */
export type StoredMemo = {
  id: string;
  title: string;
  category: Category;
  color: MemoColor;
  blocks: Block[];
  createdAt: string;
};

export type Draft = {
  title: string;
  category: Category;
  color: MemoColor;
  blocks: Block[];
};

const TABLE = "memos";
const DRAFT_KEY = "memo.draft";

// 예전 로컬 스토리지 키 (한 번 DB로 옮기고 나면 지운다)
const LEGACY_SAVED_KEY = "memo.saved";
const LEGACY_DELETED_KEY = "memo.deleted";
const LEGACY_PINS_KEY = "memo.pins";
const MIGRATED_KEY = "memo.migrated";

function parse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ---- 메모 저장소 (메모리) ----
// useSyncExternalStore는 같은 값이면 같은 참조를 돌려줘야 한다
type Store = { rows: Row[]; loaded: boolean };

const SERVER_STORE: Store = { rows: [], loaded: false };
let store: Store = SERVER_STORE;
const listeners = new Set<() => void>();

function setStore(next: Store) {
  store = next;
  listeners.forEach((l) => l());
}

let loadStarted = false;
/** 불러오는 동안 쓴 변경이 있었는지 확인하기 위한 번호 */
let mutations = 0;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  if (!loadStarted) {
    loadStarted = true;
    void load();
  }
  return () => {
    listeners.delete(onChange);
  };
}

function getSnapshot() {
  return store;
}

function getServerSnapshot() {
  return SERVER_STORE;
}

async function fetchRows(): Promise<Row[]> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Row[];
}

async function load() {
  try {
    await migrateLegacy();
    let seen = mutations;
    let rows = await fetchRows();
    // 불러오는 사이에 쓴 변경이 있으면 한 번 더 받아 덮어쓰지 않게 한다
    while (seen !== mutations) {
      seen = mutations;
      rows = await fetchRows();
    }
    setStore({ rows, loaded: true });
  } catch (error) {
    console.error("메모를 불러오지 못했어요", error);
    setStore({ rows: store.rows, loaded: true });
  }
}

// ---- 예전 로컬 스토리지 메모를 DB로 옮기기 ----
/** 예전 예시 메모 id("1"~"6")는 DB 시드의 uuid와 짝지어 준다 */
function legacyId(id: string) {
  return /^[1-6]$/.test(id) ? `00000000-0000-0000-0000-00000000000${id}` : id;
}

type LegacyMemo = {
  id: string;
  title: string;
  category: Category;
  color: MemoColor;
  blocks: Block[];
  createdAt: string;
};

async function migrateLegacy() {
  if (localStorage.getItem(MIGRATED_KEY)) return;
  const saved = parse<LegacyMemo[]>(localStorage.getItem(LEGACY_SAVED_KEY), []);
  const deleted = parse<string[]>(localStorage.getItem(LEGACY_DELETED_KEY), []);
  const pins = parse<Record<string, boolean>>(
    localStorage.getItem(LEGACY_PINS_KEY),
    {},
  );

  if (saved.length > 0 || deleted.length > 0 || Object.keys(pins).length > 0) {
    const db = getSupabase();
    const savedIds = new Set(saved.map((m) => m.id));

    if (saved.length > 0) {
      const { error } = await db.from(TABLE).upsert(
        saved.map((m) => ({
          id: legacyId(m.id),
          title: m.title,
          category: m.category,
          color: m.color,
          blocks: m.blocks,
          pinned: pins[m.id] ?? false,
          created_at: m.createdAt,
        })),
      );
      if (error) throw error;
    }

    // 고치지 않은 예시 메모의 고정 여부
    for (const [id, pinned] of Object.entries(pins)) {
      if (savedIds.has(id)) continue;
      const { error } = await db
        .from(TABLE)
        .update({ pinned })
        .eq("id", legacyId(id));
      if (error) throw error;
    }

    if (deleted.length > 0) {
      const { error } = await db
        .from(TABLE)
        .delete()
        .in("id", deleted.map(legacyId));
      if (error) throw error;
    }
  }

  localStorage.removeItem(LEGACY_SAVED_KEY);
  localStorage.removeItem(LEGACY_DELETED_KEY);
  localStorage.removeItem(LEGACY_PINS_KEY);
  localStorage.setItem(MIGRATED_KEY, "1");
}

// ---- 쓰기 (화면에 먼저 반영하고, 실패하면 되돌린다) ----
async function mutate(
  next: Row[],
  run: () => PromiseLike<{ error: unknown }>,
) {
  const previous = store;
  mutations += 1;
  setStore({ rows: next, loaded: true });
  const { error } = await run();
  if (error) {
    console.error("메모를 저장하지 못했어요", error);
    setStore(previous);
  }
}

/** 새 메모는 맨 앞에 넣고, 같은 id가 있으면 그 자리에서 바꾼다 */
export async function upsertSavedMemo(memo: StoredMemo) {
  const existing = store.rows.find((r) => r.id === memo.id);
  const row: Row = {
    id: memo.id,
    title: memo.title,
    category: memo.category,
    color: memo.color,
    blocks: memo.blocks,
    pinned: existing?.pinned ?? false,
    created_at: memo.createdAt,
  };
  const next = existing
    ? store.rows.map((r) => (r.id === memo.id ? row : r))
    : [row, ...store.rows];
  await mutate(next, () => getSupabase().from(TABLE).upsert(row));
}

export async function deleteMemo(id: string) {
  await mutate(
    store.rows.filter((r) => r.id !== id),
    () => getSupabase().from(TABLE).delete().eq("id", id),
  );
}

/** 메모를 고정하거나 고정을 푼다 */
export async function setPinned(id: string, pinned: boolean) {
  await mutate(
    store.rows.map((r) => (r.id === id ? { ...r, pinned } : r)),
    () => getSupabase().from(TABLE).update({ pinned }).eq("id", id),
  );
}

// ---- 임시 저장은 이 브라우저에만 둔다 ----
export function loadDraft(): Draft | null {
  return parse<Draft | null>(localStorage.getItem(DRAFT_KEY), null);
}

export function saveDraft(draft: Draft) {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

// ---- 화면에서 쓰는 값 ----
function dayLabel(created: Date, now: Date) {
  const startOf = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(created)) / 86_400_000);
  if (diff <= 0) return "오늘";
  if (diff === 1) return "어제";
  return `${created.getMonth() + 1}월 ${created.getDate()}일`;
}

function toMemo(r: Row, now: Date): Memo {
  const created = new Date(r.created_at);
  return {
    id: r.id,
    title: r.title,
    preview: blocksToPlainText(r.blocks).slice(0, 80),
    date: dayLabel(created, now),
    fullDate: formatFullDate(created),
    color: r.color,
    category: r.category,
    pinned: r.pinned,
    body: r.blocks,
    createdAt: r.created_at,
  };
}

/** 홈에 보일 모든 메모 (최신순) */
export function useAllMemos(): Memo[] {
  const { rows } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  return useMemo(() => {
    // 서버 렌더에는 메모가 없으므로 현재 시각을 읽지 않는다
    if (rows.length === 0) return [];
    const now = new Date();
    return rows.map((r) => toMemo(r, now));
  }, [rows]);
}

/** 메모를 DB에서 한 번 받아 온 뒤에 true */
export function useMemosLoaded() {
  return useSyncExternalStore(
    subscribe,
    () => store.loaded,
    () => false,
  );
}

export function useMemoById(id: string): Memo | undefined {
  return useAllMemos().find((m) => m.id === id);
}

const noopSubscribe = () => () => {};

/** 브라우저에서 화면이 붙은 뒤에만 true */
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
