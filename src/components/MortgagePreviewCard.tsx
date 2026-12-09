import { useEffect, useState } from 'react';
import { ArrowRight, Calculator, Home } from 'lucide-react';
import { HousingEstate } from '../types';
import { formatRupiah } from '../utils/format';

interface MortgagePreviewCardProps {
  estate?: HousingEstate | null;
  onViewDetail: (estate: HousingEstate) => void;
  onBrowseMap?: () => void;
}

const DEFAULT_HOME_PRICE = 200_000_000;

export function MortgagePreviewCard({
  estate,
  onViewDetail,
  onBrowseMap,
}: MortgagePreviewCardProps) {
  const unit = estate?.units?.find((item) => item.price > 0);
  const referencePrice = unit?.price ?? estate?.min_price ?? DEFAULT_HOME_PRICE;
  const [homePrice, setHomePrice] = useState(referencePrice);
  const [downPaymentPercent, setDownPaymentPercent] = useState(20);
  const [tenorYears, setTenorYears] = useState(20);

  useEffect(() => {
    setHomePrice(referencePrice);
  }, [estate?.id, referencePrice]);

  const safePrice = Number.isFinite(homePrice) && homePrice > 0 ? homePrice : 0;
  const principal = safePrice * (1 - downPaymentPercent / 100);
  const monthlyRate = 0.05 / 12;
  const paymentCount = tenorYears * 12;
  const monthlyPayment = principal > 0
    ? principal * monthlyRate / (1 - (1 + monthlyRate) ** -paymentCount)
    : 0;

  return (
    <section className="rounded-2xl border border-[#E6D5C3] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5EFE6] text-[#8B634B]">
            <Calculator className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#8B634B]">Alat Bantu Keputusan</p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#4A3025]">Simulasi KPR Cepat</h2>
            <p className="mt-1 text-sm text-[#4A3025]/70">
              Ubah harga, DP, dan tenor untuk melihat estimasi cicilan bulanan.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <label htmlFor="quick-mortgage-price" className="text-xs font-semibold text-[#4A3025]">
              Harga Rumah (Rp)
            </label>
            <input
              id="quick-mortgage-price"
              type="number"
              min="1"
              step="1000000"
              value={homePrice || ''}
              onChange={(event) => setHomePrice(Number(event.target.value))}
              className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 px-3 py-2.5 text-sm text-[#4A3025] outline-none focus:border-[#8B634B]"
            />
            {estate && (
              <p className="truncate text-[11px] text-[#4A3025]/55">
                Acuan: {estate.name}{unit ? ` · ${unit.type_name}` : ''}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="quick-mortgage-dp" className="text-xs font-semibold text-[#4A3025]">Uang Muka (DP)</label>
              <span className="text-xs font-bold text-[#8B634B]">{downPaymentPercent}%</span>
            </div>
            <input
              id="quick-mortgage-dp"
              type="range"
              min="5"
              max="80"
              step="1"
              value={downPaymentPercent}
              onChange={(event) => setDownPaymentPercent(Number(event.target.value))}
              className="mt-2 w-full accent-[#8B634B]"
            />
            <p className="text-[11px] tabular-nums text-[#4A3025]/55">
              {formatRupiah(safePrice * downPaymentPercent / 100)}
            </p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="quick-mortgage-tenor" className="text-xs font-semibold text-[#4A3025]">Tenor</label>
            <select
              id="quick-mortgage-tenor"
              value={tenorYears}
              onChange={(event) => setTenorYears(Number(event.target.value))}
              className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 px-3 py-2.5 text-sm text-[#4A3025] outline-none focus:border-[#8B634B]"
            >
              {[5, 10, 15, 20].map((years) => (
                <option key={years} value={years}>{years} tahun</option>
              ))}
            </select>
            <p className="text-[11px] text-[#4A3025]/55">Bunga asumsi FLPP 5% fixed</p>
          </div>
          <div className="rounded-xl bg-[#F5EFE6]/70 px-4 py-3">
            <p className="text-xs text-[#4A3025]/65">Estimasi Cicilan per Bulan</p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums text-[#8B634B]">
              {formatRupiah(monthlyPayment)}
            </p>
            <p className="mt-1 text-[11px] text-[#4A3025]/55">Pinjaman pokok {formatRupiah(principal)}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6D5C3]/80 pt-4">
        <p className="text-xs leading-5 text-[#4A3025]/60">
          Estimasi ilustratif dengan metode anuitas; belum termasuk biaya dan mengikuti persetujuan bank.
        </p>
        {estate ? (
          <button
            type="button"
            onClick={() => onViewDetail(estate)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B634B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A3025]"
          >
            <Home className="h-4 w-4" />
            Buka Detail Perumahan
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : onBrowseMap ? (
          <button
            type="button"
            onClick={onBrowseMap}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B634B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A3025]"
          >
            <Home className="h-4 w-4" />
            Jelajahi Perumahan
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </section>
  );
}
