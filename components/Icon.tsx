type IconProps = {
  name:
    | "plus"
    | "note"
    | "pin"
    | "chevron-right"
    | "chevron-left"
    | "share"
    | "more";
  className?: string;
};

/**
 * public/icons/*.svg를 마스크로 써서 색을 글자색(currentColor)에 맞춘다.
 * 크기와 색은 className(size-4, text-label-blue 등)으로 지정한다.
 */
export function Icon({ name, className = "" }: IconProps) {
  const url = `url(/icons/icon-${name}.svg)`;
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{
        maskImage: url,
        WebkitMaskImage: url,
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}
