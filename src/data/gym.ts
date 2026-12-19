// Salondaki ekipmana göre hareket uyarlaması.
//
// Salonda olanlar: bench press istasyonu, düz ve ayarlı sehpalar, dambıl rafı,
// Smith machine, çok istasyonlu kablo makinesi, power rack, barfiks/dips
// istasyonu, lat pulldown / oturarak row makinesi, dips sehpası, hip thrust
// makinesi, shoulder press makinesi, pec deck, hyperextension sehpası, oturarak
// leg press, lying leg curl, leg extension ve kardiyo aletleri. Sonradan
// eklenenler: EZ bar, calf raise için basamak, kablo aparatları (düz bar,
// ortası dönen düz bar, V-bar, halat) ve barfiks/dips için ağırlık kemeri.
//
// Olmayanlar: preacher sehpası. Listede olmadığı için yok saydıklarımız: ab
// wheel, hack squat, seated leg curl, calf makineleri, göğüs press / row /
// shrug / crunch makineleri, hip abduction / adduction makineleri, T-bar row, GHD.

/** Salondaki aletler; koça verilen bilgi için. */
export const GYM_EQUIPMENT = [
  'bench press istasyonu',
  'düz ve ayarlı sehpalar',
  'dambıl rafı',
  'Smith machine',
  'çok istasyonlu kablo makinesi (düz bar, ortası dönen düz bar, V-bar, halat aparatları)',
  'power rack',
  'barfiks/dips istasyonu ve ağırlık kemeri',
  'lat pulldown / oturarak row makinesi',
  'dips sehpası',
  'hip thrust makinesi',
  'shoulder press makinesi',
  'pec deck',
  'hyperextension sehpası',
  'oturarak leg press',
  'lying leg curl',
  'leg extension',
  'EZ bar',
  'calf raise için basamak',
  'kondisyon bisikleti, kürek makinesi, koşu bandı',
]

/** Salonda olmadığı bilinen ya da varsayılan aletler. */
export const GYM_MISSING =
  'Kesin yok: preacher sehpası. Listede olmadığı için yok sayılanlar: ab wheel, hack squat, seated leg curl, calf makineleri, göğüs press / row / shrug / crunch makineleri, hip abduction / adduction makineleri, T-bar row, GHD.'

export interface GymSwap {
  /** Yerine yapılacak hareket. */
  use: string
  /** Alternatifler (salonda yapılabilenler). */
  alternatives: string[]
  /** Neden değiştiğini anlatan kısa not. */
  why: string
  /**
   * Programdaki notun yerine geçen not (Türkçe). Asıl hareketin notu yeni
   * harekete uymuyorsa verilir; boş metin notu kaldırır.
   */
  notes?: string
}

