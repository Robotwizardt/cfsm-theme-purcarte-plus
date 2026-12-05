import { useMemo } from "react";
import type { PingHistoryResponse } from "@/types/node";
import {
  resolveHistoryBounds,
  type HistoryBounds,
} from "@/utils/RecordHelper";

export const usePingChart = (
  hours: number,
  pingHistory: PingHistoryResponse | null,
  loading: boolean,
  error: string | null
) => {
  const historyBounds: HistoryBounds | null = useMemo(() => {
    const anchorEnd = pingHistory?.to
      ? new Date(pingHistory.to).getTime()
      : Date.now();
    return resolveHistoryBounds(
      hours,
      null,
      pingHistory,
      Number.isFinite(anchorEnd) ? anchorEnd : Date.now()
    );
  }, [hours, pingHistory]);

  const isDataEmpty = useMemo(
    () =>
      !pingHistory?.records.some(
        (record) =>
          typeof record.value === "number" &&
          Number.isFinite(record.value) &&
          record.value >= 0
      ),
    [pingHistory]
  );

  return {
    loading,
    error,
    pingHistory,
    historyBounds,
    isDataEmpty,
  };
};
