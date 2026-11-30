export function formatRupiah(nominal: number | null | undefined): string {
  if (nominal === null || nominal === undefined || Number.isNaN(nominal)) {
    return 'Hubungi Pengembang';
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(nominal);
}

export function formatRingkasRupiah(nominal: number | null | undefined): string {
  if (!nominal) return 'Hubungi Pengembang';
  if (nominal >= 1_000_000_000) {
    const nilai = nominal / 1_000_000_000;
    return `Rp ${nilai % 1 === 0 ? nilai.toFixed(0) : nilai.toFixed(2).replace('.', ',')} Miliar`;
  }
  if (nominal >= 1_000_000) {
    const nilai = nominal / 1_000_000;
    return `Rp ${nilai % 1 === 0 ? nilai.toFixed(0) : nilai.toFixed(0)} Juta`;
  }
  return formatRupiah(nominal);
}

export function formatTanggalIndonesia(dateStr: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z');
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
