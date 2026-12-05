export function parseVideoDuration(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().toLowerCase();
  const clock = text.match(/^(\d+):([0-5]\d)$/);
  const numberWithUnit = text.match(/^(\d+(?:[.,]\d+)?)\s*(secondes?|s|minutes?|min|m)?$/);
  let seconds: number;
  if (clock) {
    seconds = Number(clock[1]) * 60 + Number(clock[2]);
  } else if (numberWithUnit) {
    seconds = Number(numberWithUnit[1].replace(",", "."));
    if (numberWithUnit[2]?.startsWith("m")) seconds *= 60;
  } else {
    return undefined;
  }
  return Number.isFinite(seconds) && seconds >= 1 ? seconds : undefined;
}
