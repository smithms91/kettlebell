// Side-view poses for the sample slugs and their stable custom workout IDs.
type Point = [number, number];
type Pose = {
  head: Point;
  shoulder: Point;
  hip: Point;
  knee: Point;
  backKnee?: Point;
  backFoot?: Point;
  elbow: Point;
  hand: Point;
};

const standing: Pose = {
  head: [70, 20], shoulder: [70, 40], hip: [70, 88], knee: [70, 119],
  elbow: [76, 66], hand: [80, 92],
};
const hinge: Pose = {
  head: [100, 55], shoulder: [87, 69], hip: [47, 98], knee: [78, 120],
  elbow: [86, 95], hand: [85, 121],
};
const rack: Pose = { ...standing, elbow: [84, 64], hand: [98, 40] };
const lunge: Pose = {
  head: [44, 52], shoulder: [44, 72], hip: [40, 119], knee: [71, 119],
  backKnee: [35, 148], backFoot: [9, 152], elbow: [58, 96], hand: [72, 72],
};
const stride: Pose = { ...standing, backKnee: [91, 111], backFoot: [93, 142] };
const loops: Record<string, Pose[]> = {
  "kettlebell-deadlift": [hinge, standing],
  "romanian-deadlift": [standing, { ...hinge, hip: [42, 85], knee: [75, 116], shoulder: [85, 59], head: [100, 46], elbow: [85, 85], hand: [85, 111] }],
  "goblet-squat": [rack, { head: [79, 64], shoulder: [73, 82], hip: [47, 123], knee: [86, 119], elbow: [83, 105], hand: [99, 82] }],
  "single-arm-row": [hinge, { ...hinge, elbow: [60, 70], hand: [71, 92] }],
  "two-hand-swing": [{ ...hinge, elbow: [62, 82], hand: [38, 94] }, standing, { ...standing, elbow: [97, 40], hand: [124, 40] }],
  "suitcase-carry": [standing, stride],
  "goblet-march": [rack, { ...rack, backKnee: [101, 90], backFoot: [99, 124] }],
  "goblet-reverse-lunge": [rack, lunge],
  "single-arm-front-rack-reverse-lunge": [rack, lunge],
};
const slugs: Record<number, string> = {
  1: "goblet-squat", 3: "romanian-deadlift", 4: "kettlebell-deadlift", 6: "goblet-reverse-lunge",
  16: "single-arm-row", 28: "suitcase-carry", 31: "two-hand-swing", 49: "single-arm-front-rack-reverse-lunge",
};

function body({ head, shoulder, hip, knee, elbow, hand }: Pose) {
  return `M${head} L${shoulder} ${hip} ${knee} 70,152 86,152 M${shoulder} L${elbow} ${hand}`;
}

export function hasMovementPreview(movement: string | number) {
  const slug = typeof movement === "number" ? slugs[movement] : movement;
  return Boolean(loops[slug]);
}

export function MovementLoop({ movement, running }: { movement: string | number; running: boolean }) {
  const slug = typeof movement === "number" ? slugs[movement] : movement;
  const poses = loops[slug];
  if (!poses) return null;
  const [from] = poses;
  const frames = [...poses, ...poses.slice(0, -1).reverse()];
  const timing = { dur: "3s", repeatCount: "indefinite" };
  return (
    <svg className="movement-loop" viewBox="0 0 160 164" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 158H136" stroke="var(--line)" strokeWidth="2" />
      {poses.some(p => p.backFoot) && (
        <path d="M70 88L70 119 70 152" stroke="var(--subtle)" strokeWidth="9">
          {running && <animate attributeName="d" values={frames.map(p =>
            `M${p.hip}L${p.backKnee ?? p.knee} ${p.backFoot ?? [70, 152]}`).join(";")} {...timing} />}
        </path>
      )}
      <path d={body(from)} stroke="currentColor" strokeWidth="10">
        {running && <animate attributeName="d" values={frames.map(body).join(";")} {...timing} />}
      </path>
      <g transform={`translate(${from.head})`}>
        {running && <animateTransform attributeName="transform" type="translate" values={frames.map(p => p.head).join(";")} {...timing} />}
        <circle r="11" fill="currentColor" />
      </g>
      <g transform={`translate(${from.hand})`}>
        {running && <animateTransform attributeName="transform" type="translate" values={frames.map(p => p.hand).join(";")} {...timing} />}
        <path d="M-6 10Q-11 -3 0 0Q11 -3 6 10" stroke="var(--accent)" strokeWidth="4" />
        <circle cy="18" r="10" fill="var(--accent)" />
      </g>
    </svg>
  );
}
