export default function SiteLogo({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span className={`site-logo-frame ${className}`}>
      <img
        src="/next-chapter-career-agency-logo.png"
        alt="Next Chapter Career Agency"
        className="site-logo"
        style={{
          position: "absolute",
          display: "block",
          maxWidth: "none",
          width: "calc(100% * 1254 / 772)",
          height: "auto",
          left: "calc(-100% * 319 / 772)",
          top: "calc(-100% * 372 / 339)",
          background: "#ffffff",
        }}
      />
    </span>
  );
}
