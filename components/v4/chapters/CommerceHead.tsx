export function CommerceHead({
  id,
  label,
  meta,
  title,
  titleRef,
}: {
  id: string;
  label: string;
  meta: string;
  title: string;
  titleRef?: React.Ref<HTMLHeadingElement>;
}) {
  return (
    <div id={id} className="wrap cm-head" tabIndex={-1}>
      <div className="cm-head__row">
        <span className="lbl cm-kicker">{label}</span>
        <span className="lbl">{meta}</span>
      </div>
      <h1 ref={titleRef} tabIndex={-1} className="cm-title voice">
        {title}
      </h1>
    </div>
  );
}
