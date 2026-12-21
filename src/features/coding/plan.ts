// Python öğrenme planı: kendi Jarvis'ini yazmaya giden 7 aşama.
// Plan kodun içinde sabit duruyor; veritabanında sadece senin ilerlemen (tikler, proje durumu)
// ve çalışma kayıtların tutuluyor. Kimlikler (id) sabit, değiştirme: ilerleme onlara bağlı.
// Yeni konu eklemek için ilgili aşamanın `topics` listesine benzersiz id'li bir satır ekle.

export interface CodingTopic {
  id: string;
  title: string;
}

export interface CodingStage {
  id: string;
  title: string;
  weeks: number; // tahmini süre (hafta)
  goal: string;
  topics: CodingTopic[];
  project: { id: string; title: string; detail: string };
  resources: { label: string; url: string }[];
}

const CS50P = { label: "CS50P (Harvard, ücretsiz)", url: "https://cs50.harvard.edu/python" };
const TUTORIAL_TR = { label: "Python Öğreticisi (Türkçe)", url: "https://docs.python.org/tr/3/tutorial/" };
const ATBS = { label: "Automate the Boring Stuff", url: "https://automatetheboringstuff.com/" };
const CLAUDE_DOCS = { label: "Claude API belgeleri", url: "https://docs.claude.com" };

export const CODING_PLAN: CodingStage[] = [
  {
    id: "s0",
    title: "Kurulum",
    weeks: 1,
    goal: "Bilgisayarında Python kodu yazıp çalıştırabilmek",
    topics: [
      { id: "s0-t1", title: "Python'u kur" },
      { id: "s0-t2", title: "VS Code ve Python eklentisini kur" },
      { id: "s0-t3", title: "Terminalden bir .py dosyası çalıştır" },
    ],
    project: { id: "s0-p", title: "İlk dosya", detail: "Ekrana \"Merhaba efendim\" yazan program" },
    resources: [CS50P],
  },
  {
    id: "s1",
    title: "Temeller",
    weeks: 6,
    goal: "Python'un temel yapı taşları",
    topics: [
      { id: "s1-t1", title: "Değişkenler, print ve input" },
      { id: "s1-t2", title: "Sayılar ve metinler (string)" },
      { id: "s1-t3", title: "if / elif / else" },
      { id: "s1-t4", title: "for ve while döngüleri" },
      { id: "s1-t5", title: "Listeler" },
      { id: "s1-t6", title: "Sözlükler (dict)" },
      { id: "s1-t7", title: "Fonksiyonlar (def)" },
    ],
    project: { id: "s1-p", title: "Jarvis v0.1", detail: "Yazıyla çalışan komut döngüsü: \"merhaba\", \"kapan\"" },
    resources: [CS50P, TUTORIAL_TR],
  },
  {
    id: "s2",
    title: "Modüller ve dosyalar",
    weeks: 3,
    goal: "Hazır modülleri kullanmak ve veriyi dosyada saklamak",
    topics: [
      { id: "s2-t1", title: "import: datetime, random, webbrowser" },
      { id: "s2-t2", title: "pip ve sanal ortam (venv)" },
      { id: "s2-t3", title: "Dosya okuma ve yazma" },
      { id: "s2-t4", title: "JSON dosyaları" },
    ],
    project: { id: "s2-p", title: "Jarvis v0.2", detail: "Saati söylüyor, YouTube açıyor, notları dosyaya kaydediyor" },
    resources: [CS50P, ATBS],
  },
  {
    id: "s3",
    title: "İnternet ve API",
    weeks: 3,
    goal: "İnternetten veri çekmek ve hataları yakalamak",
    topics: [
      { id: "s3-t1", title: "requests ile istek atmak" },
      { id: "s3-t2", title: "JSON cevabı okumak" },
      { id: "s3-t3", title: "try / except ile hata yakalamak" },
      { id: "s3-t4", title: "API anahtarını ortam değişkeninde tutmak" },
    ],
    project: { id: "s3-p", title: "Jarvis v0.3", detail: "Hava durumunu söylüyor" },
    resources: [ATBS],
  },
  {
    id: "s4",
    title: "Ses",
    weeks: 3,
    goal: "Jarvis'i konuşturmak ve dinletmek",
    topics: [
      { id: "s4-t1", title: "pyttsx3 ile konuşma" },
      { id: "s4-t2", title: "SpeechRecognition ile dinleme" },
      { id: "s4-t3", title: "Mikrofon ve \"Jarvis\" uyandırma kelimesi" },
    ],
    project: { id: "s4-p", title: "Jarvis v0.4", detail: "Sesle konuşan sürüm" },
    resources: [ATBS],
  },
  {
    id: "s5",
    title: "Yapay zekâ",
    weeks: 4,
    goal: "Claude API ile ne dediğini anlayan Jarvis",
    topics: [
      { id: "s5-t1", title: "Claude API ile ilk mesaj" },
      { id: "s5-t2", title: "Sohbet geçmişi (hafıza)" },
      { id: "s5-t3", title: "Tool use: yapay zekânın fonksiyon çağırması" },
      { id: "s5-t4", title: "Harcama limiti ve anahtar güvenliği" },
      { id: "s5-t5", title: "İzin verilen uygulamalar listesi ve onay sorma" },
    ],
    project: { id: "s5-p", title: "Jarvis v0.5", detail: "Ne dediğini anlayan, araç kullanan akıllı sürüm" },
    resources: [CLAUDE_DOCS],
  },
  {
    id: "s6",
    title: "Arayüz ve v1.0",
    weeks: 5,
    goal: "Pencereli, tam sürüm Jarvis",
    topics: [
      { id: "s6-t1", title: "Sınıflar (class)" },
      { id: "s6-t2", title: "tkinter ile pencere" },
      { id: "s6-t3", title: "Thread: aynı anda dinleme ve çizim" },
      { id: "s6-t4", title: "Kodu dosyalara bölmek" },
    ],
    project: { id: "s6-p", title: "Jarvis v1.0", detail: "Dönen halkalı pencereyle tam sürüm" },
    resources: [CS50P],
  },
];

export const TOTAL_WEEKS = CODING_PLAN.reduce((s, st) => s + st.weeks, 0);
export const stageById = (id: string | undefined) => CODING_PLAN.find((s) => s.id === id);
