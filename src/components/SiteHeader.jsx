import { Link, NavLink, useLocation } from "react-router-dom";
import { resumeReaderUrl } from "../utils/reader-position";
export default function SiteHeader({ children }) {
  const { pathname, search } = useLocation();
  return (
    <header className="site-header">
      <nav aria-label="Main navigation">
        <Link to="/" className="wordmark">
          <span className="wordmark-title">Chronica Omnium</span>
        </Link>
        <div className="site-links">
          <Link to="/">Chronicle</Link>
          <Link to={pathname === "/timeline" ? pathname + search : resumeReaderUrl("/timeline")}>Timeline</Link>
          <NavLink to={pathname === "/scenes" ? pathname + search : resumeReaderUrl("/scenes")}>Scenes</NavLink>
          <details className="tools-menu">
            <summary>Tools</summary>
            <div>
              <Link to="/catalog">Local catalog</Link>
              <a href="https://linic.net">Marino Linić ↗</a>
            </div>
          </details>
        </div>
      </nav>
      {children}
    </header>
  );
}
