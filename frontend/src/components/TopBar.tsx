import { Building2, CircleDollarSign, Kanban, LayoutDashboard, Plus, Users } from "lucide-react";
import { NavLink } from "react-router";
import { useNewDeal } from "./NewDeal";

const SECTIONS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pipeline", label: "Pipeline", icon: Kanban, end: false },
  { to: "/deals", label: "Deals", icon: CircleDollarSign, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/organizations", label: "Organizations", icon: Building2, end: false },
];

/** The bar across the top (R13, D5). */
export function TopBar({ wide = false }: { wide?: boolean }) {
  const newDeal = useNewDeal();
  return (
    <header className={`topbar${wide ? " wide" : ""}`}>
      <NavLink to="/" className="brand" aria-label="Accountable home">
        <span className="mark" aria-hidden="true">
          <i />
        </span>
        Accountable
      </NavLink>
      <nav className="tabs" aria-label="Sections">
        {SECTIONS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `tab${isActive ? " active" : ""}`}>
            <Icon size={16} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <button type="button" className="btn primary" style={{ marginLeft: "auto" }} onClick={() => newDeal()}>
        <Plus size={16} aria-hidden="true" />
        New deal
      </button>
    </header>
  );
}
