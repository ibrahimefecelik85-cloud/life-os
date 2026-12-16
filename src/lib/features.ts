// Açılıp kapatılabilen bölümler.
// Kapalı bir bölümün verileri (IndexedDB ve bulut senkronu) SİLİNMEZ; sadece arayüzden kaldırılır.
// Geri açmak için değeri true yap (ve public/sw.js'deki PAGES listesine sayfayı geri ekle).

/** Kulüp sekmesi: alt çubuk, /kulup sayfası, takvimdeki kulüp etkinlikleri ve "Kulüp" ekleme butonu */
export const CLUB_ENABLED = false;

/**
 * Görevler sekmesi (/yapilacaklar) alt çubukta görünsün mü.
 * Kapalıyken sayfa yine çalışır: Bugün ekranındaki Yapılacaklar kartının "Tümü" bağlantısıyla açılır
 * (ileri tarihli görevler sadece orada listelenir). Kart ekleme/tikleme/düzenlemeyle aynen çalışır.
 */
export const TODOS_TAB_ENABLED = false;
