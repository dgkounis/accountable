import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";

export const PAGE_SIZE = 25;

export const tableFeaturesSet = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

export type Column<T> = ColumnDef<typeof tableFeaturesSet, T, unknown> & {
  meta?: { numeric?: boolean; className?: string };
};

function functional<T>(updater: T | ((old: T) => T), old: T): T {
  return typeof updater === "function" ? (updater as (old: T) => T)(old) : updater;
}

/**
 * A table with a search box, sortable headings and 25 rows a page (R14, D6).
 * The search, sort and page live in the URL, so they survive a refresh. All records are
 * loaded once; searching, sorting and paging happen in the browser.
 */
export function DataTable<T extends { id: number }>({
  label,
  noun,
  data,
  columns,
  searchText,
  searchPlaceholder,
  defaultSort,
  rowHref,
  toolbar,
  empty,
}: {
  label: string;
  noun: string;
  data: T[];
  columns: Column<T>[];
  /** The text a row is searched by. Matching ignores case. */
  searchText: (row: T) => string;
  searchPlaceholder: string;
  defaultSort: { id: string; desc: boolean };
  rowHref: (row: T) => string;
  toolbar?: ReactNode;
  empty?: ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const query = params.get("q") ?? "";
  // A sort from the URL is used only if it names a sortable column; anything else means the default.
  const requestedSort = params.get("sort");
  const sortable = (id: string) => columns.some((c) => c.id === id && c.enableSorting !== false);
  const urlSort = requestedSort !== null && sortable(requestedSort);
  const sortId = urlSort ? requestedSort : defaultSort.id;
  const desc = !urlSort ? defaultSort.desc : params.get("dir") === "desc";
  const pageIndex = Math.max(0, Number(params.get("page") ?? "1") - 1 || 0);

  const update = (changes: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value === null || value === "") next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return data;
    return data.filter((row) => searchText(row).toLowerCase().includes(needle));
  }, [data, query, searchText]);

  const sorting: SortingState = [{ id: sortId, desc }];
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pagination: PaginationState = {
    pageIndex: Math.min(pageIndex, pageCount - 1),
    pageSize: PAGE_SIZE,
  };

  const table = useTable({
    features: tableFeaturesSet,
    columns,
    data: rows,
    getRowId: (row: T) => String(row.id),
    state: { sorting, pagination },
    onSortingChange: (updater) => {
      const next = functional(updater, sorting)[0];
      update({
        sort: next?.id ?? null,
        dir: next ? (next.desc ? "desc" : "asc") : null,
        page: null,
      });
    },
    onPaginationChange: (updater) => {
      const next = functional(updater, pagination);
      update({ page: next.pageIndex > 0 ? String(next.pageIndex + 1) : null });
    },
    enableSortingRemoval: false,
    sortDescFirst: false,
    autoResetPageIndex: false,
  });

  const total = rows.length;
  const first = total === 0 ? 0 : pagination.pageIndex * PAGE_SIZE + 1;
  const last = Math.min(total, (pagination.pageIndex + 1) * PAGE_SIZE);

  return (
    <section className="panel" aria-label={label}>
      <div className="table-tools">
        <div className="search">
          <Search size={16} aria-hidden="true" />
          <input
            className="input"
            type="search"
            placeholder={searchPlaceholder}
            aria-label={`Search ${noun}`}
            value={query}
            onChange={(e) => update({ q: e.target.value, page: null })}
          />
        </div>
        {toolbar}
      </div>
      {data.length === 0 ? (
        empty
      ) : total === 0 ? (
        <div className="empty">
          <p>No matches for &lsquo;{query}&rsquo;</p>
          <button type="button" className="btn" onClick={() => update({ q: null, page: null })}>
            <X size={14} aria-hidden="true" /> Clear search
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const meta = (header.column.columnDef as Column<T>).meta;
                    const sorted = header.column.getIsSorted();
                    const canSort = header.column.getCanSort();
                    return (
                      <th
                        key={header.id}
                        className={meta?.numeric ? "num" : meta?.className}
                        aria-sort={
                          sorted === "asc"
                            ? "ascending"
                            : sorted === "desc"
                              ? "descending"
                              : undefined
                        }
                      >
                        {canSort ? (
                          <button type="button" onClick={header.column.getToggleSortingHandler()}>
                            <table.FlexRender header={header} />
                            {sorted === "asc" && <ArrowUp size={13} aria-hidden="true" />}
                            {sorted === "desc" && <ArrowDown size={13} aria-hidden="true" />}
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest("a, button, [role=menu]")) return;
                    navigate(rowHref(row.original));
                  }}
                >
                  {row.getAllCells().map((cell) => {
                    const meta = (cell.column.columnDef as Column<T>).meta;
                    return (
                      <td key={cell.id} className={meta?.numeric ? "num" : meta?.className}>
                        <table.FlexRender cell={cell} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > 0 && (
        <div className="table-foot">
          <span data-testid="row-count">
            Showing {first} to {last} of {total}
          </span>
          <div className="pager">
            <button
              type="button"
              className="btn small"
              onClick={() => table.previousPage()}
              disabled={pagination.pageIndex === 0}
              aria-label="Previous page"
            >
              <ChevronLeft size={14} aria-hidden="true" /> Previous
            </button>
            <span className="mono" style={{ padding: "0 6px" }}>
              {pagination.pageIndex + 1} / {pageCount}
            </span>
            <button
              type="button"
              className="btn small"
              onClick={() => table.nextPage()}
              disabled={pagination.pageIndex >= pageCount - 1}
              aria-label="Next page"
            >
              Next <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
