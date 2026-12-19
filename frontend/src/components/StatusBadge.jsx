import { CheckCircle2, Clock, AlertTriangle } from 'lucide-react';

export default function StatusBadge({ status }) {
  const config = {
    VERIFIED: {
      label: 'Berhasil (Sesuai)',
      style: 'bg-green-100 text-green-800 border-green-300',
      icon: CheckCircle2,
    },
    PENDING: {
      label: 'Belum Terkonfirmasi',
      style: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      icon: Clock,
    },
    MISMATCH: {
      label: 'Nominal Tidak Sesuai',
      style: 'bg-red-100 text-red-800 border-red-300',
      icon: AlertTriangle,
    },
  };

  const current = config[status] || config.PENDING;
  const Icon = current.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${current.style}`}>
      <Icon size={14} />
      {current.label}
    </span>
  );
}