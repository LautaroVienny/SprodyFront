function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
    </svg>
  );
}

export default function Escudo({ src, size = "sm" }: { src?: string; size?: "sm" | "lg" }) {
  const clase = size === "lg" ? "modal-team-crest" : "bo-team-crest";
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- es una imagen subida (data URL), no un asset estático optimizable.
    return <img src={src} alt="" className={clase} />;
  }
  return (
    <span className={`${clase} bo-team-crest-placeholder`} aria-hidden="true">
      <ShieldIcon />
    </span>
  );
}