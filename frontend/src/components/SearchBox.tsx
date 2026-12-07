import { Building2, Handshake, Search, User, type LucideIcon } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useNavigate } from "react-router";
import { useSearch } from "../api/search";
import type { SearchResults } from "../api/types";
import { highlight } from "../lib/highlight";
import "../styles/search.css";
import { StageChip } from "./Chips";

/** Rows shown in each group; the backend sends one more, so we know there are more (D15). */
const SHOWN = 5;

interface Option {
  key: string;
  to: string;
  content: ReactNode;
  all?: boolean;
  /** Its place among every option in the panel, for the arrow keys. */
  index?: number;
}

interface Group {
  kind: "organizations" | "contacts" | "deals";
  heading: string;
  icon: LucideIcon;
  options: Option[];
}

function Name({ name, text }: { name: string; text: string }) {
  const { before, match, after } = highlight(name, text);
  return (
    <span className="search-name">
      {before}
      {match && <strong>{match}</strong>}
      {after}
    </span>
  );
}

function secondary(...parts: (string | null)[]) {
  const text = parts.filter(Boolean).join(" · ");
  return text ? <span className="search-secondary">{text}</span> : null;
}

/** The groups with matches, each with its rows and, when there are more, its "Search all" link. */
function groupsFor(results: SearchResults, text: string): Group[] {
  const q = text.trim();
  const groups: Group[] = [
    {
      kind: "organizations",
      heading: "Organizations",
      icon: Building2,
      options: results.organizations.map((o) => ({
        key: `organization-${o.id}`,
        to: `/organizations/${o.id}`,
        content: (
          <>
            <Name name={o.name} text={q} />
            {secondary(o.industry)}
          </>
        ),
      })),
    },
    {
      kind: "contacts",
      heading: "Contacts",
      icon: User,
      options: results.contacts.map((c) => ({
        key: `contact-${c.id}`,
        to: `/contacts/${c.id}`,
        content: (
          <>
            <Name name={c.name} text={q} />
            {secondary(c.organization_name)}
          </>
        ),
      })),
    },
    {
      kind: "deals",
      heading: "Deals",
      icon: Handshake,
      options: results.deals.map((d) => ({
        key: `deal-${d.id}`,
        to: `/deals/${d.id}`,
        content: (
          <>
            <Name name={d.name} text={q} />
            {secondary(d.organization_name)}
            <StageChip stage={d.stage} />
          </>
        ),
      })),
    },
  ];
  let index = 0;
  return groups
    .filter((group) => group.options.length > 0)
    .map((group) => withMoreLink(group, q))
    .map((group) => ({ ...group, options: group.options.map((o) => ({ ...o, index: index++ })) }));
}

function withMoreLink(group: Group, q: string): Group {
  return {
    ...group,
    options:
      group.options.length > SHOWN
        ? [
            ...group.options.slice(0, SHOWN),
            {
              key: `all-${group.kind}`,
              to: `/${group.kind}?q=${encodeURIComponent(q)}`,
              content: `Search all ${group.kind} for '${q}'`,
              all: true,
            },
          ]
        : group.options,
  };
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** `/` anywhere outside a field moves to the search box (R29). */
function useSlashToFocus(input: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [input]);
}

/** The search box in the top bar, with its results in a combobox panel (R29, D15). */
export function SearchBox() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const listId = useId();
  const search = useSearch(text);
  useSlashToFocus(input);

  const q = text.trim();
  const groups = search.data && q ? groupsFor(search.data, text) : [];
  const options = groups.flatMap((group) => group.options);
  const showPanel = open && q !== "" && search.data !== undefined;
  const optionId = (index: number) => `${listId}-option-${index}`;

  function choose(option: Option) {
    navigate(option.to);
    setText("");
    setOpen(false);
    setActive(-1);
    input.current?.blur();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (options.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current + step + options.length) % options.length);
    } else if (event.key === "Enter" && showPanel && options[active]) {
      event.preventDefault();
      choose(options[active]);
    }
  }

  return (
    <div className="search-box">
      <Search size={16} aria-hidden="true" />
      <input
        ref={input}
        className="input"
        type="text"
        role="combobox"
        placeholder="Search"
        aria-label="Search organizations, contacts and deals"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showPanel && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showPanel && (
        <div className="search-panel" id={listId} role="listbox" aria-label="Search results">
          {groups.length === 0 && <p className="search-empty">No matches for &apos;{q}&apos;</p>}
          {groups.map(({ kind, heading, icon: Icon, options: groupOptions }) => (
            <div key={kind} role="group" aria-labelledby={`${listId}-${kind}`}>
              <div className="search-heading" id={`${listId}-${kind}`}>
                <Icon size={13} aria-hidden="true" />
                {heading}
              </div>
              {groupOptions.map((option) => {
                const position = option.index ?? -1;
                return (
                  <div
                    key={option.key}
                    id={optionId(position)}
                    role="option"
                    tabIndex={-1}
                    aria-selected={position === active}
                    className={`search-option${option.all ? " all" : ""}`}
                    // Choose before the box loses focus, which would close the panel.
                    onMouseDown={(event) => {
                      event.preventDefault();
                      choose(option);
                    }}
                    onMouseEnter={() => setActive(position)}
                  >
                    {option.content}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
