// * en-US, because en-GB abbreviates September as "Sept".
const monthFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

// * A YYYY-MM date reads as "Mar 2024", and a YYYY date as it is.
export const dateName = (date: string) =>
  date.length === 4 ? date : monthFormat.format(new Date(`${date}-01`));

export const periodName = (start: string, end: string | null) =>
  `${dateName(start)} to ${end ? dateName(end) : 'present'}`;
