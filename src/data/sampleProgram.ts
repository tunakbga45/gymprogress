import { parseProgram } from '../lib/backup'

// Uygulama boş açılmasın diye basit, genel bir örnek program.
// Kendi programını Program sekmesinden JSON olarak içe aktarabilirsin.
const upperA = {
  name: 'Üst Vücut A',
  exercises: [
    { name: 'Bench Press', warmupSets: '2', workingSets: 3, reps: '6-8', earlyRpe: '~7', lastRpe: '~8', rest: '3 min' },
    { name: 'Barbell Row', warmupSets: '1', workingSets: 3, reps: '8-10', earlyRpe: '~7', lastRpe: '~8', rest: '2 min' },
    { name: 'Overhead Press', warmupSets: '1', workingSets: 2, reps: '8-10', lastRpe: '~8', rest: '2 min' },
    { name: 'Lat Pulldown', workingSets: 2, reps: '10-12', lastRpe: '~9', rest: '90 sn' },
    { name: 'Dumbbell Curl', workingSets: 2, reps: '10-12', lastRpe: '~9', rest: '60 sn' },
    { name: 'Triceps Pushdown', workingSets: 2, reps: '10-12', lastRpe: '~9', rest: '60 sn' },
  ],
}
const lowerA = {
  name: 'Alt Vücut A',
  exercises: [
    { name: 'Squat', warmupSets: '3', workingSets: 3, reps: '5-7', earlyRpe: '~7', lastRpe: '~8', rest: '3-4 min' },
    { name: 'Romanian Deadlift', warmupSets: '1', workingSets: 3, reps: '8-10', lastRpe: '~8', rest: '2-3 min' },
    { name: 'Leg Extension', workingSets: 2, reps: '10-12', lastRpe: '~9', rest: '90 sn' },
    { name: 'Seated Leg Curl', workingSets: 2, reps: '10-12', lastRpe: '~9', rest: '90 sn' },
    { name: 'Standing Calf Raise', workingSets: 3, reps: '10-15', lastRpe: '~9', rest: '60 sn' },
  ],
}
const upperB = {
  name: 'Üst Vücut B',
  exercises: [
    { name: 'Incline Dumbbell Press', warmupSets: '1', workingSets: 3, reps: '8-10', lastRpe: '~8', rest: '2 min' },
    { name: 'Pull-Up', warmupSets: '1', workingSets: 3, reps: '6-10', lastRpe: '~8', rest: '2 min' },
    { name: 'Cable Lateral Raise', workingSets: 3, reps: '12-15', lastRpe: '~9', rest: '60 sn' },
    { name: 'Seated Cable Row', workingSets: 2, reps: '10-12', lastRpe: '~9', rest: '90 sn' },
    { name: 'Hammer Curl', workingSets: 2, reps: '10-12', lastRpe: '~9', rest: '60 sn' },
  ],
}
const lowerB = {
  name: 'Alt Vücut B',
  exercises: [
    { name: 'Deadlift', warmupSets: '3', workingSets: 2, reps: '4-6', earlyRpe: '~7', lastRpe: '~8', rest: '3-4 min' },
    { name: 'Leg Press', warmupSets: '1', workingSets: 3, reps: '10-12', lastRpe: '~8', rest: '2 min' },
    { name: 'Walking Lunge', workingSets: 2, reps: '10-12', lastRpe: '~8', rest: '90 sn' },
    { name: 'Hip Thrust', workingSets: 2, reps: '8-10', lastRpe: '~9', rest: '2 min' },
    { name: 'Seated Calf Raise', workingSets: 3, reps: '12-15', lastRpe: '~9', rest: '60 sn' },
  ],
}

export function createSampleProgram() {
  return parseProgram({
    name: 'Örnek Program (Üst/Alt, 4 gün)',
    description: 'Uygulamayı denemek için genel bir örnek. Kendi programını içe aktarınca bunu silebilirsin.',
    weeks: [1, 2, 3, 4].map((number) => ({
      number,
      block: number <= 2 ? 'Giriş' : 'Yükleme',
      days: [upperA, lowerA, upperB, lowerB],
    })),
  })
}
