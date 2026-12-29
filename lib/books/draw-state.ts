// Longer than three five-minute tries. Past this the job is lost, so let the person retry.
const STUCK_MS = 20 * 60 * 1000;

export function isDrawing({ drawState, drawStartedAt }: { drawState: string; drawStartedAt: Date | null }) {
  return drawState === "drawing" && drawStartedAt !== null && Date.now() - drawStartedAt.getTime() < STUCK_MS;
}
