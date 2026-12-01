export function formatMeetingUrlForOpen(
  link: string | undefined | null,
): string {
  const trimmed = link?.trim();
  if (!trimmed) {
    return '';
  }

  const formatted = trimmed.startsWith('http')
    ? trimmed
    : `https://${trimmed}`;

  try {
    new URL(formatted);
    return formatted;
  } catch {
    return '';
  }
}