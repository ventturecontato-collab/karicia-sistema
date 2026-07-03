import { useApiAccessLogs, type ApiAccessLog } from "@/hooks/useApiKeys";
import { Badge } from "@/components/ui/badge";

const statusColor = (code: number) => {
  if (code >= 200 && code < 300) return "default";
  if (code >= 400 && code < 500) return "secondary";
  return "destructive";
};

const methodColor = (method: string) => {
  switch (method) {
    case "GET": return "text-blue-600 bg-blue-100 dark:bg-blue-900/30";
    case "POST": return "text-green-600 bg-green-100 dark:bg-green-900/30";
    case "PATCH": return "text-amber-600 bg-amber-100 dark:bg-amber-900/30";
    case "DELETE": return "text-red-600 bg-red-100 dark:bg-red-900/30";
    default: return "text-gray-600 bg-gray-100";
  }
};

const ApiKeyLogsTable = () => {
  const { data: logs = [], isLoading } = useApiAccessLogs(100);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (logs.length === 0) {
    return <p className="text-sm text-muted-foreground py-8 text-center">Nenhum log de acesso registrado.</p>;
  }

  return (
    <div className="rounded-lg border overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-3 text-left font-medium">Data</th>
            <th className="px-4 py-3 text-left font-medium">Key</th>
            <th className="px-4 py-3 text-left font-medium">Método</th>
            <th className="px-4 py-3 text-left font-medium">Path</th>
            <th className="px-4 py-3 text-center font-medium">Status</th>
            <th className="px-4 py-3 text-right font-medium">Tempo</th>
            <th className="px-4 py-3 text-left font-medium">IP</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log: ApiAccessLog) => (
            <tr key={log.id} className="border-b last:border-0 hover:bg-muted/30">
              <td className="px-4 py-2 text-xs text-muted-foreground whitespace-nowrap">
                {new Date(log.created_at).toLocaleString("pt-BR")}
              </td>
              <td className="px-4 py-2 font-mono text-xs">
                {log.api_key?.key_prefix || "—"}
              </td>
              <td className="px-4 py-2">
                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${methodColor(log.method)}`}>
                  {log.method}
                </span>
              </td>
              <td className="px-4 py-2 font-mono text-xs truncate max-w-[200px]">{log.path}</td>
              <td className="px-4 py-2 text-center">
                <Badge variant={statusColor(log.status_code)} className="text-[10px]">{log.status_code}</Badge>
              </td>
              <td className="px-4 py-2 text-right text-xs text-muted-foreground">
                {log.response_time_ms != null ? `${log.response_time_ms}ms` : "—"}
              </td>
              <td className="px-4 py-2 text-xs text-muted-foreground">{log.ip_address || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ApiKeyLogsTable;
