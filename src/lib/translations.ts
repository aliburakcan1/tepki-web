import { annotationCopy } from './annotation-copy';

export type Language = 'tr' | 'en';

export const translations = {
  tr: {
    annotation: annotationCopy.tr,
    // Header
    header: {
      home: 'Ana sayfa',
      primaryNavigation: 'Ana gezinme',
      accountNavigation: 'Hesap gezinme',
      language: 'Dil',
      popular: 'Popüler',
      lastAdded: 'Son Eklenenler',
      random: 'Rastgele',
      favorites: 'Favoriler',
      logOut: 'Çıkış Yap',
      logIn: 'Giriş Yap',
      signUp: 'Kayıt Ol',
    },
    trendingAdminTitle: 'Yükselenler',
    // Home Page
    home: {
      title: 'Tepki',
      subtitle: 'Bir içerik evreni keşfedin 🪐 Belirli videolar arayın veya yolculuğunuza başlamak için aşağıdaki etiket bulutunu kullanın.',
      tagCloud: 'Video etiketleri',
      resultsFor: 'Sonuçlar:',
      trendingTitle: 'Yükselenler',
      searchingFor: 'aranıyor',
      loadingVideos: 'Videolar yükleniyor...',
      pleaseWait: 'İçeriği getirirken lütfen bekleyin',
      noTrending: 'Henüz yükselen video yok.',
      noTags: 'Henüz gösterilecek etiket yok.',
    },
    // Search
    search: {
      searchInput: 'Video ara',
      placeholder: 'Başlık veya #etiket ile video arayın...',
      search: 'Ara',
      sort: 'Sıralama',
      relevance: 'Alaka',
      newest: 'En yeni',
      popular: 'Popüler',
      candidateWindow: 'Sıralama en ilgili {limit} adaya kadar uygulanır; tüm arşivi kapsamaz.',
      keywordFallback: 'Anlamsal arama kullanılamıyor; anahtar kelime sonuçları gösteriliyor.',
    },
    errors: {
      requestFailed: 'İçerik yüklenemedi. Lütfen tekrar deneyin.',
      retry: 'Tekrar dene',
      popularFailed: 'Popüler videolar yüklenemedi.',
      trendingFailed: 'Yükselen videolar yüklenemedi.',
      tagsFailed: 'Etiketler yüklenemedi.',
      detailsFailed: 'Video detayları yüklenemedi.',
    },
    // Popular Page
    popular: {
      title: 'Popüler Videolar 🔥',
      subtitle: 'Şu anda trend olan içerikleri keşfedin.',
      daily: 'Günlük',
      weekly: 'Haftalık',
      monthly: 'Aylık',
      yearly: 'Bu yıl',
      noVideos: 'Popüler video bulunamadı.',
    },
    // Last Added Page
    lastAdded: {
      title: 'Son Eklenen Videolar 🆕',
      subtitle: 'En yeni içeriklere göz atın.',
    },
    // Random Page
    random: {
      title: 'Rastgele Video 🎲',
      subtitle: 'Yeni onaylanan etiketlere öncelik vererek arşivden keşfedin.',
      getAnotherOne: 'Başka Bir Tane Getir',
      couldNotLoad: 'Rastgele bir video yüklenemedi. Lütfen tekrar deneyin.',
      loading: 'Yükleniyor...',
    },
    // Favorites Page
    favorites: {
      title: 'Favori Videolarınız 💖',
      subtitle: 'Kaydettiğiniz tüm videolar tek bir yerde.',
      noFavorites: 'Henüz hiç video favorilemediniz.',
    },
    // Video Detail Page
    videoDetail: {
      sourceAccount: 'Kaynak hesap',
      people: 'İnsanlar',
      program: 'Program',
      music: 'Müzik',
      animal: 'Hayvan',
      sport: 'Spor',
      art: 'Sanat',
      similarVideos: 'Benzer Videolar',
      noSimilarVideos: 'Benzer video bulunamadı.',
    },
    // Video Card
    videoCard: {
      addToFavorites: 'Favorilere ekle',
      removeFromFavorites: 'Favorilerden çıkar',
      moreInfo: 'Daha fazla bilgi',
      share: 'Paylaş',
      download: 'İndir',
      linkCopied: 'Link Kopyalandı!',
      linkCopiedDesc: 'Video linki panonuza kopyalandı.',
      generatingDownload: 'İndirme Linki Oluşturuluyor...',
      pleaseWait: 'Lütfen bekleyin.',
      downloadReady: 'İndirme Hazır',
      downloadReadyDesc: 'İndirmeniz kısa süre içinde başlayacak.',
      downloadFailed: 'İndirme Başarısız',
      downloadFailedDesc: 'Bu video için indirme linki alınamadı.',
      loadingDetails: 'Detaylar yükleniyor...',
      close: 'Kapat',
    },
    // Video Grid
    videoGrid: {
      noVideos: 'Video bulunamadı.',
      tryDifferent: 'Farklı bir arama terimi deneyin veya etiketlere göz atın',
    },
    // Pagination
    pagination: {
      previous: 'Önceki',
      next: 'Sonraki',
      page: 'Sayfa',
    },
    // Footer
    footer: {
      allRightsReserved: 'Tüm hakları saklıdır.',
      videoCount: 'etiketli kayıt',
    },
    // Auth - Login
    login: {
      title: 'Giriş Yap',
      subtitle: 'Hesabınıza giriş yapmak için e-postanızı girin.',
      email: 'E-posta',
      password: 'Şifre',
      emailPlaceholder: 'm@ornek.com',
      loginButton: 'Giriş Yap',
      loggingIn: 'Giriş yapılıyor...',
      noAccount: 'Hesabınız yok mu?',
      signUpLink: 'Kayıt ol',
      orContinue: 'Veya devam et',
      signInWithGoogle: 'Google ile giriş yap',
      loginFailed: 'Giriş Başarısız',
      loginFailedDesc: 'Lütfen e-posta ve şifrenizi kontrol edin.',
      googleSignInFailed: 'Google ile giriş yapılamadı.',
      invalidEmail: 'Geçersiz e-posta adresi.',
      passwordMin: 'Şifre en az 6 karakter olmalıdır.',
    },
    // Auth - Signup
    signup: {
      title: 'Kayıt Ol',
      subtitle: 'Favori videolarınızı kaydetmek için bir hesap oluşturun.',
      nickname: 'Kullanıcı Adı',
      email: 'E-posta',
      password: 'Şifre',
      nicknamePlaceholder: 'Harika bir isim',
      emailPlaceholder: 'm@ornek.com',
      createAccountButton: 'Hesap Oluştur',
      creatingAccount: 'Hesap oluşturuluyor...',
      haveAccount: 'Zaten hesabınız var mı?',
      loginLink: 'Giriş yap',
      signupFailed: 'Kayıt Başarısız',
      signupFailedDesc: 'Bu e-posta zaten kullanımda olabilir.',
      nicknameMin: 'Kullanıcı adı en az 2 karakter olmalıdır.',
      invalidEmail: 'Geçersiz e-posta adresi.',
      passwordMin: 'Şifre en az 6 karakter olmalıdır.',
    },
  },
  en: {
    annotation: annotationCopy.en,
    // Header
    header: {
      home: 'Home',
      primaryNavigation: 'Primary navigation',
      accountNavigation: 'Account navigation',
      language: 'Language',
      popular: 'Popular',
      lastAdded: 'Last Added',
      random: 'Random',
      favorites: 'Favorites',
      logOut: 'Log out',
      logIn: 'Log In',
      signUp: 'Sign Up',
    },
    trendingAdminTitle: 'Trending',
    // Home Page
    home: {
      title: 'Tepki',
      subtitle: 'Discover a universe of content 🪐 Search for specific videos or use the tag cloud below to start your journey.',
      tagCloud: 'Video tags',
      resultsFor: 'Results for',
      trendingTitle: 'Trending',
      searchingFor: 'Searching for',
      loadingVideos: 'Loading videos...',
      pleaseWait: 'Please wait while we fetch the content',
      noTrending: 'There are no trending videos yet.',
      noTags: 'There are no tags to show yet.',
    },
    // Search
    search: {
      searchInput: 'Search videos',
      placeholder: 'Search for videos by title or #tag...',
      search: 'Search',
      sort: 'Sort',
      relevance: 'Relevance',
      newest: 'Newest',
      popular: 'Popular',
      candidateWindow: 'Sorting applies to up to {limit} relevant candidates, not the entire archive.',
      keywordFallback: 'Semantic search is unavailable; showing keyword matches.',
    },
    errors: {
      requestFailed: 'Content could not be loaded. Please try again.',
      retry: 'Try again',
      popularFailed: 'Popular videos could not be loaded.',
      trendingFailed: 'Trending videos could not be loaded.',
      tagsFailed: 'Tags could not be loaded.',
      detailsFailed: 'Video details could not be loaded.',
    },
    // Popular Page
    popular: {
      title: 'Popular Videos 🔥',
      subtitle: 'Discover what\'s trending right now.',
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
      yearly: 'This year',
      noVideos: 'No popular videos found.',
    },
    // Last Added Page
    lastAdded: {
      title: 'Last Added Videos 🆕',
      subtitle: 'Check out the latest content.',
    },
    // Random Page
    random: {
      title: 'Random Video 🎲',
      subtitle: 'Discover the archive with priority for newly approved annotations.',
      getAnotherOne: 'Get Another One',
      couldNotLoad: 'Could not load a random video. Please try again.',
      loading: 'Loading...',
    },
    // Favorites Page
    favorites: {
      title: 'Your Favorite Videos 💖',
      subtitle: 'All the videos you\'ve saved in one place.',
      noFavorites: 'You haven\'t favorited any videos yet.',
    },
    // Video Detail Page
    videoDetail: {
      sourceAccount: 'Source account',
      people: 'People',
      program: 'Program',
      music: 'Music',
      animal: 'Animal',
      sport: 'Sport',
      art: 'Art',
      similarVideos: 'Similar Videos',
      noSimilarVideos: 'No similar videos found.',
    },
    // Video Card
    videoCard: {
      addToFavorites: 'Add to favorites',
      removeFromFavorites: 'Remove from favorites',
      moreInfo: 'More info',
      share: 'Share video',
      download: 'Download video',
      linkCopied: 'Link Copied!',
      linkCopiedDesc: 'Video link has been copied to your clipboard.',
      generatingDownload: 'Generating Download Link...',
      pleaseWait: 'Please wait.',
      downloadReady: 'Download Ready',
      downloadReadyDesc: 'Your download will begin shortly.',
      downloadFailed: 'Download Failed',
      downloadFailedDesc: 'Could not get a download link for this video.',
      loadingDetails: 'Loading details...',
      close: 'Close',
    },
    // Video Grid
    videoGrid: {
      noVideos: 'No videos found.',
      tryDifferent: 'Try a different search term or browse by tags',
    },
    // Pagination
    pagination: {
      previous: 'Previous',
      next: 'Next',
      page: 'Page',
    },
    // Footer
    footer: {
      allRightsReserved: 'All rights reserved.',
      videoCount: 'annotations',
    },
    // Auth - Login
    login: {
      title: 'Log In',
      subtitle: 'Enter your email below to login to your account.',
      email: 'Email',
      password: 'Password',
      emailPlaceholder: 'm@example.com',
      loginButton: 'Log In',
      loggingIn: 'Logging in...',
      noAccount: 'Don\'t have an account?',
      signUpLink: 'Sign up',
      orContinue: 'Or continue with',
      signInWithGoogle: 'Sign in with Google',
      loginFailed: 'Login Failed',
      loginFailedDesc: 'Please check your email and password.',
      googleSignInFailed: 'Could not sign in with Google.',
      invalidEmail: 'Invalid email address.',
      passwordMin: 'Password must be at least 6 characters.',
    },
    // Auth - Signup
    signup: {
      title: 'Sign Up',
      subtitle: 'Create an account to save your favorite videos.',
      nickname: 'Nickname',
      email: 'Email',
      password: 'Password',
      nicknamePlaceholder: 'Your cool name',
      emailPlaceholder: 'm@example.com',
      createAccountButton: 'Create Account',
      creatingAccount: 'Creating Account...',
      haveAccount: 'Already have an account?',
      loginLink: 'Log in',
      signupFailed: 'Sign Up Failed',
      signupFailedDesc: 'This email might already be in use.',
      nicknameMin: 'Nickname must be at least 2 characters.',
      invalidEmail: 'Invalid email address.',
      passwordMin: 'Password must be at least 6 characters.',
    },
  },
};

export type TranslationKeys = typeof translations.tr;
