// What each of the two writers can do in the shared session. The patient follows her plan; the owner builds her own
// training as she goes.
type SessionCapabilities = {
  /** Picks the kind of set (warm-up, drop, to failure) when she adds one. */
  setTypes: boolean;
  /** Adds an exercise that is only for this training. */
  extraExercises: boolean;
  /** Records and uploads videos of her exercises for her nutritionist to see. */
  video: boolean;
};

const patientCapabilities: SessionCapabilities = { setTypes: false, extraExercises: false, video: true };
const ownerCapabilities: SessionCapabilities = { setTypes: true, extraExercises: true, video: false };

export { ownerCapabilities, patientCapabilities };
export type { SessionCapabilities };
