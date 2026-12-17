export type Category = "업무" | "개인" | "아이디어";
export type MemoColor = "blue" | "green" | "orange" | "pink";

/** 문단 조각: 보통 글씨 또는 굵은 글씨 */
export type Part = string | { bold: string };

/** 본문 블록: 큰 제목, 작은 제목, 문단(굵은 글씨 포함), 목록 한 줄 */
export type Block =
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "p"; parts: Part[] }
  | { type: "li"; parts: Part[] };

export type Memo = {
  id: string;
  title: string;
  preview: string;
  /** 목록에 보이는 날짜 (오늘/어제) */
  date: string;
  /** 상세 화면에 보이는 날짜 */
  fullDate: string;
  color: MemoColor;
  category: Category;
  pinned: boolean;
  body?: Block[];
  /** 저장한 메모만 가진다 (ISO 시각) */
  createdAt?: string;
};

/** 본문이 아직 없는 메모는 미리보기 한 줄을 본문으로 보여 준다 */
export function getBody(memo: Memo): Block[] {
  return memo.body ?? [{ type: "p", parts: [memo.preview] }];
}

/** 색 라벨별 배경·글자색 (타일, 배지 공통) */
export const COLOR_STYLE: Record<MemoColor, string> = {
  blue: "bg-label-blue-soft text-label-blue",
  green: "bg-label-green-soft text-label-green",
  orange: "bg-label-orange-soft text-label-orange",
  pink: "bg-label-pink-soft text-label-pink",
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 12월 17일 목요일 */
export function formatFullDate(d: Date) {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일`;
}

/** 블록들의 글자만 이어 붙인다 (목록 미리보기용) */
export function blocksToPlainText(blocks: Block[]) {
  return blocks
    .map((b) =>
      b.type === "h2" || b.type === "h3"
        ? b.text
        : b.parts.map((p) => (typeof p === "string" ? p : p.bold)).join(""),
    )
    .join(" ")
    .trim();
}
