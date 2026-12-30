export function SubzeroMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">
      <path d="M7 9h34v7L19 32h22v7H7v-7l22-16H7z" />
      <path d="M7 21h11L7 29zM41 19v8H30z" opacity=".55" />
    </svg>
  );
}
