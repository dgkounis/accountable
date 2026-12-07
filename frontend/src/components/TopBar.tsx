import {
  Building2,
  CircleDollarSign,
  createLucideIcon,
  LayoutDashboard,
  Plus,
  Users,
} from "lucide-react";
import { NavLink } from "react-router";
import { useNewDeal } from "./NewDeal";
import { SearchBox } from "./SearchBox";
import { UserMenu } from "./UserMenu";

/** The board icon from design option B: three columns, shortest last. Lucide has no match. */
const Pipeline = createLucideIcon("pipeline", [
  ["rect", { x: "3", y: "3", width: "5", height: "18", rx: "1", key: "a" }],
  ["rect", { x: "10", y: "3", width: "5", height: "12", rx: "1", key: "b" }],
  ["rect", { x: "17", y: "3", width: "4", height: "8", rx: "1", key: "c" }],
]);

const SECTIONS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pipeline", label: "Pipeline", icon: Pipeline, end: false },
  { to: "/deals", label: "Deals", icon: CircleDollarSign, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/organizations", label: "Organizations", icon: Building2, end: false },
];

/** The bar across the top (R13, D5). */
export function TopBar() {
  const newDeal = useNewDeal();
  return (
    <header className="topbar">
      <NavLink to="/" className="brand" aria-label="Accountable home">
        <span className="mark" aria-hidden="true">
          <i />
        </span>
        <span className="brand-name">Accountable</span>
      </NavLink>
      <nav className="tabs" aria-label="Sections">
        {SECTIONS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `tab${isActive ? " active" : ""}`}
          >
            <Icon size={16} aria-hidden="true" />
            <span className="tab-label">{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="topbar-actions">
        <SearchBox />
        <button type="button" className="btn primary" onClick={() => newDeal()}>
          <Plus size={16} aria-hidden="true" />
          <span className="btn-label">New deal</span>
        </button>
        <UserMenu />
      </div>
    </header>
  );
}
