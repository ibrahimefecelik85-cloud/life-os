# Life OS

Günlük işleri tek yerden yönetmek için kişisel web uygulaması: dersler, ödev/sınav takibi, yapılacaklar,
hava durumu, günlük rutin, takvim, bütçe ve kulüp.

**Teknolojiler:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Dexie (IndexedDB) · date-fns · lucide-react

Veriler **sadece tarayıcında** (IndexedDB) saklanır; sunucu veya veritabanı yok. Ayarlar sayfasından yedek
alabilir / yükleyebilirsin.

## Çalıştırma

Gerekenler: [Node.js](https://nodejs.org) 20 veya üstü.

```bash
npm install      # paketleri kur (ilk seferde)
npm run dev      # geliştirme sunucusu → http://localhost:3000
```

Diğer komutlar:

```bash
npm run build    # üretim derlemesi (hata var mı kontrol eder)
npm run start    # derlenmiş sürümü çalıştır
npm run lint     # kod kalitesi kontrolü
```

## Klasör yapısı

```
src/
├── app/                 # Sayfalar (her klasör = bir URL)
│   ├── page.tsx         #   /              Bugün
│   ├── dersler/         #   /dersler
│   ├── takvim/          #   /takvim        Aylık takvim
│   ├── rutin/           #   /rutin         Günlük rutin yönetimi
│   ├── yapilacaklar/    #   /yapilacaklar  Görevler — şu an kapalı (bkz. src/lib/features.ts)
│   ├── kulup/           #   /kulup         Kulüp — şu an kapalı (bkz. src/lib/features.ts)
│   ├── butce/           #   /butce         Bütçe
│   ├── kodlama/         #   /kodlama       Kodlama: Python planı ve çalışma takibi
│   └── ayarlar/         #   /ayarlar       Yedekleme
├── components/
│   ├── ui/              # Genel parçalar: Card, Button, Modal, Form...
│   └── layout/          # Alt sekme çubuğu, sayfa başlığı
├── features/            # Her modül kendi klasöründe
│   ├── courses/         #   api.ts (veri işlemleri) · hooks.ts (veri okuma) · components/
│   ├── todos/
│   ├── club/            #   kulüp etkinlikleri ve gelişmeler
│   ├── budget/          #   harcamalar, gelirler, sabit gider/gelirler, kategoriler, grafikler
│   ├── coding/          #   plan.ts (7 aşamalı Python planı) · ilerleme · çalışma kayıtları
│   ├── weather/
│   ├── today/           #   Bugün ekranının kartları
│   └── backup/
├── hooks/               # Ortak hook'lar (useNow)
├── lib/                 # db.ts (veritabanı), dates.ts, labels.ts, modules.ts (sekme listesi)...
└── types/               # Veri tipleri
```

## Bulut senkronizasyonu (telefon ↔ bilgisayar)

Veriler cihazda (IndexedDB) durur, uygulama internetsiz çalışır; her değişiklik birkaç saniye içinde Upstash Redis'e gider,
diğer cihaz açılışta ve açıkken 30 sn'de bir değişiklikleri çeker. Çakışmada son kaydedilen kazanır.
Kod: `src/features/sync/engine.ts` (cihaz), `src/app/api/sync/route.ts` + `src/lib/sync/` (sunucu).

Kurulum: Vercel'e `SYNC_PASSWORD` ekle → Redeploy → **önce en güncel verinin olduğu cihazda** Ayarlar → Bulut senkronizasyonu → Bağlan
(bulut boşsa veriler yüklenir), sonra diğer cihazda Bağlan (buluttakiler o cihaza alınır).

## Bütçe

- **Gelir ve bakiye:** harçlık, burs gibi gelirler girilir; ayın net'i (gelir − gider) ve toplam bakiye görünür.
  Elindeki mevcut parayı bakiyeye katmak için bir kerelik "Başlangıç bakiyesi" adlı bir gelir ekleyebilirsin.
- **Sabit gider/gelirler:** ayın belirli günü kendiliğinden eklenir (uygulama kapalıyken kaçan aylar da).
  Eklenen kaydın kimliği sabittir (`rec-<id>-<ay>`), bu yüzden iki cihazda aynı anda çalışsa da çift kayıt olmaz.
- **Karşılaştırma:** son 6 ayın harcama sütunları (dokununca o aya gider) ve geçen aya göre kategori bazında artış/azalış.
  İçinde bulunulan ay, geçen ayın aynı dönemiyle karşılaştırılır.
- **JSON içe aktar** (Bütçe → sağ üst **İçe aktar**): banka ekstresinden çıkarılmış dosyayı yükler.
  Biçim: `{ version: 1, exportedAt, subscriptions: [{ name, amount, currency, period, billingDay }], expenses: [{ date, merchant, category, amount, currency, source }], incomes?: [{ date, source, category, amount, currency, account }] }`.
  Abonelikler sabit giderlere (dosya ayındaki ödeme ekstrede olduğu için sonraki aydan itibaren), harcamalar harcamalara, gelirler (varsa) gelirlere gider;
  uygulamada olmayan kategoriler oluşturulur. Kimlikler içerikten üretildiği için aynı dosya iki kez yüklenirse tekrar eklenmez.
  Kod: `src/features/budget/import.ts`. Kişisel ekstre dosyalarını depoya koyma.

## Sınavlar

- **İçe aktar** (Dersler ya da Bütçe → sağ üst **İçe aktar**): aynı JSON dosyasında isteğe bağlı
  `exams: [{ title, date: "YYYY-MM-DD", time: "HH:MM"|null, location|null, note|null }]` dizisi.
  Başlığın başındaki ders koduyla ("MATH 104 bütünleme") derse bağlanıp Dersler → Teslimler'e eklenir; ders bulunamazsa
  takvime etkinlik olarak eklenir. Salon ve not, kaydın notuna yazılır. Tarihi geçmiş sınavlar eklenmez, aynı dosya tekrar
  yüklenirse tekrar eklenmez.
- **Geçmiş sınavlar silinir:** uygulama açılınca tarihi geçmiş sınav ve quiz'ler (bugünkü sınav ertesi gün) kendiliğinden silinir.
  Ödev/proje gibi teslimlere dokunulmaz. Kod: `src/features/courses/exams.ts`.

## Gelen kutusu (dışarıdan içe aktarma)

Dosya indirip **İçe aktar** demeden, içe aktarma JSON'u doğrudan uygulamaya gönderilebilir:

```
POST /api/inbox
Content-Type: application/json

{ "version": 1, "label"?: "kısa açıklama", "exportedAt"?: "YYYY-MM-DD",
  "subscriptions"?: [...], "expenses"?: [...], "incomes"?: [...], "exams"?: [...] }   → 202 { "ok": true }
```

- Şifre gerekmez; gönderilen paket gerçek verilere yazılmaz, sadece **Bugün → Gelen kutusu**'nda bekler.
  Orada önizlemesiyle görünür; **Onayla ve ekle** ya da **Reddet**. Onaylanınca normal içe aktarmayla aynı tekrar-ekleme koruması çalışır.
- Kutuyu okumak/silmek bulut senkronu şifresiyle olur: kart sadece senkronu bağlı cihazlarda görünür.
- Uç nokta hiçbir veriyi geri döndürmez (cevap sadece `{ ok: true }` ya da hata).
- Sınırlar (`src/lib/inbox/`): sıkı şema (bilinmeyen alan, TRY dışı para, geçersiz tarih/tutar → tüm istek reddedilir),
  en fazla 128 KB, IP başına saatte 10, toplam saatte 30 / günde 100 istek, kutuda en fazla 20 bekleyen öğe, öğeler 14 gün sonra silinir.
- Ek ortam değişkeni gerekmez (Upstash ve `SYNC_PASSWORD` zaten var).

## Rutin bildirimleri (iPhone)

Saati gelen ve tiklenmemiş rutinler için telefona bildirim gider; tiklenen rutin için o gün bir daha gitmez.
Akış: telefon → `/api/push/sync` (rutinler + bugün tiklenenler) → Upstash Redis ← `/api/push/cron` (cron-job.org, 15 dk'da bir) → Web Push.

Kurulum (bir kerelik):
1. Vercel → proje → **Storage** → **Upstash for Redis** oluştur ve projeye bağla (`KV_REST_API_URL`, `KV_REST_API_TOKEN` kendiliğinden eklenir).
2. `npx web-push generate-vapid-keys` ile anahtar üret; Vercel → **Settings → Environment Variables**'a `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` ekle (bkz. `.env.example`). Sonra **Redeploy**.
3. cron-job.org'da 15 dakikada bir `https://<adres>/api/push/cron` çağıran bir iş oluştur, başlık: `Authorization: Bearer <CRON_SECRET>`.
4. iPhone: Safari → Paylaş → Ana Ekrana Ekle → uygulamayı ana ekrandan aç → Ayarlar → **Bildirimleri aç** → **Deneme bildirimi**.

## Bölümleri kapatıp açmak

`src/lib/features.ts` içindeki bayraklarla bir bölüm arayüzden kaldırılır; **verileri silinmez** (IndexedDB ve bulut senkronu aynen durur).
Şu an **Kulüp** kapalı (`CLUB_ENABLED = false`): alt çubukta yok, `/kulup` ana ekrana yönlenir, takvimde kulüp etkinlikleri ve "Kulüp" ekleme butonu görünmez.
**Görevler** de kapalı (`TODOS_ENABLED = false`): alt çubukta yok, `/yapilacaklar` ana ekrana yönlenir. Görevler Bugün ekranındaki
Yapılacaklar kartından eklenir, tiklenir ve düzenlenir; ileri tarihli görevler takvimde görünür. Görev verileri silinmez.
Geri açmak için bayrağı `true` yap, `public/sw.js`'deki `PAGES` listesine sayfayı (`"/kulup"`, `"/yapilacaklar"`) ekle ve `VERSION`'ı artır.

## Yeni bir sekme eklemek

1. `src/types/index.ts` içine veri tipini ekle.
2. `src/lib/db.ts` içinde yeni bir `this.version(N).stores({...})` ile tabloyu ekle (eski sürümleri silme).
3. `src/features/<modül>/` altında `api.ts`, `hooks.ts`, `components/` oluştur.
4. `src/app/<url>/page.tsx` sayfasını oluştur.
5. `src/lib/modules.ts` listesine bir satır ekle → alttaki sekme çubuğunda görünür.

## Yol haritası

- [x] **Aşama 1:** Kurulum, Bugün ekranı, Dersler, Yapılacaklar, hava durumu, yedekleme, günlük rutin, aylık takvim
- [x] **Aşama 2:** Bütçe (harcama girişi, kategoriler, aylık limit, kategori ve günlük grafikler)
- [x] **Aşama 3:** Kulüp, PWA (telefona yükleme), rutin bildirimleri (iPhone), Vercel deploy
- [x] **Bütçe 2:** Gelir takibi ve bakiye, sabit (her ay tekrarlayan) gider/gelirler, son 6 ay ve geçen aya göre karşılaştırma
