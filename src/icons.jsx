function Icon({ children }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const RingsIcon = () => (
  <svg
    className="rings"
    viewBox="0 0 64 48"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="24" cy="32" r="13" />
    <circle cx="40" cy="32" r="13" />
    <path d="M32 2v14M27.5 6.5h9" />
  </svg>
);

export const RefreshIcon = () => (
  <Icon>
    <path d="M20 11a8 8 0 1 0-2.3 6.7" />
    <path d="M20 4v7h-7" />
  </Icon>
);

export const InstallIcon = () => (
  <Icon>
    <path d="M12 4v11M7 11l5 5 5-5" />
    <path d="M5 20h14" />
  </Icon>
);

export const LockIcon = () => (
  <Icon>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Icon>
);
