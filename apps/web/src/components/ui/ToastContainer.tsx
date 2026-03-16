import { useToastStore } from '../../store/toastStore';

export function ToastContainer() {
  const toasts = useToastStore((state) => state.toasts);
  const removeToast = useToastStore((state) => state.removeToast);

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => {
        let bgColor = 'bg-white';
        let borderColor = 'border-slate-200';
        let textColor = 'text-slate-800';

        if (t.type === 'error') {
          bgColor = 'bg-red-50';
          borderColor = 'border-red-200';
          textColor = 'text-red-700';
        } else if (t.type === 'success') {
          bgColor = 'bg-green-50';
          borderColor = 'border-green-200';
          textColor = 'text-green-700';
        } else if (t.type === 'warning') {
          bgColor = 'bg-yellow-50';
          borderColor = 'border-yellow-200';
          textColor = 'text-yellow-700';
        }

        return (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded shadow-md border ${bgColor} ${borderColor} ${textColor} transition-all duration-300 transform translate-y-0 opacity-100 flex items-center justify-between min-w-[200px]`}
          >
            <span>{t.message}</span>
            <button
              onClick={() => removeToast(t.id)}
              className="ml-4 opacity-50 hover:opacity-100 transition-opacity"
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
