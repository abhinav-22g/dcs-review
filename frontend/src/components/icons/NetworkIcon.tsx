export function NetworkIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="1"></circle>
      <circle cx="19" cy="12" r="1"></circle>
      <circle cx="5" cy="12" r="1"></circle>
      <circle cx="12" cy="5" r="1"></circle>
      <circle cx="12" cy="19" r="1"></circle>
      <line x1="12" y1="12" x2="19" y2="12"></line>
      <line x1="12" y1="12" x2="5" y2="12"></line>
      <line x1="12" y1="12" x2="12" y2="5"></line>
      <line x1="12" y1="12" x2="12" y2="19"></line>
    </svg>
  )
}
