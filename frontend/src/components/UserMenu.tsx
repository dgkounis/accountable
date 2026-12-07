import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, LogOut, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useMe } from "../api/hooks";
import { signOut } from "../lib/auth";
import { initials } from "../lib/initials";
import { setThemeChoice, useThemeChoice, type ThemeChoice } from "../lib/theme";
import "../styles/user-menu.css";

const THEMES: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function isThemeChoice(value: string): value is ThemeChoice {
  return THEMES.some((theme) => theme.value === value);
}

/** The button with the user's initials, and its menu: who, the theme, and Sign out (R28, D13). */
export function UserMenu() {
  const me = useMe().data;
  const choice = useThemeChoice();
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <button
          type="button"
          className="user-button"
          aria-label={me ? `Account menu for ${me.name}` : "Account menu"}
        >
          <span aria-hidden="true">{me ? initials(me.name) : ""}</span>
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu user-menu" align="end" sideOffset={8}>
          {me && (
            <div className="user-menu-who">
              <div className="user-menu-name">{me.name}</div>
              {me.email && <div className="user-menu-email">{me.email}</div>}
            </div>
          )}
          <Menu.Separator className="menu-divider" />
          <Menu.Label className="user-menu-heading">Theme</Menu.Label>
          <Menu.RadioGroup
            value={choice}
            onValueChange={(value) => isThemeChoice(value) && setThemeChoice(value)}
          >
            {THEMES.map(({ value, label, icon: Icon }) => (
              <Menu.RadioItem
                key={value}
                value={value}
                className="menu-item"
                onSelect={(event) => event.preventDefault()}
              >
                <Icon size={15} aria-hidden="true" />
                <span className="user-menu-label">{label}</span>
                <Menu.ItemIndicator className="user-menu-check">
                  <Check size={15} aria-hidden="true" />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
          <Menu.Separator className="menu-divider" />
          <Menu.Item className="menu-item" onSelect={() => void signOut()}>
            <LogOut size={15} aria-hidden="true" /> Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
