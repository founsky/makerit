'use client'

export function LogoutButton() {
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' })
        window.location.href = '/'
      }}
      className="text-sm text-slate-500 hover:text-red-600"
    >
      Déconnexion
    </button>
  )
}
