"use client";

import { useLanguage } from "@/context/language-provider";

const notice = {
  tr: {
    title: "Gizlilik ve çerez bildirimi",
    intro: "Bu bildirim, Tepki'yi kullandığınızda işlenen bilgileri ve tarayıcı depolamasını açıklar.",
    sections: [
      {
        title: "Hesap ve favoriler",
        paragraphs: [
          "Giriş ve kayıt işlemleri Google Firebase Authentication ile yürütülür. E-posta ve parola ile giriş veya kayıtta bu bilgiler Firebase'e iletilir. Hesabınızın kimliği, e-posta adresi, görünen adı ve varsa profil fotoğrafı profilinizi göstermek için kullanılır. Favori video kimlikleri ve bir zaman damgası Firebase Firestore'da hesabınızla ilişkilendirilir.",
          "Tarayıcınızda tepki_user adlı yerel depolama kaydı profil bilgilerini tutabilir. Önceki sürümlerden kalan favorites_<kullanıcı kimliği> kayıtları, giriş yaptığınızda Firestore'a taşınabilir.",
          "Yönetici olarak video açıklaması veya etiket katkısı kaydederseniz, gönderdiğiniz alanlar, X gönderi kimliği, hesap kimliği, sürüm ve tarih bilgileri servis veritabanında saklanır.",
        ],
      },
      {
        title: "Çerezler ve tarayıcı depolaması",
        paragraphs: [
          "Ziyaretleri ve etkileşimleri ilişkilendirmek için birinci taraf çerezler kullanırız. tepki_vid rastgele bir ziyaretçi kimliği içerir ve 365 gün sürer; tepki_sid rastgele bir oturum kimliği içerir ve son etkinlikten 30 dakika sonra sona erer. İkisi de sunucu tarafından ayarlanır ve sayfa betikleri tarafından okunamaz. Giriş yaptığınızda tepki_uid Firebase kullanıcı kimliğinizi 365 günlük süreyle tutar ve çıkış yapınca silinir; bu kimlik kayıtlara yalnızca tek yönlü özetlenmiş (hash) bir değer olarak gönderilir. tepki_internal yönetici cihazlarını işaretleyerek iç trafiği istatistiklerden ayırır. Önceki sürümün tepki_user_id çerezi ilk ziyarette silinir. Rıza istendiğinde tercihiniz tepki_consent çerezinde tutulur. Etkileşim kayıtları; ekranda görünen videoları, arama ve filtre kullanımını, giriş ve kayıt denemelerinin sonucunu (yazdığınız bilgiler olmadan), karşılaşılan hataları, ses çıkartması, indirme ve paylaşma işlemlerini ve dil seçimini kapsar.",
          "language yerel depolamada seçtiğiniz dili tutar. tepki_random_seen, rastgele gösterilen son videoları; tepki_page_view_attribution_sent ise ilk ziyaret kaynağının sekmede gönderilip gönderilmediğini oturum depolamasında tutar. Oturum depolaması sekme oturumu boyunca, yerel depolama ise temizlenene kadar kalabilir. Firebase de oturumu sürdürmek için tarayıcı depolaması kullanabilir.",
        ],
      },
      {
        title: "Ziyaret ve etkileşim kayıtları",
        paragraphs: [
          "Sayfa görüntüleme, arama, gezinme ve video etkileşimlerini hizmeti çalıştırmak, kullanımı anlamak ve sorunları incelemek için kaydederiz. Gönderilen alanlar olay türü, ziyaretçi veya hesap kimliği, sayfa yolu, varsa video kimliği, arama metni, zaman damgası ve işleme bağlı metaveridir; metaveri etiket, kategori, kaynak, sıra, sıralama, işlem veya hedef içerebilir. Arama metni ham olarak gönderilir ve günlüklerde yer alabilir.",
          "Bir sekmedeki ilk sayfa görüntülemesinde varsa yönlendiren sitenin yalnızca alan adı ile utm_source, utm_medium ve utm_campaign değerleri gönderilir. Tarayıcının user-agent bilgisi sunucuya iletilir ve bundan bir bot işareti türetilir. IP adresi gibi bağlantı bilgileri sunuculara iletilebilir ve istek sınırlandırmada kullanılabilir.",
        ],
      },
      {
        title: "Hizmet sağlayıcılar ve saklama",
        paragraphs: [
          "Google Firebase kimlik doğrulama ve favorileri, New Relic hizmet günlükleri ve izlemeyi sağlar. X önizlemesi içeren bir kart görüntüleme alanına yaklaştığında veya yönetim önizlemesi açıldığında X'in gömme betiği yüklenebilir; X kendi politikalarına göre bağlantı bilgilerini ve çerezleri işleyebilir. Barındırma ve ağ sağlayıcıları da bağlantı bilgilerini işleyebilir.",
          "Hesap, favori ve katkı verileri ile olay ve servis günlükleri için kesin saklama süresi henüz doğrulanmamıştır; süre kullanılan altyapı ve sağlayıcı ayarlarına bağlıdır. Süre netleştiğinde bu bildirimi güncelleyeceğiz.",
        ],
      },
      {
        title: "Üyelere özel arama sıralaması",
        paragraphs: [
          "Gelişmiş sıralama açıkken, giriş yapmış üyelerin alaka düzeyine göre yaptığı metin aramalarında arama metni ile aday videoların yayımlanmış başlık ve özetleri, sonuçları yeniden sıralaması için Cohere'e gönderilir. Hesap kimliğiniz, e-posta adresiniz ve oturum belirteciniz Cohere'e gönderilmez. Arama metnine yazdığınız bilgiler olduğu gibi iletilir.",
          "Sayfalar arasında sıralamayı korumak için sonuç sırası, hesap ve aramayla ilişkili olarak servis veritabanında on dakikalığına saklanır. Kullanım sınırlarını uygulamak için hesap kimliği ve istek zamanı da kaydedilir; önceki aylara ait kayıtlar sonraki isteklerde silinir.",
        ],
      },
      {
        title: "Tercihleriniz",
        paragraphs: [
          "Tarayıcınızın ayarlarından çerezleri ve yerel veya oturum depolamasını silebilir ya da engelleyebilirsiniz. Bu işlem oturumunuzu, dil tercihinizi ve bazı özellikleri etkileyebilir. Bu sayfa bir bilgilendirme bildirimi sunar; uygulamada ayrıca bir çerez onayı seçimi bulunmaz.",
        ],
      },
    ],
    contact: "Sorularınız için",
  },
  en: {
    title: "Privacy and cookie notice",
    intro: "This notice explains the information and browser storage used when you visit Tepki.",
    sections: [
      {
        title: "Account and favorites",
        paragraphs: [
          "Sign-in and registration use Google Firebase Authentication. Email and password are sent to Firebase when you register or sign in with those credentials. Your account ID, email address, display name and, if available, profile photo are used to display your profile. Favorite video IDs and a timestamp are associated with your account in Firebase Firestore.",
          "The tepki_user local storage entry may hold profile information in your browser. Legacy favorites_<user ID> entries may be migrated to Firestore when you sign in.",
          "If you save a video description or tag contribution as an administrator, the submitted fields, X post ID, account ID, revision and dates are stored in the service database.",
        ],
      },
      {
        title: "Cookies and browser storage",
        paragraphs: [
          "We use first-party cookies to link visits and interactions. tepki_vid contains a random visitor ID and lasts 365 days; tepki_sid contains a random session ID and expires 30 minutes after the last activity. Both are set by the server and cannot be read by page scripts. When you sign in, tepki_uid keeps your Firebase user ID for 365 days and is removed when you sign out; it is only sent to logs as a one-way hashed value. tepki_internal marks administrator devices so internal traffic is excluded from statistics. The previous tepki_user_id cookie is deleted on your first visit. When consent is requested, your choice is stored in the tepki_consent cookie. Interaction records cover the videos shown on screen, search and filter use, the outcome of sign-in and sign-up attempts (without what you type), errors you encounter, sound sticker, download and share actions, and your language choice.",
          "The language local storage entry keeps your chosen language. In session storage, tepki_random_seen keeps recently shown random videos and tepki_page_view_attribution_sent records whether the first visit's attribution was sent in the tab. Session storage can last for the tab session and local storage can remain until cleared. Firebase may also use browser storage to maintain sign-in.",
        ],
      },
      {
        title: "Visit and interaction records",
        paragraphs: [
          "We record page views, searches, navigation and video interactions to operate the service, understand usage and investigate problems. Sent fields include the event type, visitor or account ID, page path, video ID when relevant, search text, timestamp and action-specific metadata; metadata can include a tag, category, source, position, sort order, action or destination. Search text is sent in raw form and may appear in logs.",
          "On the first page view in a tab, the referring site's hostname only and any utm_source, utm_medium and utm_campaign values are sent. The browser user agent is forwarded to the service and used to derive a bot flag. Connection information such as an IP address may reach the servers and be used for rate limiting.",
        ],
      },
      {
        title: "Service providers and retention",
        paragraphs: [
          "Google Firebase provides authentication and favorites, and New Relic provides service logging and monitoring. X's embed script may load when a card with an X preview approaches the viewport or an administrative preview is opened; X may process connection data and cookies under its own policies. Hosting and network providers may also process connection data.",
          "The exact retention period for account, favorite and contribution data and for event and service logs has not yet been verified; it depends on infrastructure and provider settings. We will update this notice when the period is confirmed.",
        ],
      },
      {
        title: "Member search ranking",
        paragraphs: [
          "When enhanced ranking is on, text searches sorted by relevance by signed-in members send the search text and the published titles and summaries of candidate videos to Cohere so it can reorder the results. Your account ID, email address and sign-in token are not sent to Cohere. Anything you type into the search box is forwarded as written.",
          "To keep the order stable across pages, the result order is stored in the service database for ten minutes, linked to your account and search. To apply usage limits, your account ID and the request time are also recorded; records from earlier months are removed on later requests.",
        ],
      },
      {
        title: "Your choices",
        paragraphs: [
          "You can clear or block cookies and local or session storage in your browser settings. This can affect your sign-in, language preference and some features. This page provides information; the application does not currently offer a separate cookie consent choice.",
        ],
      },
    ],
    contact: "For questions",
  },
};

export function PrivacyContent() {
  const { language } = useLanguage();
  const copy = notice[language];
  return (
    <article className="container mx-auto max-w-3xl space-y-8 px-4 py-12">
      <header className="space-y-3">
        <h1 className="font-headline text-3xl font-bold">{copy.title}</h1>
        <p>{copy.intro}</p>
      </header>
      {copy.sections.map(section => (
        <section key={section.title} className="space-y-3">
          <h2 className="font-headline text-xl font-semibold">{section.title}</h2>
          {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </section>
      ))}
      <p>{copy.contact}: <a className="text-foreground underline underline-offset-4 hover:decoration-2" href="mailto:tepkiapp@gmail.com">tepkiapp@gmail.com</a></p>
    </article>
  );
}
