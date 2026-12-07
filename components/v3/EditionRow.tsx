import Link from "next/link";
import type { Edition, EditionState } from "@/lib/editions";

function StateChip({ state }: { state: EditionState }) {
  const className = `state state--${
    state === "in-development" ? "dev" : state === "out-now" ? "live" : state
  }`;
  const label =
    state === "in-development"
      ? "in development"
      : state === "out-now"
        ? "out now"
        : state === "live"
          ? "live"
          : "closed";

  return <span className={className}>{label}</span>;
}

function isOpenEdition(state: EditionState) {
  return state === "live" || state === "out-now";
}

export function EditionRow({
  edition,
  href,
}: {
  edition: Edition;
  href?: string;
}) {
  const content = (
    <>
      <span className="no">{edition.no}</span>
      <span className="nm voice">{edition.name}</span>
      <span className="dsc voice">{edition.description}</span>
      <StateChip state={edition.state} />
    </>
  );

  if (href && isOpenEdition(edition.state)) {
    return (
      <Link className="arow arow--open" href={href}>
        {content}
      </Link>
    );
  }

  return (
    <div className="arow arow--closed">
      {content}
    </div>
  );
}
