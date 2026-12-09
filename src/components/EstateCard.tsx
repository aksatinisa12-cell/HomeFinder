import { useState } from 'react';
import { MapPin, Home, CheckCircle2, AlertCircle, XCircle, ArrowRight, BadgeCheck } from 'lucide-react';
import { HousingEstate } from '../types';
import { formatRupiah } from '../utils/format';

interface EstateCardProps {
  estate: HousingEstate;
  onViewDetail: (id: number, estate?: HousingEstate) => void;
}

export function EstateCard({ estate, onViewDetail }: EstateCardProps) {
  const [imgError, setImgError] = useState(false);

  const status = estate.availability_summary || 'Tersedia';
  const StatusIcon =
    status === 'Tersedia' ? CheckCircle2 : status === 'Terbatas' ? AlertCircle : XCircle;
  const statusColor =
    status === 'Tersedia'
      ? 'text-[#2D6A4F]'
      : status === 'Terbatas'
      ? 'text-[#B45309]'
      : 'text-[#991B1B]';
  const promoLabel = estate.is_featured
    ? 'Unggulan'
    : estate.promo_label && estate.promo_label !== 'Tersedia'
      ? estate.promo_label.replace('Featured / ', '')
      : '';

  return (
    <article className="bg-white rounded-xl border border-[#E6D5C3] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5">
      <div className="aspect-[4/3] w-full bg-[#E6D5C3] relative overflow-hidden">
        {promoLabel && (
          <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-[#D4A64A] px-3 py-1.5 text-xs font-bold text-[#3F2B1D] shadow">
            <BadgeCheck className="h-3.5 w-3.5" />
            {promoLabel}
          </span>
        )}
        {!imgError && estate.image_url ? (
          <img
            src={estate.image_url}
            alt={estate.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#E6D5C3] to-[#F5EFE6] text-[#8B634B] p-6 text-center">
            <Home className="w-10 h-10 mb-2 opacity-75" />
            <span className="text-sm font-medium text-[#4A3025]">{estate.name}</span>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#8B634B]">
            <span className="font-medium truncate">{estate.city}</span>
            <span aria-hidden="true">·</span>
            <span className={`inline-flex items-center gap-1 font-medium shrink-0 ${statusColor}`}>
              <StatusIcon className="w-3.5 h-3.5" />
              {status}
            </span>
          </div>

          <h3 className="font-display text-xl font-semibold text-[#4A3025] leading-snug">
            {estate.name}
          </h3>

          <p className="text-sm text-[#4A3025]/75 flex items-start gap-1.5 line-clamp-2">
            <MapPin className="w-4 h-4 text-[#8B634B] shrink-0 mt-0.5" />
            <span>{estate.address}</span>
          </p>

          {estate.unit_types && (
            <p className="text-xs text-[#4A3025]/70 line-clamp-1">
              Tipe: {estate.unit_types}
            </p>
          )}
        </div>

        <div className="pt-4 border-t border-[#E6D5C3]/70 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#4A3025]/65">Harga mulai dari</p>
            <p className="text-base font-bold text-[#8B634B] tabular-nums">
              {formatRupiah(estate.min_price)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onViewDetail(estate.id, estate)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lihat Detail
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
