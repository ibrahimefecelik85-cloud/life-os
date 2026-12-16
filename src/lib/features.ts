// Açılıp kapatılabilen bölümler.
// Kapalı bir bölümün verileri (IndexedDB ve bulut senkronu) SİLİNMEZ; sadece arayüzden kaldırılır.
// Geri açmak için değeri true yap (ve public/sw.js'deki PAGES listesine sayfayı geri ekle).

/** Kulüp sekmesi: alt çubuk, /kulup sayfası, takvimdeki kulüp etkinlikleri ve "Kulüp" ekleme butonu */
export const CLUB_ENABLED = false;

/**
 * Görevler bölümü: alt çubuktaki sekme, /yapilacaklar sayfası ve Bugün kartındaki "Tümü" bağlantısı.
 * Kapalıyken görevler Bugün ekranındaki Yapılacaklar kartından eklenir, tiklenir ve düzenlenir;
 * ileri tarihli görevler takvimde görünür. Veriler silinmez.
 */
export const TODOS_ENABLED = false;
