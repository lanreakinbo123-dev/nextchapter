export default function SiteLogo({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span className={`site-brand ${className}`}>
      <img
        src="/next-chapter-mark.png"
        alt=""
        className="site-logo-mark"
      />
      <span className="site-brand-text">
        <span className="site-brand-name">Next Chapter</span>
        <span className="site-brand-sub">Career Agency</span>
      </span>
    </span>
  );
}
