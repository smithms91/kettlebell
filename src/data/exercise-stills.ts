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
  { id: 17, slug: "gorilla-row", src: "/exercises/gorilla-row.jpg", alt: "Gorilla row with one kettlebell on the floor and the other pulled up" },
  { id: 18, slug: "renegade-row", src: "/exercises/renegade-row.jpg", alt: "Plank row with one kettlebell lifted and the other hand on a kettlebell" },
  { id: 19, slug: "upright-row", src: "/exercises/upright-row.jpg", alt: "Upright row with the kettlebell pulled to the upper chest" },
  { id: 20, slug: "biceps-curl", src: "/exercises/biceps-curl.jpg", alt: "Curl with a kettlebell in each hand at shoulder height" },
  { id: 21, slug: "turkish-get-up", src: "/exercises/turkish-get-up.jpg", alt: "Turkish get-up starting on the floor with one kettlebell locked overhead" },
  { id: 22, slug: "windmill", src: "/exercises/windmill.jpg", alt: "Windmill with one kettlebell overhead and the other hand at the ankle" },
  { id: 23, slug: "russian-twist", src: "/exercises/russian-twist.jpg", alt: "Seated twist with a kettlebell held at the hip" },
  { id: 24, slug: "halo", src: "/exercises/halo.jpg", alt: "Halo with the kettlebell behind the head" },
  { id: 25, slug: "sit-up", src: "/exercises/sit-up.jpg", alt: "Sit-up with a kettlebell held at the chest" },
  { id: 26, slug: "dead-bug", src: "/exercises/dead-bug.jpg", alt: "Dead bug curled up with both hands on one kettlebell over the chest and both feet up" },
  { id: 27, slug: "plank-pull-through", src: "/exercises/plank-pull-through.jpg", alt: "Plank while dragging a kettlebell under the chest" },
  { id: 28, slug: "suitcase-carry", src: "/exercises/suitcase-carry.jpg", alt: "Walking with one kettlebell at the side" },
  { id: 29, slug: "double-front-rack-carry", src: "/exercises/double-front-rack-carry.jpg", alt: "Walking with a kettlebell racked at each shoulder" },
  { id: 30, slug: "overhead-carry", src: "/exercises/overhead-carry.jpg", alt: "Walking with one kettlebell locked overhead" },
  { id: 31, slug: "two-hand-swing", src: "/exercises/two-hand-swing.jpg", alt: "Two-hand swing with the kettlebell floating at chest height" },
  { id: 32, slug: "single-arm-swing", src: "/exercises/single-arm-swing.jpg", alt: "Single-arm swing with the kettlebell floating at chest height" },
  { id: 33, slug: "alternating-swing", src: "/exercises/alternating-swing.jpg", alt: "Alternating swing at the handoff with the kettlebell at chest height" },
  { id: 34, slug: "clean", src: "/exercises/clean.jpg", alt: "Clean finished with the kettlebell racked at the shoulder" },
  { id: 35, slug: "single-arm-snatch", src: "/exercises/single-arm-snatch.jpg", alt: "Single-arm snatch finished with the kettlebell locked overhead" },
  { id: 36, slug: "clean-and-press", src: "/exercises/clean-and-press.jpg", alt: "Clean and press finished with one kettlebell locked overhead" },
  { id: 37, slug: "double-kb-clean", src: "/exercises/double-kb-clean.jpg", alt: "Double clean finished with a kettlebell racked at each shoulder" },
  { id: 38, slug: "thruster", src: "/exercises/thruster.jpg", alt: "Thruster finished with a kettlebell locked overhead in each hand" },
  { id: 39, slug: "high-pull", src: "/exercises/high-pull.jpg", alt: "High pull with the elbow up and the kettlebell at the chin" },
  { id: 40, slug: "burpee-to-deadlift", src: "/exercises/burpee-to-deadlift.jpg", alt: "Burpee to deadlift with both hands on a kettlebell at the floor" },
  { id: 41, slug: "lateral-lunge", src: "/exercises/lateral-lunge.jpg", alt: "Side lunge with one knee bent, the other leg straight, and a kettlebell at the chest" },
  { id: 42, slug: "cossack-squat", src: "/exercises/cossack-squat.jpg", alt: "Deep side squat with one leg straight and a kettlebell at the chest" },
  { id: 43, slug: "lateral-step-up", src: "/exercises/lateral-step-up.jpg", alt: "Side step onto a box with a kettlebell at the chest" },
  { id: 44, slug: "single-leg-deadlift", src: "/exercises/single-leg-deadlift.jpg", alt: "Single-leg hinge with the free leg back and the kettlebell by the standing foot" },
  { id: 45, slug: "rotational-deadlift", src: "/exercises/rotational-deadlift.jpg", alt: "Hinge with the torso turned and the kettlebell outside one foot" },
  { id: 46, slug: "around-the-body-pass", src: "/exercises/around-the-body-pass.jpg", alt: "Kettlebell passing behind the low back" },
  { id: 47, slug: "figure-eight", src: "/exercises/figure-eight.jpg", alt: "Kettlebell passing between the legs" },
  { id: 48, slug: "lunge-with-rotation", src: "/exercises/lunge-with-rotation.jpg", alt: "Lunge with the chest turned and a kettlebell at the chest" },
  { id: 49, slug: "single-arm-front-rack-reverse-lunge", src: "/exercises/single-arm-front-rack-reverse-lunge.jpg", alt: "Reverse lunge with one kettlebell racked at the shoulder" },
  { id: 50, slug: "split-stance-row", src: "/exercises/split-stance-row.jpg", alt: "Split stance with the kettlebell pulled up to the hip" },
  { id: 51, slug: "farmers-carry", src: "/exercises/farmers-carry.jpg", alt: "Walking with a kettlebell in each hand" },
  { id: 52, slug: "bottoms-up-press", src: "/exercises/bottoms-up-press.jpg", alt: "Bottoms-up hold with the kettlebell balanced on the fist" },
  { id: 53, slug: "bottoms-up-carry", src: "/exercises/bottoms-up-carry.jpg", alt: "Walking with one kettlebell balanced bottoms-up beside the head" },
  { id: 54, slug: "pullover", src: "/exercises/pullover.jpg", alt: "Lying pullover with both arms reaching behind the head and the kettlebell near the floor" },
  { id: 55, slug: "triceps-extension", src: "/exercises/triceps-extension.jpg", alt: "Standing triceps extension with the kettlebell behind the head" },
  { id: 56, slug: "lateral-raise", src: "/exercises/lateral-raise.jpg", alt: "Lateral raise with the arms out at shoulder height and a kettlebell in each hand" },
  { id: 58, slug: "glute-bridge", src: "/exercises/glute-bridge.jpg", alt: "Glute bridge with the hips up and a kettlebell resting on the hips" },
  { id: 59, slug: "hip-thrust", src: "/exercises/hip-thrust.jpg", alt: "Hip thrust with the upper back on a bench and a kettlebell on the hips" },
  { id: 60, slug: "single-leg-glute-bridge", src: "/exercises/single-leg-glute-bridge.jpg", alt: "Single-leg glute bridge with one leg up and a kettlebell on the hips" },
  { id: 1000, slug: "double-front-squat", src: "/exercises/double-front-squat.jpg", alt: "Deep squat with a kettlebell racked at each shoulder" },
  { id: 1001, slug: "single-arm-front-squat", src: "/exercises/single-arm-front-squat.jpg", alt: "Deep squat with one kettlebell racked at the shoulder" },
  { id: 1002, slug: "goblet-good-morning", src: "/exercises/goblet-good-morning.jpg", alt: "Hip hinge with a kettlebell held at the chest" },
  { id: 1003, slug: "suitcase-deadlift", src: "/exercises/suitcase-deadlift.jpg", alt: "Hinge with one kettlebell on the floor beside the foot" },
  { id: 1004, slug: "sumo-deadlift", src: "/exercises/sumo-deadlift.jpg", alt: "Wide stance with both hands on a kettlebell between the feet" },
] as const satisfies readonly { id: number; slug: string; src: string; alt: string }[];

const bySlug = new Map<string, ExerciseStill>(stills.map(({ slug, src, alt }) => [slug, { src, alt }]));
const byId = new Map<number, ExerciseStill>(stills.map(({ id, src, alt }) => [id, { src, alt }]));

export function exerciseStill(exercise: { id: number; slug: string }): ExerciseStill | undefined {
  return bySlug.get(exercise.slug) ?? byId.get(exercise.id);
}
