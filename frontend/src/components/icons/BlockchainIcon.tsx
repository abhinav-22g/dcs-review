export function BlockchainIcon({ className = 'w-8 h-8' }: { className?: string }) {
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
      <rect x="3" y="11" width="7" height="7" rx="1"></rect>
      <rect x="14" y="11" width="7" height="7" rx="1"></rect>
      <rect x="3" y="2" width="7" height="7" rx="1"></rect>
      <path d="M10 15v2"></path>
      <path d="M14 9V7"></path>
    </svg>
  )
}
