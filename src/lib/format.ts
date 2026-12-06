const dateTime = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
})
const dateOnly = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))

// Colunas "date" chegam como "AAAA-MM-DD"; evita o deslocamento de fuso.
export const formatDate = (d: string) => {
  const [y, m, day] = d.split('-').map(Number)
  return dateOnly.format(new Date(y, m - 1, day))
}

// Valor de <input type="datetime-local"> para ISO com fuso.
export const localInputToIso = (v: string) => new Date(v).toISOString()

// Data local (AAAA-MM-DD) de um timestamp, para comparar com indisponibilidades.
export const isoToLocalDate = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const todayLocal = () => isoToLocalDate(new Date().toISOString())

export const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  declined: 'Recusado',
}

export const STATUS_CLASS: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-emerald-100 text-emerald-800',
  declined: 'bg-rose-100 text-rose-800',
}
