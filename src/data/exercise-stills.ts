export type ExerciseStill = {
  src: string;
  alt: string;
};

// One pose per movement. Other catalog entries keep the pattern placeholder.
const stills = [
  { id: 1, slug: "goblet-squat", src: "/exercises/goblet-squat.jpg", alt: "Deep squat with a kettlebell held at the chest" },
  { id: 2, slug: "sumo-squat", src: "/exercises/sumo-squat.jpg", alt: "Wide-stance squat with a kettlebell held between the legs" },
  { id: 3, slug: "romanian-deadlift", src: "/exercises/romanian-deadlift.jpg", alt: "Hip hinge with a kettlebell hanging in front of the thighs" },
  { id: 4, slug: "kettlebell-deadlift", src: "/exercises/kettlebell-deadlift.jpg", alt: "Kettlebell deadlift with the bell at the floor" },
  { id: 5, slug: "single-leg-romanian-deadlift", src: "/exercises/single-leg-romanian-deadlift.jpg", alt: "Single-leg hinge with the free leg extended back and a kettlebell in one hand" },
  { id: 6, slug: "reverse-lunge", src: "/exercises/reverse-lunge.jpg", alt: "Lunge with the back knee lowered and a kettlebell held at the chest" },
  { id: 7, slug: "forward-lunge", src: "/exercises/forward-lunge.jpg", alt: "Forward lunge with a kettlebell held at the chest" },
  { id: 8, slug: "walking-lunge", src: "/exercises/walking-lunge.jpg", alt: "Walking lunge with the back foot off the floor and a kettlebell at the chest" },
  { id: 9, slug: "bulgarian-split-squat", src: "/exercises/bulgarian-split-squat.jpg", alt: "Split squat with the rear foot on a bench and a kettlebell at the chest" },
  { id: 10, slug: "step-up", src: "/exercises/step-up.jpg", alt: "Step up onto a box with a kettlebell held at the chest" },
  { id: 11, slug: "single-arm-overhead-press", src: "/exercises/single-arm-overhead-press.jpg", alt: "One kettlebell pressed overhead" },
  { id: 12, slug: "double-kb-overhead-press", src: "/exercises/double-kb-overhead-press.jpg", alt: "Two kettlebells pressed overhead" },
  { id: 13, slug: "kb-floor-press", src: "/exercises/kb-floor-press.jpg", alt: "Two kettlebells pressed up from the floor" },
  { id: 14, slug: "single-arm-floor-press", src: "/exercises/single-arm-floor-press.jpg", alt: "One kettlebell pressed up from the floor" },
  { id: 15, slug: "bent-over-row", src: "/exercises/bent-over-row.jpg", alt: "Bent-over row with a kettlebell in each hand" },
  { id: 16, slug: "single-arm-row", src: "/exercises/single-arm-row.jpg", alt: "Single-arm row with the free hand braced on the front leg" },
] as const satisfies readonly { id: number; slug: string; src: string; alt: string }[];

const bySlug = new Map<string, ExerciseStill>(stills.map(({ slug, src, alt }) => [slug, { src, alt }]));
const byId = new Map<number, ExerciseStill>(stills.map(({ id, src, alt }) => [id, { src, alt }]));

export function exerciseStill(exercise: { id: number; slug: string }): ExerciseStill | undefined {
  return bySlug.get(exercise.slug) ?? byId.get(exercise.id);
}
