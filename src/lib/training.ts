// Names are entry shortcuts, not prescribed workouts or training targets.
export const trainingGroups = [
  {
    name: 'อก',
    exercises: ['Bench Press', 'Dumbbell Press', 'Incline Dumbbell Press', 'Chest Fly', 'วิดพื้น'],
  },
  {
    name: 'หลัง',
    exercises: ['Lat Pulldown', 'Seated Cable Row', 'Dumbbell Row', 'Barbell Row', 'Pull-up'],
  },
  {
    name: 'ขาและสะโพก',
    exercises: [
      'Squat',
      'Leg Press',
      'Lunge',
      'Romanian Deadlift',
      'Hip Thrust',
      'Leg Curl',
      'Calf Raise',
    ],
  },
  { name: 'ไหล่', exercises: ['Shoulder Press', 'Lateral Raise', 'Rear Delt Fly', 'Face Pull'] },
  {
    name: 'แขน',
    exercises: ['Biceps Curl', 'Hammer Curl', 'Triceps Pushdown', 'Overhead Triceps Extension'],
  },
  {
    name: 'แกนกลางและทั้งตัว',
    exercises: ['Crunch', 'Leg Raise', 'Cable Crunch', 'Deadlift', 'Kettlebell Swing'],
  },
] as const

export const trainingNames: readonly string[] = trainingGroups.flatMap((group) => [
  ...group.exercises,
])
