const Brand = ({ footer = false, onClick }) => {
  return (
    <a className={`brand${footer ? " footer-brand" : ""}`} href="#top" onClick={onClick} aria-label="PharmaConnect home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 36 36" focusable="false">
          <path d="M18 8v20M8 18h20" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3.5" />
        </svg>
      </span>
      <span>Pharma<span className="brand-light">Connect</span></span>
    </a>
  );
};

export default Brand;