/** Programdaki asıl hareket salonda yapılamıyorsa yerine geçen hareket. */
export const GYM_SWAPS: Record<string, GymSwap> = {
  'Standing Calf Raise': {
    use: 'Smith Machine Calf Raise',
    alternatives: ['Leg Press Calf Press', 'Single-Leg DB Calf Raise'],
    why: 'Ayakta calf makinesi yok. Smith barın altında, ayak ucun basamağın üstünde aynı hareketi yap.',
  },
  'Seated Leg Curl': {
    use: 'Lying Leg Curl',
    alternatives: ['Nordic Ham Curl'],
    why: 'Oturarak leg curl yok, programın kendi alternatifi olan lying leg curl kullanılıyor.',
    notes: 'Makineyi aşağıda en çok gerilmeyi hissedeceğin şekilde ayarla. Bükerken kalçanın kalkmasına izin verme.',
  },
  'Chest-Supported Machine Row': {
    use: 'Incline Chest-Supported DB Row',
    alternatives: ['Single-Arm DB Row', 'Smith Machine Row'],
    why: 'Göğüs destekli row makinesi yok. Ayarlı sehpayı 30-45 dereceye getirip göğsünü daya.',
  },
  'Chest-Supported T-Bar Row': {
    use: 'Incline Chest-Supported DB Row',
    alternatives: ['Single-Arm DB Row', 'Smith Machine Row'],
    why: 'T-bar row yok. Ayarlı sehpayı 30-45 dereceye getirip göğsünü daya.',
  },
  'Machine Shrug': {
    use: 'Cable Paused Shrug-In',
    alternatives: ['DB Shrug'],
    why: 'Shrug makinesi yok, programın kendi alternatifi olan kablo shrug kullanılıyor.',
    notes:
      'Omuzlarını yukarı ve içe doğru kaldır, "kulaklarına kadar" çektiğini düşün. Her tekrarın tepesinde (sıkışmada) 1-2 saniye, en altında (gerilmede) yine 1-2 saniye bekle.',
  },
  'Machine Preacher Curl': {
    use: 'Single-Arm DB Preacher Curl (Incline Bench)',
    alternatives: ['DB Concentration Curl', 'Concentration Cable Curl'],
    why: 'Preacher sehpası yok. Ayarlı sehpanın sırt kısmını dik açıya getirip kolunu üstüne daya.',
  },
  'Machine Chest Press': {
    use: 'Smith Machine Bench Press',
    alternatives: ['DB Bench Press', 'Barbell Bench Press'],
    why: 'Göğüs press makinesi yok. Smith, son seti tükenişe güvenle götürmeni sağlar.',
  },
  'Machine Hip Adduction': {
    use: 'Cable Hip Adduction',
    alternatives: ['Copenhagen Hip Adduction'],
    why: 'Adduction makinesi yok, programın kendi alternatifi olan kablo kullanılıyor (ayak bileği bandıyla).',
  },
  'Machine Hip Abduction': {
    use: 'Cable Hip Abduction',
    alternatives: ['Side-Lying Hip Abduction'],
    why: 'Abduction makinesi yok, programın kendi alternatifi olan kablo kullanılıyor (ayak bileği bandıyla).',
    // Programdaki not makinenin pedlerini anlatıyor, kabloya uymuyor.
    notes: '',
  },
  'Machine Crunch': {
    use: 'Cable Crunch',
    alternatives: ['Decline Weighted Crunch'],
    why: 'Crunch makinesi yok, programın kendi alternatifi olan cable crunch kullanılıyor.',
  },
  'Ab Wheel Rollout': {
    use: 'Barbell Rollout',
    alternatives: ['Long-Lever Plank'],
    why: 'Ab wheel yok. Yuvarlak plakalı bir barı tekerlek gibi kullan.',
  },
  'Hack Squat': {
    use: 'Smith Machine Squat',
    alternatives: ['Leg Press', 'High-Bar Back Squat'],
    why: 'Hack squat yok. Smith squat aynı şekilde sabit ve quadriceps ağırlıklı.',
  },
}

/** Salonda yapılamayan, alternatif listesinden çıkarılan hareketler. */
export const UNAVAILABLE = new Set([
  '45° Incline Machine Press',
  'Seated Leg Curl',
  'Seated Calf Raise',
  'Standing Calf Raise',
  'Machine Crunch',
  'Machine Shrug',
  'Machine Chest Press',
  'Machine Preacher Curl',
  'Machine Hip Adduction',
  'Machine Hip Abduction',
  'Chest-Supported Machine Row',
  'Chest-Supported T-Bar Row',
  'Hack Squat',
  'EZ-Bar Preacher Curl',
  'DB Preacher Curl',
  'Hammer Preacher Curl',
  'Lean-Back Machine Pulldown',
  'Glute-Ham Raise',
  'Swiss Ball Rollout',
  'Ab Wheel Rollout',
  'Lateral Band Walk',
])

/** Son set tekniklerinin kısa Türkçe açıklaması. */
export const TECHNIQUES: Record<string, string> = {
  Failure: 'Son seti, tekniğin bozulmadan bir tekrar daha yapamayacağın noktaya kadar götür.',
  'Failure + LLPs (Extend set)':
    'Tükenişe gelince durma: hareketin esneme tarafındaki yarısında kısmi tekrarlarla seti uzat.',
  'Myo-reps':
    'Tükenişe kadar bir set yap, 3-5 derin nefes dinlen, aynı ağırlıkla birkaç tekrarlık mini setlerle devam et.',
  'Static Stretch (30s)': 'Son setten sonra ağırlığı en esnemiş pozisyonda 30 saniye tut.',
}
