import type Anthropic from '@anthropic-ai/sdk'

// Veri modeli. Program yapısı, haftalara ve günlere bölünmüş, her egzersizin
// set/tekrar/RPE/dinlenme hedefi olan programları (ör. blok halinde ilerleyen
// 12 haftalık programlar) taşıyabilecek şekilde tasarlandı.

/** Bir program gününde bir egzersiz için verilen hedef. */
export interface ExercisePrescription {
  id: string
  name: string
  /** Son sete uygulanan yoğunluk tekniği, ör. "Failure", "Myo-reps". */
  technique?: string
  /** Isınma seti sayısı, metin olarak ("1-2" gibi aralıklar için). */
  warmupSets?: string
  /** Çalışma seti sayısı. */
  workingSets: number
  /** Hedef tekrar aralığı, ör. "6-8". */
  reps: string
  /** İlk setler için hedef RPE, ör. "~7-8". */
  earlyRpe?: string
  /** Son set için hedef RPE, ör. "~8-9" veya "10". */
  lastRpe?: string
  /** Dinlenme süresi, ör. "2-3 min". */
  rest?: string
  /** Alet doluysa yapılabilecek alternatif egzersizler. */
  substitutions?: string[]
  notes?: string
  /** Salonda olmadığı için değiştirilen, programdaki asıl hareket. */
  original?: string
}

export interface ProgramDay {
  id: string
  /** Ör. "Upper (Strength Focus)". */
  name: string
  exercises: ExercisePrescription[]
}

export interface ProgramWeek {
  /** 1'den başlayan hafta numarası. */
  number: number
  /** Haftanın ait olduğu blok, ör. "Foundation Block". */
  block?: string
  days: ProgramDay[]
}

export interface Program {
  id: string
  name: string
  description?: string
  weeks: ProgramWeek[]
  createdAt: string
  /** Uygulamayla gelen program. Silinemez, yeni sürümü çıkınca güncellenir. */
  builtin?: boolean
  seedVersion?: number
}

export interface LoggedSet {
  weight: number | null
  reps: number | null
  rpe: number | null
  warmup: boolean
  done: boolean
}

export interface LoggedExercise {
  id: string
  name: string
  /** Antrenman başlatıldığı andaki hedefin kopyası; program değişse de kayıt bozulmaz. */
  prescription?: ExercisePrescription
  sets: LoggedSet[]
  notes?: string
}

export interface Workout {
  id: string
  /** Başlangıç zamanı, ISO formatında. */
  startedAt: string
  /** Bitiş zamanı. Boşsa antrenman hâlâ sürüyor. */
  finishedAt?: string
  title: string
  programId?: string
  weekNumber?: number
  /** Haftadaki günün sırası, 0'dan başlar. */
  dayIndex?: number
  exercises: LoggedExercise[]
  notes?: string
  /** Uygulamayı denemek için üretilen kayıt; tek dokunuşla silinebilir. */
  demo?: boolean
}

/** Vücut ölçüsü kaydı. Tüm uzunluklar cm, ağırlık kg. */
export interface BodyEntry {
  id: string
  /** YYYY-MM-DD */
  date: string
  weight?: number
  bodyFat?: number
  waist?: number
  chest?: number
  arm?: number
  thigh?: number
  notes?: string
  /** Uygulamayı denemek için üretilen kayıt; tek dokunuşla silinebilir. */
  demo?: boolean
}

export interface Settings {
  key: 'settings'
  activeProgramId?: string
  /** FFMI hesabı için boy. */
  heightCm?: number
  /** Koça kendinden bahsettiğin not: yaş, hedef, sakatlık vb. */
  coachNotes?: string
  /** Günlük kalori ve makro hedefi. Boşsa varsayılan hedef geçerli. */
  nutritionTargets?: NutritionTargets
  /** Kalori hedefinin en son değiştirildiği gün (YYYY-MM-DD); kilo kuralı bundan sonrasına bakar. */
  targetsChangedAt?: string
  /** Kreatin kullanmaya başlanan gün (YYYY-MM-DD). İlk haftalarda su tutma kiloyu artırır. */
  creatineStart?: string
  /** Programda ileri atlama (ör. hazırlık bloğunu kısaltıp 6. haftaya geçmek). */
  programJump?: ProgramJump
}

