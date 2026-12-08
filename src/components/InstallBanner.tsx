import { useState } from 'react'
import { Link } from 'react-router'
import { useInstall } from '../lib/install'
import { DownloadIcon } from './icons'

const KEY = 'syncro:install-banner-dismissed'

// Convite discreto para instalar; some depois de instalar ou dispensar.
export default function InstallBanner() {
  const { canPrompt, iosHint, prompt } = useInstall()
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(KEY) === '1')

  if (dismissed || (!canPrompt && !iosHint)) return null

  const dismiss = () => {
    localStorage.setItem(KEY, '1')
    setDismissed(true)
  }

  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-indigo-600 p-3 text-white shadow">
      <DownloadIcon className="shrink-0" />
      <p className="flex-1 text-sm">Instale o Syncro no seu celular para abrir como app.</p>
      {canPrompt ? (
        <button className="btn btn-sm bg-surface text-indigo-700" onClick={prompt}>Instalar</button>
      ) : (
        <Link to="/conta" className="btn btn-sm bg-surface text-indigo-700">Como?</Link>
      )}
      <button className="px-1 text-lg leading-none text-white/80" aria-label="Dispensar" onClick={dismiss}>×</button>
    </div>
  )
}
