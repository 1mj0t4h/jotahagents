const PATHS: Record<string, string> = {
  search: "M11 4a7 7 0 1 0 4.2 12.6l4.1 4.1 1.4-1.4-4.1-4.1A7 7 0 0 0 11 4Zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z",
  plus: "M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z",
  send: "M4 12 20 4l-4 16-4-6-8-2Zm8 1.5 2.2 3.3L16.9 7 6.6 11.7Z",
  panel: "M4 5h16v14H4V5Zm2 2v10h8V7H6Zm10 0v10h2V7h-2Z",
  close: "m6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z",
  back: "M15.4 5 9.4 12l6 7-1.5 1.3L6.8 12l7.1-8.3z",
  settings:
    "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8.4 4.6-.1-1.1-.1-1.1 2-1.6-2-3.4-2.4 1a8 8 0 0 0-1.9-1.1L15.5 3h-4l-.4 2.6a8 8 0 0 0-1.9 1.1l-2.4-1-2 3.4 2 1.6a8 8 0 0 0 0 2.2l-2 1.6 2 3.4 2.4-1a8 8 0 0 0 1.9 1.1l.4 2.6h4l.4-2.6a8 8 0 0 0 1.9-1.1l2.4 1 2-3.4-2-1.6Z",
  plug: "M9 3v4H7v4a5 5 0 0 0 4 4.9V21h2v-5.1A5 5 0 0 0 17 11V7h-2V3h-2v4h-2V3H9Z",
  stop: "M7 7h10v10H7z",
  trash: "M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 12H7L6 9Z",
  agents:
    "M7 6a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm10 0a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM2 18c0-2.5 2.2-4 5-4s5 1.5 5 4v1H2v-1Zm10 0c0-2.5 2.2-4 5-4s5 1.5 5 4v1H12v-1Z",
};

export function Icon({ name, size = 18 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d={PATHS[name]} />
    </svg>
  );
}
