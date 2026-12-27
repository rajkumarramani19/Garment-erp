import CorbelDashboard from "@/components/ui/corbel-sales-dashboard";
import { STORE_NAME } from "@/lib/store/config";

/** The Corbel design with its own built-in demo data; nothing here reads the store. */
export default function DesignPreviewPage() {
  return (
    <div className="min-h-screen w-full">
      <CorbelDashboard storeName={STORE_NAME} ownerName="Store Owner" />
    </div>
  );
}
