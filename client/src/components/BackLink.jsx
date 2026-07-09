import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

/** Consistent "back to X" navigation link, used in every page header. */
export default function BackLink({ to, children }) {
  return (
    <Link to={to} className="back-link">
      <ArrowLeft size={16} />
      {children}
    </Link>
  );
}