/**
 * Programda sıradaki günü elle ileri alma. Bu andan sonra başlatılan bir
 * antrenman bitene kadar sıradaki gün burasıdır; sonra sıra buradan devam eder.
 */
export interface ProgramJump {
  programId: string
  weekNumber: number
  dayIndex: number
  /** Atlanmadan önceki sıradaki gün; atlanan günleri göstermek için. */
  fromWeek: number
  fromDayIndex?: number
  /** Atlamanın yapıldığı an, ISO. */
  at: string
}

/** Günlük hedef: kalori (kcal) ve gram cinsinden makrolar. */
export interface NutritionTargets {
  kcal: number
  protein: number
  fat: number
  carbs: number
}

/** Bir öğündeki tek yiyecek ya da içecek. */
export interface MealItem {
  name: string
  /** Miktar, serbest metin: "1 tabak (~250 g)". */
  amount?: string
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export interface Meal {
  id: string
  /** Öğünün yendiği gün, YYYY-MM-DD. */
  date: string
  /** Kaydedilme zamanı; gün içinde sıralamak için. */
  at: string
  name: string
  items: MealItem[]
  /** Küçük fotoğraf (JPEG data URL). */
  photo?: string
  /** Claude tahmin ettiyse ne kadar emin olduğu. */
  confidence?: 'low' | 'medium' | 'high'
  /** Claude'un tahminle ilgili notu. */
  note?: string
  /** Tahminin maliyeti, ABD doları. */
  costUsd?: number
  /** Uygulamayı denemek için üretilen kayıt; tek dokunuşla silinebilir. */
  demo?: boolean
}

/** Koç sohbetinde bir mesaj. */
export interface ChatEntry {
  role: 'user' | 'assistant'
  /**
   * Claude API'ye giden içerik bloklarının JSON hali. Cevaplarda thinking
   * blokları da dahil olduğu gibi saklanır, çünkü sonraki isteklerde
   * değiştirilmeden geri gönderilmeleri gerekir.
   */
  content: Anthropic.Beta.BetaContentBlockParam[]
  /** Ekranda gösterilen metin. */
  text: string
  at: string
  /** Bu mesajla birlikte Claude'a güncel veriler gönderildi. */
  withData?: boolean
  /** Cevabın tahmini maliyeti, ABD doları. */
  costUsd?: number
  /** Cevap durduruldu ya da yarıda kesildi. */
  cut?: boolean
  /** Bu soruya cevap alınamadı; gösterilecek hata. */
  error?: string
}

export interface Chat {
  id: string
  createdAt: string
  updatedAt: string
  /** İlk sorudan alınan başlık. */
  title: string
  entries: ChatEntry[]
  /** Claude'a en son gönderilen veri özeti; değişince yenisi eklenir. */
  lastContext?: string
  /** Açılış ekranındaki "Koça sor" ile o günün antrenmanı için istenen plan. */
  plan?: { date: string; weekNumber: number; dayIndex: number }
}

export const BODY_FIELDS = [
  { key: 'weight', label: 'Kilo', unit: 'kg' },
  { key: 'bodyFat', label: 'Yağ oranı', unit: '%' },
  { key: 'waist', label: 'Bel', unit: 'cm' },
  { key: 'chest', label: 'Göğüs', unit: 'cm' },
  { key: 'arm', label: 'Kol', unit: 'cm' },
  { key: 'thigh', label: 'Bacak', unit: 'cm' },
] as const

export type BodyField = (typeof BODY_FIELDS)[number]['key']
