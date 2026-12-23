import { AssetHistorySkeleton } from "./asset-history-view";

// Without this file the Dompet page's own skeleton would show here
export default function AssetHistoryLoading() {
  return <AssetHistorySkeleton />;
}
