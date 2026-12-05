import * as Menu from "@radix-ui/react-dropdown-menu";
import { Ellipsis, Pencil, Trash2 } from "lucide-react";

/** An actions menu with Edit and Delete, for table rows and timeline entries (R14, R17). */
export function RowActions({
  label,
  onEdit,
  onDelete,
}: {
  label: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Actions for ${label}`}
          onClick={(e) => e.stopPropagation()}
        >
          <Ellipsis size={18} />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className="menu"
          align="end"
          sideOffset={4}
          onClick={(e) => e.stopPropagation()}
        >
          <Menu.Item className="menu-item" onSelect={onEdit}>
            <Pencil size={15} aria-hidden="true" /> Edit
          </Menu.Item>
          <Menu.Item className="menu-item danger" onSelect={onDelete}>
            <Trash2 size={15} aria-hidden="true" /> Delete
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
