// PDF'teki hareket notlarının Türkçesi. Anahtar, bts.json'daki İngilizce not
// (birebir aynı yazılışla); bts.json PDF'in aslı olarak İngilizce kalır.

const PAUSE_PECS = 'Her tekrarın en altında, göğüsteki gerilimi bırakmadan 1 saniye bekle.'
const PAUSE_STRETCH = 'İstersen her tekrarın en gergin noktasında 0,5-1 saniye bekle.'
const PEC_DECK = 'Ellerini değil, dirseklerini birbirine yaklaştırmaya odaklan.'

export const NOTES_TR: Record<string, string> = {
  '1 second pause at the bottom of each rep while maintaining tension on the pecs': PAUSE_PECS,
  '1 second pause at the bottom of each rep while maintaining tension on the pecs.': PAUSE_PECS,
  'Do one set with low cable position, one set with medium-height cable position, and one height with a high cable position. If you only have one or two sets, choose the one or two cable positions you prefer.':
    'Bir seti makaralar aşağıdayken, birini orta yükseklikte, birini yukarıdayken yap. Bir ya da iki setin varsa, sevdiğin bir ya da iki makara yüksekliğini seç.',
  '1.5x shoulder width overhand grip. Slow 2-3 second negative. Feel your lats pulling apart on the way down.':
    'Omuz genişliğinin 1,5 katı, avuç içi önde tutuş. İnişi 2-3 saniyede yavaşça yap. Aşağı inerken kanat kaslarının (lat) gerildiğini hisset.',
  'Focus on squeezing your lateral delt to move the weight.':
    'Ağırlığı yan omuz kasını sıkarak kaldırmaya odaklan.',
  'Stand on a bumper plate. Focus on getting a big stretch and touch your stomach/chest on each rep!':
    'Bir plakanın üstüne çık. Aşağıda iyice gerilmeye odaklan ve her tekrarda barı karnına ya da göğsüne değdir!',
  'Optionally pause for 0.5-1 second in the stretched aspect of each rep': PAUSE_STRETCH,
  'Optionally pause for 0.5-1 second in the stretched aspect of each rep.': PAUSE_STRETCH,
  "If you have a left-right bicep size imbalance, do these 1 arm at a time, starting with the weaker arm. Take the weaker arm to the listed RPE. Then match the reps with the other arm (stop once you've matched the reps, even if the RPE is lower). If you don't have a size imbalance, do these both arms at the same time.":
    'Pazuların arasında boyut farkı varsa tek kolla, zayıf koldan başlayarak yap. Zayıf kolu yazan RPE\'ye kadar götür. Sonra diğer kolla aynı tekrar sayısını yap (RPE daha düşük kalsa bile tekrar sayısını yakalayınca dur). Boyut farkı yoksa iki kolu aynı anda çalıştır.',
  'Set the machine so that you get the biggest stretch possible at the bottom. Prevent your butt from popping up as you curl.':
    'Makineyi aşağıda en çok gerilmeyi hissedeceğin şekilde ayarla. Bükerken kalçanın kalkmasına izin verme.',
  'Once you are under the bar, set up your feet as you would a normal squat and then bring them forward ~3-6 inches. This will cause you to lean back into the bar slightly, allowing for a more upright squat, while also placing more tension on the quads. If your heels are raising at the bottom, you may need to bring your feet more forward. If your feet feel like they are slipping or your lower back is rounding at the bottom, try bringing your feet back a bit.':
    'Barın altına girince ayaklarını normal squattaki gibi yerleştir, sonra 8-15 cm öne al. Böylece bara hafifçe yaslanır, daha dik bir squat yaparsın ve yük ön bacağa (quadriceps) biner. Aşağıda topukların kalkıyorsa ayaklarını biraz daha öne al. Ayakların kayıyor gibiyse ya da aşağıda belin yuvarlanıyorsa ayaklarını biraz geri çek.',
  'To keep tension on the hamstrings, stop about 75% of the way to full lockout on each rep (i.e. stay in the bottom 3/4 of the range of motion).':
    'Arka bacaktaki gerilimi korumak için her tekrarda tam dikleşmeden, yolun yaklaşık %75\'inde dur (yani hareketin alt 3/4\'ünde kal).',
  'Set the seat back as far as it will go while still feeling comfortable. Grab the handles as hard as you can to pull your butt down into the seat. Use a 2-3 second negative. Feel your quads pulling apart on the negative.':
    'Koltuğu rahat kalabildiğin en geri konuma al. Kalçanı koltuğa bastırmak için tutacakları olabildiğince sıkı tut. İnişi 2-3 saniyede yap ve inerken ön bacağının gerildiğini hisset.',
  '1-2 second pause at the bottom of each rep. Instead of just going up onto your toes, think about rolling your ankle back and forth on the balls of your feet.':
    'Her tekrarın en altında 1-2 saniye bekle. Sadece parmak ucuna yükselmek yerine, ayak bileğini ayak tabanının ön kısmı üzerinde ileri geri yuvarladığını düşün.',
  'Round your lower back as you crunch. Maintain a mind-muscle connection with your 6-pack.':
    'Crunch yaparken belini yuvarla. Karın kaslarını hissederek çalış.',
  "Do these pulldowns with the handle more out in front of you, more like a cross between pullover and a pulldown. Focus on feeling your lats working more than the weight you're using.":
    'Tutacağı biraz daha önünde tutarak çek; hareket pullover ile pulldown arası bir şey gibi olsun. Kullandığın ağırlıktan çok kanat kaslarının çalıştığını hissetmeye odaklan.',
  'Flare elbows out at roughly 45° and squeeze your shoulder blades together hard at the top of each rep.':
    'Dirseklerini yaklaşık 45° dışa aç ve her tekrarın sonunda kürek kemiklerini sıkıca birbirine yaklaştır.',
  'Focus on squeezing your shoulder blades together, driving your elbows down and back.':
    'Kürek kemiklerini birbirine yaklaştırıp dirseklerini aşağı ve geriye sürmeye odaklan.',
  'Pause for 1-2 seconds in the squeeze of each rep. Contract the rear delts hard!':
    'Her tekrarın sıkışma noktasında 1-2 saniye bekle. Arka omzu sıkıca kas!',
  'Brief pause at the top of the bottom of ROM. Think about pulling your shoulders up to your ears!':
    'Hareketin tepesinde ve en altında kısa bir an bekle. Omuzlarını kulaklarına doğru çektiğini düşün!',
  'Set up the cable at the lowest position. Maintain constant tension on the biceps. Slow, controlled reps!':
    'Makarayı en alta ayarla. Pazudaki gerilimi hiç bırakma. Yavaş, kontrollü tekrarlar!',
  'Smooth, controlled reps. Mind-muscle connection with the biceps.':
    'Akıcı, kontrollü tekrarlar. Pazuyu hissederek çalış.',
  'Set up a comfortable arch, quick pause on the chest and explode up on each rep.':
    'Rahat bir bel kavisi kur. Her tekrarda barı göğsünde kısaca beklet, sonra patlayıcı şekilde it.',
  'Ensure that your elbows break at least 90°. Mind-muscle connection with your delts. Smooth, controlled reps.':
    'Dirseklerin en az 90° bükülsün. Omuz kaslarını hissederek çalış. Akıcı, kontrollü tekrarlar.',
  'All reps and sets are to be performed in the bottom half of the ROM. Focus on feeling a deep stretch in your pecs at the bottom of each rep.':
    'Tüm tekrar ve setleri hareketin alt yarısında yap. Her tekrarın altında göğsünde derin bir gerilme hissetmeye odaklan.',
  "There are two ways you can do this: upright or bent over. Choose the one that feels more comfortable for you. The main thing is that when you're in the full squeeze, your shoulder should be positioned back behind your torso.":
    'İki şekilde yapabilirsin: dik durarak ya da öne eğilerek. Hangisi rahat geliyorsa onu seç. Önemli olan, tam sıkıştığın noktada omzunun gövdenin gerisinde olması.',
  'Allow your lower back to round as you curl your legs up. 10-20 reps is a broad range on purpose: just go until you hit the listed RPE with controlled form.':
    'Bacaklarını yukarı kıvırırken belinin yuvarlanmasına izin ver. 10-20 tekrar bilerek geniş bir aralık: kontrollü formla yazan RPE\'ye ulaşana kadar devam et.',
  'Feet lower on the platform for more quad focus. Get as deep as you can without excessive back rounding. Control the negative and do a slight pause at the bottom of each rep.':
    'Ön bacağa odaklanmak için ayaklarını platformun alt kısmına koy. Belin fazla yuvarlanmadan inebildiğin kadar derine in. İnişi kontrol et ve her tekrarın altında kısaca bekle.',
  'Lean forward over the machine to get a maximum stretch in your hamstrings.':
    'Arka bacağı en çok germek için makinenin üzerine öne doğru eğil.',
  'Lower all the way down until your front thigh is parallel to the ground. Drive through your front heel on the way up.':
    'Ön uyluğun yere paralel olana kadar in. Kalkarken ön topuğundan it.',
  'Mind-muscle connection with your inner thighs. These are great for adding thigh mass from the front! Push them hard!':
    'İç bacak kaslarını hissederek çalış. Bacağa önden kütle eklemek için çok iyi bir hareket, sıkı yüklen!',
  'If possible, use pads to increase the range of motion on the machine. Lean forward and grab onto the machine rails to stretch the glutes further.':
    'Mümkünse pedlerle makinedeki hareket açıklığını artır. Kalçayı daha çok germek için öne eğilip makinenin kenarlarından tut.',
  'Focus on bringing your elbows together - not your hands': PEC_DECK,
  'Focus on bringing your elbows together - not your hands.': PEC_DECK,
  'Lean back by ~15° and drive your elbows down as you squeeze your shoulder blades together. This should feel like a mix of lats and mid-traps.':
    'Yaklaşık 15° geriye yaslan; kürek kemiklerini sıkıştırırken dirseklerini aşağı sür. Kanat kasları ile orta trapez karışık çalışıyor gibi hissetmeli.',
  'Focus on squeezing your shoulder blades together, keeping your elbows at a ~45° angle':
    'Dirseklerini yaklaşık 45° açıda tutarak kürek kemiklerini birbirine yaklaştırmaya odaklan.',
  'Elevate your front foot on a small box. Minimize contribution from your back leg.':
    'Ön ayağını küçük bir kutunun ya da basamağın üstüne koy. Arka bacağın katkısını en aza indir.',
  'Squeeze your glutes hard at the top of each rep. Slow controlled reps on the way down, followed by an explosive positive.':
    'Her tekrarın tepesinde kalçanı sıkıca sık. İnişte yavaş ve kontrollü, çıkışta patlayıcı ol.',
  "Initiate the pulldown with a straight up posture. As you pull the bar down, lean back by about 15-30° to get the mid-back more involved. Softly touch the bar to your chest on every rep and, even though you're leaning back, still control the weight!":
    'Çekişe dik duruşla başla. Barı aşağı çekerken orta sırtı daha çok çalıştırmak için 15-30° geriye yaslan. Her tekrarda barı göğsüne hafifçe değdir; geriye yaslansan da ağırlığı kontrol et!',
  'Flare your elbows out ~45°. Smooth, controlled reps.':
    'Dirseklerini yaklaşık 45° dışa aç. Akıcı, kontrollü tekrarlar.',
  'Shrug up and in. Think about shrugging "up to your ears.” 1-2 second pause in the squeeze (at the top) of each rep, then another 1-2 second pause in the stretch (at the bottom) of each rep.':
    'Omuzlarını yukarı ve içe doğru kaldır, "kulaklarına kadar" çektiğini düşün. Her tekrarın tepesinde (sıkışmada) 1-2 saniye, en altında (gerilmede) yine 1-2 saniye bekle.',
  'Squeeze the rope hard as you curl the weight up. Smooth, controlled reps.':
    'Ağırlığı kaldırırken halatı sıkıca kavra. Akıcı, kontrollü tekrarlar.',
  'Focus on squeezing your triceps to move the weight.':
    'Ağırlığı arka kolunu sıkarak indirmeye odaklan.',
  "Don't just bend at your hips, use your abs to lower yourself down under control and pull yourself back up. If you don't have the core strength to get all the way extended at the bottom, try to progressively increase the ROM week to week.":
    'Sadece kalçadan bükülme; karın kaslarınla kontrollü şekilde aşağı in ve kendini geri çek. Altta tamamen uzanacak kadar güçlü değilsen, hareket açıklığını haftadan haftaya artırmaya çalış.',
  "Use a controlled negative (don't free fall) and then explode on the positive.":
    'İnişi kontrollü yap (kendini bırakma), sonra patlayıcı şekilde kalk.',
  'Take medium strides. Minimize contribution from the back leg.':
    'Orta uzunlukta adımlar at. Arka bacağın katkısını en aza indir.',
}

/** Notun Türkçesi; çevirisi yoksa olduğu gibi. */
export function translateNote(note?: string): string | undefined {
  if (!note) return note
  return NOTES_TR[note] ?? note
}
