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
] as const satisfies readonly { id: number; slug: string; src: string; alt: string }[];

const bySlug = new Map<string, ExerciseStill>(stills.map(({ slug, src, alt }) => [slug, { src, alt }]));
const byId = new Map<number, ExerciseStill>(stills.map(({ id, src, alt }) => [id, { src, alt }]));

export function exerciseStill(exercise: { id: number; slug: string }): ExerciseStill | undefined {
  return bySlug.get(exercise.slug) ?? byId.get(exercise.id);
}
