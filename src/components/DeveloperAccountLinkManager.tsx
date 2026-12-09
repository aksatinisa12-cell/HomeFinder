import { useCallback, useEffect, useState } from 'react';
import { Link2, Unlink } from 'lucide-react';
import { apiFetch } from '../utils/api';

interface DeveloperAccount {
  id: number;
  name: string;
  email: string;
  user_id: number | null;
  user_name: string | null;
  user_email: string | null;
}

interface AccountOption {
  id: number;
  name: string;
  email: string;
  role: string;
}

interface AccountData {
  developers: DeveloperAccount[];
  users: AccountOption[];
}

export function DeveloperAccountLinkManager() {
  const [data, setData] = useState<AccountData>({ developers: [], users: [] });
  const [selections, setSelections] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiFetch<AccountData>('/api/admin/developer-accounts');
      setData(result);
      setSelections(Object.fromEntries(result.developers.map((developer) => [
        developer.id,
        developer.user_id === null ? '' : String(developer.user_id),
      ])));
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Gagal memuat tautan akun developer.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (developerId: number) => {
    const selectedUserId = selections[developerId] || null;
    setSavingId(developerId);
    setNotice(null);
    try {
      await apiFetch(`/api/admin/developers/${developerId}/account`, {
        method: 'PUT',
        body: JSON.stringify({ id_user: selectedUserId ? Number(selectedUserId) : null }),
      });
      setNotice({ type: 'success', text: 'Tautan akun portal berhasil disimpan.' });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Tautan akun gagal disimpan.' });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="mb-6 overflow-hidden rounded-xl border border-[#E6D5C3] bg-white">
      <div className="border-b border-[#E6D5C3] px-5 py-4">
        <h2 className="font-display text-lg font-bold text-[#4A3025]">Tautan Akun Portal Pengembang</h2>
        <p className="mt-1 text-xs text-[#4A3025]/65">
          Admin memilih akun pengguna yang berhak mengelola setiap developer. Satu akun hanya dapat ditautkan ke satu developer.
        </p>
      </div>
      {notice && (
        <p role={notice.type === 'error' ? 'alert' : 'status'} className={`px-5 py-3 text-sm ${notice.type === 'error' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>
          {notice.text}
        </p>
      )}
      {loading ? (
        <p className="p-5 text-sm text-[#4A3025]/65">Memuat daftar akun dan developer…</p>
      ) : data.developers.length === 0 ? (
        <p className="p-5 text-sm text-[#4A3025]/65">Data developer belum tersedia.</p>
      ) : (
        <div className="max-h-[440px] divide-y divide-[#E6D5C3]/70 overflow-y-auto">
          {data.developers.map((developer) => (
            <div key={developer.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(180px,0.8fr)_minmax(240px,1fr)_auto] md:items-center">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#4A3025]">{developer.name}</p>
                <p className="truncate text-xs text-[#4A3025]/60">{developer.email}</p>
              </div>
              <label className="sr-only" htmlFor={`developer-account-${developer.id}`}>Akun portal untuk {developer.name}</label>
              <select
                id={`developer-account-${developer.id}`}
                value={selections[developer.id] ?? ''}
                onChange={(event) => setSelections((current) => ({ ...current, [developer.id]: event.target.value }))}
                className="min-w-0 rounded-lg border border-[#E6D5C3] bg-white px-3 py-2 text-sm text-[#4A3025]"
              >
                <option value="">Tidak ditautkan</option>
                {data.users.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name} — {account.email} ({account.role})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={savingId === developer.id || selections[developer.id] === (developer.user_id === null ? '' : String(developer.user_id))}
                onClick={() => void save(developer.id)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#8B634B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#4A3025] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {selections[developer.id] ? <Link2 className="h-3.5 w-3.5" /> : <Unlink className="h-3.5 w-3.5" />}
                {savingId === developer.id ? 'Menyimpan…' : 'Simpan Tautan'}
              </button>
              <p className="text-[11px] text-[#4A3025]/60 md:col-start-2">
                {developer.user_name ? `Tertaut ke ${developer.user_name} (${developer.user_email})` : 'Belum ada akun yang ditautkan.'}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
