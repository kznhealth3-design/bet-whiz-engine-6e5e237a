export function compactScore(score?: string | null) {
  if (!score) return null;

  const match = score.match(/(\d+)\s*[-:]\s*(\d+)/);
  return match ? `${match[1]}:${match[2]}` : score;
}