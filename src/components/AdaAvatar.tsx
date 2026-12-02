/** Avatar mínimo e neutro (sem género nem idade): um círculo duplo com um ponto, como um "olhar atento". */
export function AdaAvatar({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="18" fill="#1E3A5F" />
      <circle cx="32" cy="32" r="16" fill="none" stroke="#F4C95D" strokeWidth="5" />
      <circle cx="32" cy="32" r="5" fill="#2DD4BF" />
    </svg>
  );
}
