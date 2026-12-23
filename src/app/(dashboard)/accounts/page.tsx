import { getAccounts } from "./actions";
import { AccountsList } from "./accounts-list";

export default async function AccountsPage() {
  const accounts = await getAccounts();

  // Title row ("Kelola Dompet" + Tambah Dompet, "Dompet" on phones) is rendered by AccountsList,
  // which owns the add-account dialog
  return (
    <div className="flex flex-col gap-6">
      <AccountsList initialAccounts={accounts} />
    </div>
  );
}
