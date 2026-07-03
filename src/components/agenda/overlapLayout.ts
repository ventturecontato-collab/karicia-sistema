import type { AppointmentWithDetails } from "@/hooks/useAppointments";

export interface LayoutInfo {
  columnIndex: number;
  totalColumns: number;
}

/**
 * Google Calendar–style overlap layout.
 * Groups overlapping appointments into clusters, assigns each a column index,
 * and returns a Map of appointmentId → { columnIndex, totalColumns }.
 */
export function computeOverlapLayout(
  appointments: AppointmentWithDetails[]
): Map<string, LayoutInfo> {
  const result = new Map<string, LayoutInfo>();
  if (appointments.length === 0) return result;

  // Build start/end timestamps and sort by start time
  const items = appointments
    .map((a) => {
      const start = new Date(a.date).getTime();
      const end = start + (a.duration_minutes || 30) * 60_000;
      return { id: a.id, start, end };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end);

  // Group into overlapping clusters
  const clusters: (typeof items)[] = [];
  let current = [items[0]];
  let clusterEnd = items[0].end;

  for (let i = 1; i < items.length; i++) {
    const item = items[i];
    if (item.start < clusterEnd) {
      // Overlaps with current cluster
      current.push(item);
      clusterEnd = Math.max(clusterEnd, item.end);
    } else {
      clusters.push(current);
      current = [item];
      clusterEnd = item.end;
    }
  }
  clusters.push(current);

  // For each cluster, assign column indices
  for (const cluster of clusters) {
    if (cluster.length === 1) {
      result.set(cluster[0].id, { columnIndex: 0, totalColumns: 1 });
      continue;
    }

    // Assign columns greedily: for each item, find the first column
    // where it doesn't overlap with any already-placed item in that column
    const columns: { end: number }[][] = [];

    for (const item of cluster) {
      let placed = false;
      for (let col = 0; col < columns.length; col++) {
        const colItems = columns[col];
        const lastInCol = colItems[colItems.length - 1];
        if (item.start >= lastInCol.end) {
          colItems.push(item);
          result.set(item.id, { columnIndex: col, totalColumns: 0 }); // totalColumns set later
          placed = true;
          break;
        }
      }
      if (!placed) {
        columns.push([item]);
        result.set(item.id, { columnIndex: columns.length - 1, totalColumns: 0 });
      }
    }

    // Set totalColumns for all items in this cluster
    const totalColumns = columns.length;
    for (const item of cluster) {
      const info = result.get(item.id)!;
      info.totalColumns = totalColumns;
    }
  }

  return result;
}
