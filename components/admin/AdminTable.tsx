import { Inbox } from "lucide-react";

interface Column<T> {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
}

interface Props<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  emptyMessage?: string;
}

export default function AdminTable<T extends { id: string | number }>({
  columns,
  data,
  loading,
  emptyMessage = "No records found",
}: Props<T>) {

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-sm">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="h-14 border-b border-white/5 last:border-0 bg-white/[0.02] animate-pulse"
            style={{ opacity: 1 - i * 0.18 }}
          />
        ))}
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 border-dashed py-16 flex flex-col items-center gap-3 text-center">
        <Inbox size={32} className="text-white/30" aria-hidden="true" />
        <p className="text-sm text-white/40">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-white/[0.03] border-b border-white/10">
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className="text-left px-5 py-3.5 text-xs font-semibold text-white/50 uppercase tracking-wider whitespace-nowrap"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {data.map((row) => (
              <tr
                key={row.id}
                className="hover:bg-white/[0.04] transition-colors"
              >
                {columns.map((col) => (
                  <td key={String(col.key)} className="px-5 py-4 text-white/80 align-middle">
                    {col.render
                      ? col.render(row)
                      : String((row as Record<string, unknown>)[col.key as string] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
