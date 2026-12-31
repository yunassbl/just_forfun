const COLORS = ["yellow", "blue", "red", "gray", "green"];

export function ballColor(number) {
  return `--ball-${COLORS[Math.floor((number - 1) / 10)]}`;
}
