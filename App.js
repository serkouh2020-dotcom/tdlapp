// ============================================================================
//  TADLALLTE — Application Mobile (React Native / Expo)  ·  v2 REDESIGN
//  Enchères d'artisanat marocain en direct — "The Sotheby's of Marrakech"
//
//  ⚙️ INSTALLATION (une seule fois) :
//     npx create-expo-app tadlallte-mobile --template blank
//     cd tadlallte-mobile
//     npx expo install @react-native-async-storage/async-storage react-native-webview expo-image-picker lottie-react-native react-native-safe-area-context expo-navigation-bar
//     npm install socket.io-client
//     -> remplacez App.js par ce fichier, puis : npx expo start
//
//  🎬 ANIMATIONS OBLIGATOIRES — créez un dossier `assets/anim/` et placez-y :
//     assets/anim/dlala.json   (splash de démarrage)
//     assets/anim/win.json     (gagnant de l'enchère)
//     assets/anim/laugh.json   (quand on est surenchéri)
//     (téléchargez des Lottie JSON sur lottiefiles.com si besoin)
//
//  🌍 LANGUE : l'arabe est la langue PAR DÉFAUT (ar / fr / en, mémorisée).
//
//  📹 LIVE DEPUIS LE TÉLÉPHONE : le vendeur diffuse sa caméra directement
//     depuis l'app. Ajoutez dans app.json :
//     "android": { "permissions": ["CAMERA", "RECORD_AUDIO", "MODIFY_AUDIO_SETTINGS"] },
//     "ios": { "infoPlist": {
//        "NSCameraUsageDescription": "Tadlallte utilise la caméra pour diffuser vos lives.",
//        "NSMicrophoneUsageDescription": "Tadlallte utilise le micro pour diffuser vos lives." } }
//
//  📱 TEST LOCAL : mettez USE_PRODUCTION=false + l'IP de votre PC ci-dessous.
// ============================================================================

import { Feather, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Google from 'expo-auth-session/providers/google';
import * as ImagePicker from 'expo-image-picker';
import * as NavigationBar from 'expo-navigation-bar';
import * as WebBrowser from 'expo-web-browser';
import LottieView from 'lottie-react-native';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  BackHandler,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  PanResponder, PermissionsAndroid, Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { io } from 'socket.io-client';

WebBrowser.maybeCompleteAuthSession();

// ============================================================================
// 1. CONFIGURATION — ⚠️ IP locale pour tests / domaine production
// ============================================================================
const DEV_PC_IP = '167.233.130.150';    // ⚠️ IPv4 de votre PC pour tester en local (ipconfig)
const USE_PRODUCTION = true;            // true = pointe sur le site en ligne

const BASE = USE_PRODUCTION ? 'https://tadlalte.com' : `http://${DEV_PC_IP}:5000`;
const API = `${BASE}/api`;
const SOCKET_URL = BASE;

// 🔑 CONNEXION GOOGLE — collez ici vos 3 Client IDs OAuth
// (console.cloud.google.com -> APIs & Services -> Credentials -> Create OAuth client ID)
//  · Web application  -> GOOGLE_WEB_CLIENT_ID
//  · Android (package com.tadlalte.app + empreinte SHA-1 de `eas credentials`)
//  · iOS (bundle com.tadlalte.app)
const GOOGLE_WEB_CLIENT_ID = 'REMPLACEZ-MOI.apps.googleusercontent.com';
const GOOGLE_ANDROID_CLIENT_ID = 'REMPLACEZ-MOI.apps.googleusercontent.com';
const GOOGLE_IOS_CLIENT_ID = 'REMPLACEZ-MOI.apps.googleusercontent.com';
// Le bouton Google n'apparaît que lorsque les vrais identifiants sont collés ci-dessus
// (et ajoutés côté serveur dans backend/.env : GOOGLE_CLIENT_IDS=web,android,ios).
const GOOGLE_ENABLED = ![GOOGLE_WEB_CLIENT_ID, GOOGLE_ANDROID_CLIENT_ID, GOOGLE_IOS_CLIENT_ID].some((id) => id.startsWith('REMPLACEZ'));

// 🌍 Traduction des catégories (la base de données stocke les noms français ;
// l'affichage est traduit ici — les appels API envoient toujours le nom français)
const CATS_I18N = {
  'Vêtements & Mode': ['الملابس والأزياء', 'Clothing & Fashion'],
  'Chaussures': ['الأحذية', 'Shoes'],
  'Sacs & Accessoires': ['الحقائب والإكسسوارات', 'Bags & Accessories'],
  'Bijoux & Montres': ['المجوهرات والساعات', 'Jewelry & Watches'],
  'Électronique': ['الإلكترونيات', 'Electronics'],
  'Téléphones & Tablettes': ['الهواتف والأجهزة اللوحية', 'Phones & Tablets'],
  'Ordinateurs & Informatique': ['الحواسيب والمعلوميات', 'Computers & IT'],
  'Maison & Décoration': ['المنزل والديكور', 'Home & Decor'],
  'Meubles': ['الأثاث', 'Furniture'],
  'Électroménager': ['الأجهزة المنزلية', 'Home Appliances'],
  'Beauté & Cosmétiques': ['الجمال ومستحضرات التجميل', 'Beauty & Cosmetics'],
  'Santé & Bien-être': ['الصحة والعافية', 'Health & Wellness'],
  'Alimentation & Épicerie': ['الأغذية والمواد الغذائية', 'Food & Grocery'],
  'Restaurants & Traiteurs': ['المطاعم والضيافة', 'Restaurants & Catering'],
  'Artisanat': ['الصناعة التقليدية والحرف', 'Handicrafts & Artisan Goods'],
  'Tapis & Textiles': ['السجاد والمنسوجات', 'Carpets & Textiles'],
  'Antiquités & Art': ['التحف والفنون', 'Antiques & Art'],
  'Services': ['الخدمات', 'Services'],
  'Automobile & Véhicules': ['السيارات والمركبات', 'Automotive & Vehicles'],
  'Pièces auto': ['قطع غيار السيارات', 'Auto Parts'],
  'Construction & Matériaux': ['البناء ومواد البناء', 'Construction & Building Materials'],
  'Outillage & Équipement': ['المعدات والأدوات', 'Tools & Equipment'],
  'Sport & Fitness': ['الرياضة واللياقة', 'Sports & Fitness'],
  'Livres & Papeterie': ['الكتب والقرطاسية', 'Books & Stationery'],
  'Jouets & Enfants': ['الألعاب ومستلزمات الأطفال', 'Toys & Kids'],
  'Puériculture': ['مستلزمات الرضّع', 'Baby Products'],
  'Animaux': ['الحيوانات الأليفة', 'Pets & Animals'],
  'Immobilier': ['العقارات', 'Real Estate'],
  'Agriculture & Jardin': ['الفلاحة والحدائق', 'Agriculture & Garden'],
  'Instruments de musique': ['الآلات الموسيقية', 'Musical Instruments'],
  'Voyage & Bagagerie': ['السفر والأمتعة', 'Travel & Luggage'],
};
const catLabel = (name, lang) => {
  const e = CATS_I18N[name];
  if (!e) return name || '';
  return lang === 'ar' ? e[0] : lang === 'en' ? e[1] : name;
};

const { width: W, height: H } = Dimensions.get('window');

// 💰 Règles argent (lancement Casablanca)
const DELIVERY_FEE = 15;           // frais de livraison réservés sur le solde acheteur
const COMMISSION_RATE = 0.05;      // 5% commission site (prélevée côté vendeur)
const maxBiddable = (bal) => Math.max(0, (Number(bal) || 0) - DELIVERY_FEE);
const hasMoney = (u) => (Number(u?.wallet_balance) || 0) > 0;   // badge bleu

// 🎬 Animations Lottie embarquées (fichiers requis dans assets/anim/)
const ANIM = {
  dlala: require('./assets/anim/dlala.json'),
  win:   require('./assets/anim/win.json'),
  laugh: require('./assets/anim/laugh.json'),
};

// ============================================================================
// 2. THÈME — Luxe marocain : obsidienne, or du désert, ivoire
// ============================================================================
const T = {
  bg: '#FFFFFF',            // blanc pur — app claire
  card: '#F7F4EE',          // crème très clair (cartes, champs)
  cardSoft: '#EFEAE1',
  gold: '#C9971C',          // or profond, lisible sur blanc
  goldSoft: 'rgba(201,151,28,0.10)',
  goldBorder: 'rgba(201,151,28,0.40)',
  ivory: '#26150A',         // ⚠ devenu la couleur d'ENCRE (texte principal)
  sand: '#8A6D4B',          // brun moyen — texte secondaire
  muted: '#A2937E',
  line: 'rgba(38,21,10,0.08)',
  crimson: '#E0342B',       // rouge vif badge LIVE (style Whatnot)
  green: '#1E9E63',
  glass: 'rgba(10,8,6,0.55)',   // reste sombre : superpositions sur la vidéo
  serif: Platform.OS === 'ios' ? 'Georgia' : 'serif',
};

// ============================================================================
// 3. I18N — l'arabe est la langue PAR DÉFAUT. Chaque texte passe par t().
// ============================================================================
const L = {
  ar: {
    // Auth
    login: 'تسجيل الدخول', register: 'إنشاء حساب', buyer: 'مشتري', buyer_sub: 'أزايد وأقتني',
    vendor: 'بائع', vendor_sub: 'عندي حانوت', full_name: 'الاسم الكامل', email: 'البريد الإلكتروني',
    password_ph: 'كلمة المرور (8 أحرف فأكثر)', enter_halqa: 'ادخل إلى الحلقة', create_account: 'إنشاء حسابي',
    auth_foot: 'مزادات مؤمّنة · محفظة بزطام · بث مباشر للحرفيين', fill_all: 'املأ جميع الحقول', or_with: 'أو', continue_google: 'المتابعة مع Google', continue_apple: 'المتابعة مع Apple',
    tagline: 'دار المزادات المغربية', welcome_reg: 'مرحباً بك في الحلقة! 🎉', marhba: 'مرحباً',
    // Home
    sbah: 'صباح الخير', bonjour: 'مساء النور', msa: 'مساء الخير', for_you: 'لك',
    search_ph: 'سجاد، مجوهرات، فخار، تحف...', live_section: 'مباشر من الحلقة', see_all: 'عرض الكل',
    collections: 'المجموعات', last_minutes: 'الدقائق الأخيرة ⏳', most_contested: 'الأكثر تنافساً 🔥',
    no_lots: 'لا توجد قطع نشطة حالياً', lots_word: 'قطعة', live_badge: 'مباشر', scheduled_badge: 'مبرمج',
    // Explore
    explore: 'استكشف', search_treasure: 'ابحث عن كنز...', all: 'الكل',
    sort_ending: 'تنتهي قريباً', sort_popular: 'الأكثر شعبية', sort_price_low: 'السعر ↑', sort_price_high: 'السعر ↓',
    no_results: 'لا نتائج. جرّب كلمة أخرى.', see_more: 'عرض المزيد',
    // Lot detail
    current_bid: 'المزايدة الحالية', bids_word: 'مزايدة', starting: 'البداية', ends_in: 'تنتهي خلال',
    ended: 'منتهي', story_title: 'قصة القطعة', provenance_label: 'المصدر', bid_history: 'سجل المزايدات',
    be_first: 'كن أول من يزايد على هذا الكنز.', added_fav: 'أضيفت إلى مفضلتك ♥', removed_fav: 'حذفت من المفضلة',
    your_lot: 'هذه قطعتك — المشترون يمكنهم المزايدة.', swipe_bid: 'اسحب للمزايدة', bid_sent: '✓ تم إرسال المزايدة',
    bid_placed: 'تمت مزايدتك بمبلغ', seller: 'بائع',
    // Live list
    live_halqa_title: 'الحلقة المباشرة', no_lives: 'لا يوجد بث حالياً. عد قريباً!', scheduled_title: 'مبرمجة',
    // Live room
    connecting: 'جارٍ الاتصال بالبث...', waiting_seller: 'في انتظار البائع...', unmute: '🔊 تفعيل الصوت',
    regie_mode: 'وضع الإخراج', regie_text: 'بث الكاميرا يتم من حاسوبك على tadlalte.com.\nمن هنا تدير الدردشة والمزادات.',
    start_live: '▶ بدء البث', start_auction: '🔨 إطلاق مزاد', adjudicate: 'إنهاء البيع الآن 🔨',
    bid_btn: 'زايد', no_bid_yet: 'لا مزايدات — كن الأول!', sold_title: 'بيعت! مبروك 🎉', unsold_title: 'لم تُبع',
    winner_is: 'الفائز هو', for_amount: 'مقابل', say_salam: 'قل سلام للحلقة 👋', chat_ph: 'دردش في الحلقة...',
    start_auction_30: 'إطلاق مزاد 30 ثانية', pick_lot_price: 'اختر قطعة وسعراً', lets_go: '🔨 انطلق!',
    cancel: 'إلغاء', no_active_lots: 'لا قطع نشطة. أضف منتجاً أولاً.', start_price_ph: 'سعر البداية (درهم)',
    quick_sell: 'بيع حر ⚡', my_products: 'منتجاتي', product_name_ph: 'اسم المنتج (مثال: قفطان مطرز)',
    optional_photo: 'صورة (اختياري)', creating: 'جارٍ الإنشاء...',
    sell_anything: 'بِع أي شيء مباشرة — اكتب الاسم والسعر فقط.',
    reconnecting: 'إعادة الاتصال...', lagging: 'البث متقطع...', outbid_live: 'تم تجاوز مزايدتك! 😂',
    delete_msg: 'حذف الرسالة', mute_user: 'كتم المستخدم', moderation_q: 'الإشراف على الرسالة',
    msg_deleted: 'تم حذف الرسالة', user_muted: 'تم كتم المستخدم',  live_started: 'بدأ البث!',
    broadcast_start: 'بدء البث المباشر', broadcast_stop: 'إيقاف البث', preparing_cam: 'جارٍ تشغيل الكاميرا...',
    you_are_live: 'أنت الآن على الهواء! 🔴', flip_cam: 'قلب الكاميرا',
    cam_perm_needed: 'اسمح بالوصول إلى الكاميرا والميكروفون في إعدادات هاتفك حتى تبث مباشرة من التطبيق.',
    product_details: 'تفاصيل المنتج', close: 'إغلاق', you_winning: '✓ أنت في الصدارة', crown: '👑',
    viewers_word: 'مشاهد',
    // Wallet
    wallet_title: 'محفظة بزطام', balance: 'الرصيد المتاح', deposit: '＋ إيداع', withdraw: 'سحب',
    balance_hint: 'مزايداتك تُحجز مؤقتاً أثناء المزاد وتُسترد إذا تم تجاوزك.', history: 'السجل',
    no_txns: 'لا معاملات بعد', deposit_title: 'إيداع بزطام', withdraw_title: 'سحب إلى بنكي',
    amount_dep: 'المبلغ (50 - 500 000 درهم)', rib_label: 'رقم الحساب البنكي RIB (24 رقم)', holder_label: 'اسم صاحب الحساب', rib_invalid: 'RIB غير صحيح: خاصو يكون 24 رقم', amount_wd: 'المبلغ (100 درهم كحد أدنى)',
    card: '💳 بطاقة', cash: '🏪 كاش بليس', transfer: '🏦 تحويل', confirm: 'تأكيد', enter_amount: 'أدخل مبلغاً',
    held_balance: 'رصيد محجوز', held_hint: 'مبالغ من مبيعاتك تُحرَّر بعد تأكيد التسليم.',
    bank_transfer: 'تحويل بنكي', our_rib: 'حسابنا البنكي (RIB)', deposit_unavailable: 'الإيداع غير متاح مؤقتاً. تواصل معنا.', copy_rib: 'نسخ',
    upload_receipt: 'أرفق وصل التحويل', receipt_added: 'تم إرفاق الوصل ✓',
    deposit_pending: 'سنضيف رصيدك خلال أقل من 48 ساعة بعد التحقق من الوصل.', send_receipt: 'إرسال الوصل',
    delivery_reserved: 'محجوز للتوصيل', max_biddable: 'أقصى مبلغ للمزايدة', delivery_fee_label: 'رسوم التوصيل 15 درهم',
    blue_verified: 'مشترٍ موثّق 💎', rib_copied: 'تم نسخ RIB',
    souk_banner: 'أنت مشترٍ موثّق 💎 — البائعون يرونك! اختر بثاً وادخل الحلقة', souk_hint: 'كل البثوث المباشرة الآن — البائعون ينادونك',
    // Notifications
    notifications: 'الإشعارات', nothing_new: 'لا جديد حالياً',
    // Profile
    my_space: 'فضائي', vendor_role: '🏺 بائع — حانوت', buyer_role: '🛍 مشتري', verified: '✓ موثّق',
    active_lots: 'قطع نشطة', sales: 'مبيعات', revenue: 'إيرادات (درهم)',
    sub_title: '⭐ اشتراك الحانوت — 100 درهم/سنة', sub_txt: 'ضروري لبيع القطع وإنشاء بث مباشر.',
    activate_hanout: 'تفعيل حانوتي', sell_item: 'عرض قطعة للبيع', create_live: 'إنشاء بث مباشر',
    my_inventory: 'مخزوني', my_favorites: 'مفضلتي', my_orders: 'طلباتي', wallet_menu: 'محفظة بزطام',
    notif_menu: 'الإشعارات', logout: 'تسجيل الخروج', allow_photos: 'اسمح بالوصول إلى الصور',
    avatar_updated: 'تم تحديث صورة الملف!', language: 'اللغة · Langue',
    // Lists
    inventory_title: 'مخزوني', orders_title: 'طلباتي', watchlist_title: 'مفضلتي',
    claim_title: 'أكّد شراءك', claim_sub: 'ربحت هذا المنتج. أكّد رغبتك فيه.',
    claim_yes: 'نعم، أريده', claim_no: 'تراجع', claim_left: 'المتبقي',
    claim_ok: 'تم تأكيد الشراء', claim_expired: 'انتهت مهلة التأكيد',
    addr_title: 'عنوان التوصيل', addr_sub: 'مطلوب لإرسال طلبك',
    addr_name: 'الاسم الكامل', addr_phone: 'الهاتف', addr_line1: 'العنوان',
    addr_line2: 'معلومات إضافية', addr_city: 'المدينة', addr_zip: 'الرمز البريدي',
    addr_save: 'حفظ العنوان', addr_saved: 'تم حفظ العنوان',
    addr_required: 'يرجى ملء الحقول المطلوبة',
    photos_add: 'إضافة صور', photos_count: '{n} من 10', photos_main: 'رئيسية',
    photos_max: 'الحد الأقصى 10 صور', photos_remove: 'حذف',
    empty_here: 'المكان فارغ هنا حالياً', buyer_label: 'المشتري', seller_label: 'البائع',
    // Add lot
    sell_title: 'عرض للبيع', add_photo_treasure: 'أضف صورة الكنز', title_ph: 'العنوان (مثال: سجادة بني وريان قديمة)',
    story_ph: 'القصة، الأصل، الحالة...', collection: 'المجموعة', price_ph: 'سعر البداية (درهم)',
    city_ph: 'المدينة (مثال: مراكش)', seven_days: 'المزاد يدوم 7 أيام. الصورة تُخزّن بأمان على السحابة.',
    publish: 'النشر في قاعة البيع', required_fields: 'العنوان، الصورة، المجموعة والسعر مطلوبة',
    on_sale: 'كنزك معروض للبيع! 🎉',
    // Create live
    create_live_title: 'إنشاء بث مباشر', live_title_ph: 'العنوان (مثال: كنوز الأطلس — بيع المساء)',
    lots_present: 'القطع التي ستُعرض في البث', add_first: 'أضف منتجات إلى مخزونك أولاً.',
    camera_note: '📱 البث يتم مباشرة من كاميرا هاتفك. أنشئ الجلسة ثم اضغط « بدء البث المباشر ».',
    create_session: 'إنشاء الجلسة', live_created: 'تم إنشاء البث! وضع الإخراج مفعّل.',
     give_title: 'أعط عنواناً لبثك',
    phone_verify_title: 'توثيق رقم الهاتف', verify_phone_btn: 'وثّق رقم هاتفك', phone_verified_badge: 'الهاتف موثّق ✓',
    phone_label: 'رقم الهاتف', phone_ph: '0612345678', phone_hint: 'سنرسل لك رمزاً عبر رسالة نصية للتأكد من رقمك.',
    send_code: 'إرسال الرمز', code_sent_to: 'تم إرسال الرمز إلى', confirm_code: 'تأكيد الرمز',
    resend_code: 'إعادة الإرسال', change_number: 'تغيير الرقم', phone_verified_ok: 'تم توثيق رقم هاتفك! ✓', invalid_code: 'الرمز غير صحيح',
    send_via: 'استلام الرمز عبر', phone_required_msg: 'وثّق رقم هاتفك أولاً للمتابعة 📱', whatsapp_opt: 'واتساب', sms_opt: 'رسالة SMS', recommended_tag: 'موصى به · أسرع',
    // Tabs
    tab_home: 'الرئيسية', tab_explore: 'استكشف', tab_live: 'مباشر', tab_wallet: 'بزطام', tab_profile: 'ملفي',
  },
  fr: {
    login: 'Connexion', register: 'Inscription', buyer: 'Acheteur', buyer_sub: "Je chine & j'enchéris",
    vendor: 'Vendeur', vendor_sub: "J'ai un Hanout", full_name: 'Nom complet', email: 'Email',
    password_ph: 'Mot de passe (8+ caractères)', enter_halqa: 'Entrer dans la Halqa', create_account: 'Créer mon compte',
    auth_foot: 'Enchères sécurisées · Portefeuille Bztam · Lives artisans', fill_all: 'Remplissez tous les champs', or_with: 'ou', continue_google: 'Continuer avec Google', continue_apple: 'Continuer avec Apple',
    tagline: "La maison d'enchères du Maroc", welcome_reg: 'Bienvenue dans la Halqa ! 🎉', marhba: 'Marhba',
    sbah: 'Sbah lkhir', bonjour: 'Bonjour', msa: 'Msa lkhir', for_you: 'Pour vous',
    search_ph: 'Tapis, bijoux, astrolabes, poterie...', live_section: 'En direct de la Halqa', see_all: 'Tout voir',
    collections: 'Collections', last_minutes: 'Dernières minutes ⏳', most_contested: 'Les plus disputés 🔥',
    no_lots: 'Aucun lot actif pour le moment', lots_word: 'lots', live_badge: 'EN DIRECT', scheduled_badge: 'PROGRAMMÉ',
    explore: 'Explorer', search_treasure: 'Rechercher un trésor...', all: 'Tout',
    sort_ending: 'Fin proche', sort_popular: 'Populaires', sort_price_low: 'Prix ↑', sort_price_high: 'Prix ↓',
    no_results: 'Aucun résultat. Essayez un autre mot.', see_more: 'Voir plus',
    current_bid: 'Enchère actuelle', bids_word: 'mises', starting: 'départ', ends_in: 'Se termine dans',
    ended: 'Terminé', story_title: 'Histoire de la pièce', provenance_label: 'Provenance', bid_history: 'Historique des enchères',
    be_first: 'Soyez le premier à enchérir sur ce trésor.', added_fav: 'Ajouté à vos favoris ♥', removed_fav: 'Retiré des favoris',
    your_lot: "C'est votre lot — les acheteurs peuvent enchérir.", swipe_bid: 'Glissez pour enchérir', bid_sent: '✓ Enchère envoyée',
    bid_placed: 'Enchère placée de', seller: 'Vendeur',
    live_halqa_title: 'La Halqa en direct', no_lives: 'Aucun live pour le moment. Revenez bientôt !', scheduled_title: 'Programmés',
    connecting: 'Connexion au direct...', waiting_seller: 'En attente du vendeur...', unmute: '🔊 Activer le son',
    regie_mode: 'Mode Régie', regie_text: 'Diffusez votre caméra depuis votre ordinateur sur tadlalte.com.\nPilotez ici le chat et les enchères.',
    start_live: '▶ Démarrer le live', start_auction: '🔨 Lancer une enchère', adjudicate: 'Adjuger maintenant 🔨',
    bid_btn: 'ENCHÉRIR', no_bid_yet: 'Aucune mise — à vous !', sold_title: 'ADJUGÉ — VENDU ! 🎉', unsold_title: 'Non vendu',
    winner_is: 'Le gagnant est', for_amount: 'pour', say_salam: 'Dites salam à la Halqa 👋', chat_ph: 'Discuter dans la Halqa...',
    start_auction_30: 'Lancer une enchère de 30s', pick_lot_price: 'Choisissez un lot et un prix', lets_go: "🔨 C'est parti !",
    cancel: 'Annuler', no_active_lots: "Aucun lot actif. Ajoutez d'abord un produit.", start_price_ph: 'Prix de départ (MAD)',
    quick_sell: 'Vente libre ⚡', my_products: 'Mes produits', product_name_ph: 'Nom du produit (ex: caftan brodé)',
    optional_photo: 'Photo (optionnel)', creating: 'Création...',
    sell_anything: 'Vendez ce que vous voulez en direct — juste un nom et un prix.',
    reconnecting: 'Reconnexion...', lagging: 'Direct instable...', outbid_live: 'Vous avez été surenchéri ! 😂',
    delete_msg: 'Supprimer le message', mute_user: "Bloquer l'utilisateur", moderation_q: 'Modérer ce message',
    msg_deleted: 'Message supprimé', user_muted: 'Utilisateur bloqué',  live_started: 'Live démarré !',
    broadcast_start: 'Démarrer la diffusion', broadcast_stop: 'Arrêter la diffusion', preparing_cam: 'Ouverture de la caméra...',
    you_are_live: 'Vous êtes en direct ! 🔴', flip_cam: 'Retourner la caméra',
    cam_perm_needed: 'Autorisez la caméra et le micro dans les réglages du téléphone pour diffuser directement depuis l\'application.',
    product_details: 'Détails du produit', close: 'Fermer', you_winning: '✓ Vous êtes en tête', crown: '👑',
    viewers_word: 'spectateurs',
    wallet_title: 'Portefeuille Bztam', balance: 'Solde disponible', deposit: '＋ Déposer', withdraw: 'Retirer',
    balance_hint: "Vos mises sont bloquées le temps de l'enchère puis remboursées si vous êtes dépassé.", history: 'Historique',
    no_txns: 'Aucune transaction pour l’instant', deposit_title: 'Déposer des Bztam', withdraw_title: 'Retirer vers ma banque',
    amount_dep: 'Montant (50 - 500 000 MAD)', rib_label: 'RIB (24 chiffres)', holder_label: 'Titulaire du compte', rib_invalid: 'RIB invalide : 24 chiffres requis', amount_wd: 'Montant (min 100 MAD)',
    card: '💳 Carte', cash: '🏪 Cash Plus', transfer: '🏦 Virement', confirm: 'Confirmer', enter_amount: 'Entrez un montant',
    held_balance: 'Solde bloqué', held_hint: 'Montants de vos ventes, libérés après confirmation de livraison.',
    bank_transfer: 'Virement bancaire', our_rib: 'Notre RIB', deposit_unavailable: 'Dépôt temporairement indisponible. Contactez-nous.', copy_rib: 'Copier',
    upload_receipt: 'Joindre le reçu du virement', receipt_added: 'Reçu joint ✓',
    deposit_pending: 'Votre solde sera crédité sous 48h après vérification du reçu.', send_receipt: 'Envoyer le reçu',
    delivery_reserved: 'Réservé livraison', max_biddable: 'Montant max à miser', delivery_fee_label: 'Frais de livraison 15 DH',
    blue_verified: 'Acheteur vérifié 💎', rib_copied: 'RIB copié',
    souk_banner: 'Vous êtes un acheteur vérifié 💎 — les vendeurs vous voient ! Choisissez un live', souk_hint: 'Tous les lives en cours — les vendeurs vous appellent',
    notifications: 'Notifications', nothing_new: "Rien de nouveau pour l'instant",
    my_space: 'Mon espace', vendor_role: '🏺 Vendeur — Hanout', buyer_role: '🛍 Acheteur', verified: '✓ Vérifié',
    active_lots: 'Lots actifs', sales: 'Ventes', revenue: 'Revenus MAD',
    sub_title: '⭐ Abonnement Hanout — 100 MAD/an', sub_txt: 'Nécessaire pour vendre des lots et créer des lives.',
    activate_hanout: 'Activer mon Hanout', sell_item: 'Mettre un objet en vente', create_live: 'Créer un live',
    my_inventory: 'Mon inventaire', my_favorites: 'Mes favoris', my_orders: 'Mes commandes', wallet_menu: 'Portefeuille Bztam',
    notif_menu: 'Notifications', logout: 'Se déconnecter', allow_photos: "Autorisez l'accès aux photos",
    avatar_updated: 'Photo de profil mise à jour !', language: 'Langue · اللغة',
    inventory_title: 'Mon inventaire', orders_title: 'Mes commandes', watchlist_title: 'Mes favoris',
    claim_title: 'Confirmez votre achat', claim_sub: 'Vous avez remporté ce produit. Confirmez que vous le voulez.',
    claim_yes: 'Oui, je le veux', claim_no: 'Renoncer', claim_left: 'Restant',
    claim_ok: 'Achat confirmé', claim_expired: 'Le délai de confirmation est écoulé',
    addr_title: 'Adresse de livraison', addr_sub: 'Nécessaire pour expédier votre commande',
    addr_name: 'Nom complet', addr_phone: 'Téléphone', addr_line1: 'Adresse',
    addr_line2: 'Complément', addr_city: 'Ville', addr_zip: 'Code postal',
    addr_save: 'Enregistrer l\'adresse', addr_saved: 'Adresse enregistrée',
    addr_required: 'Veuillez remplir les champs obligatoires',
    photos_add: 'Ajouter des photos', photos_count: '{n} sur 10', photos_main: 'Principale',
    photos_max: 'Maximum 10 photos', photos_remove: 'Retirer',
    empty_here: "C'est vide ici pour l'instant", buyer_label: 'Acheteur', seller_label: 'Vendeur',
    sell_title: 'Mettre en vente', add_photo_treasure: 'Ajouter la photo du trésor', title_ph: 'Titre (ex: Tapis Beni Ouarain vintage)',
    story_ph: 'Histoire, origine, état...', collection: 'Collection', price_ph: 'Prix de départ (MAD)',
    city_ph: 'Ville (ex: Marrakech)', seven_days: "L'enchère durera 7 jours. La photo est stockée en sécurité sur le cloud.",
    publish: 'Publier dans la salle des ventes', required_fields: 'Titre, photo, collection et prix sont requis',
    on_sale: 'Votre trésor est en vente ! 🎉',
    create_live_title: 'Créer un live', live_title_ph: "Titre (ex: Trésors de l'Atlas — vente du soir)",
    lots_present: 'Lots à présenter pendant le live', add_first: "Ajoutez d'abord des produits à votre inventaire.",
    camera_note: '📱 La caméra diffuse directement depuis votre téléphone. Créez la session puis appuyez sur « Démarrer la diffusion ».',
    create_session: 'Créer la session', live_created: 'Live créé ! Mode Régie activé.',
     give_title: 'Donnez un titre à votre live',
    phone_verify_title: 'Vérification du téléphone', verify_phone_btn: 'Vérifier mon numéro', phone_verified_badge: 'Téléphone vérifié ✓',
    phone_label: 'Numéro de téléphone', phone_ph: '0612345678', phone_hint: 'Nous vous enverrons un code par SMS pour confirmer votre numéro.',
    send_code: 'Envoyer le code', code_sent_to: 'Code envoyé au', confirm_code: 'Confirmer le code',
    resend_code: 'Renvoyer', change_number: 'Changer de numéro', phone_verified_ok: 'Votre numéro est vérifié ! ✓', invalid_code: 'Code incorrect',
    send_via: 'Recevoir le code par', phone_required_msg: "Vérifiez d'abord votre numéro de téléphone 📱", whatsapp_opt: 'WhatsApp', sms_opt: 'SMS', recommended_tag: 'Recommandé · rapide',
    tab_home: 'Accueil', tab_explore: 'Explorer', tab_live: 'Live', tab_wallet: 'Bztam', tab_profile: 'Profil',
  },
  en: {
    login: 'Login', register: 'Register', buyer: 'Buyer', buyer_sub: 'I browse & bid',
    vendor: 'Seller', vendor_sub: 'I own a Hanout', full_name: 'Full name', email: 'Email',
    password_ph: 'Password (8+ characters)', enter_halqa: 'Enter the Halqa', create_account: 'Create my account',
    auth_foot: 'Secure auctions · Bztam wallet · Artisan lives', fill_all: 'Fill in all fields', or_with: 'or', continue_google: 'Continue with Google', continue_apple: 'Continue with Apple',
    tagline: "Morocco's auction house", welcome_reg: 'Welcome to the Halqa! 🎉', marhba: 'Marhba',
    sbah: 'Good morning', bonjour: 'Hello', msa: 'Good evening', for_you: 'For You',
    search_ph: 'Carpets, jewelry, astrolabes, pottery...', live_section: 'Live from the Halqa', see_all: 'See all',
    collections: 'Collections', last_minutes: 'Last minutes ⏳', most_contested: 'Most contested 🔥',
    no_lots: 'No active lots right now', lots_word: 'lots', live_badge: 'LIVE', scheduled_badge: 'SCHEDULED',
    explore: 'Explore', search_treasure: 'Search for a treasure...', all: 'All',
    sort_ending: 'Ending soon', sort_popular: 'Popular', sort_price_low: 'Price ↑', sort_price_high: 'Price ↓',
    no_results: 'No results. Try another word.', see_more: 'See more',
    current_bid: 'Current bid', bids_word: 'bids', starting: 'start', ends_in: 'Ends in',
    ended: 'Ended', story_title: 'Story of the piece', provenance_label: 'Provenance', bid_history: 'Bid history',
    be_first: 'Be the first to bid on this treasure.', added_fav: 'Added to favorites ♥', removed_fav: 'Removed from favorites',
    your_lot: 'This is your lot — buyers can bid.', swipe_bid: 'Swipe to bid', bid_sent: '✓ Bid sent',
    bid_placed: 'Bid placed of', seller: 'Seller',
    live_halqa_title: 'The live Halqa', no_lives: 'No lives right now. Come back soon!', scheduled_title: 'Scheduled',
    connecting: 'Connecting to the live...', waiting_seller: 'Waiting for the seller...', unmute: '🔊 Enable sound',
    regie_mode: 'Control Room', regie_text: 'Broadcast your camera from your computer at tadlalte.com.\nManage chat and auctions from here.',
    start_live: '▶ Start the live', start_auction: '🔨 Start an auction', adjudicate: 'Hammer down now 🔨',
    bid_btn: 'BID', no_bid_yet: 'No bids — be first!', sold_title: 'SOLD! 🎉', unsold_title: 'Unsold',
    winner_is: 'The winner is', for_amount: 'for', say_salam: 'Say salam to the Halqa 👋', chat_ph: 'Chat in the Halqa...',
    start_auction_30: 'Start a 30s auction', pick_lot_price: 'Pick a lot and a price', lets_go: "🔨 Let's go!",
    cancel: 'Cancel', no_active_lots: 'No active lots. Add a product first.', start_price_ph: 'Starting price (MAD)',
    quick_sell: 'Free sale ⚡', my_products: 'My products', product_name_ph: 'Product name (e.g. embroidered caftan)',
    optional_photo: 'Photo (optional)', creating: 'Creating...',
    sell_anything: 'Sell anything live — just a name and a price.',
    reconnecting: 'Reconnecting...', lagging: 'Stream lagging...', outbid_live: 'You have been outbid! 😂',
    delete_msg: 'Delete message', mute_user: 'Mute user', moderation_q: 'Moderate this message',
    msg_deleted: 'Message deleted', user_muted: 'User muted',  live_started: 'Live started!',
    broadcast_start: 'Start broadcasting', broadcast_stop: 'Stop broadcasting', preparing_cam: 'Opening camera...',
    you_are_live: 'You are live! 🔴', flip_cam: 'Flip camera',
    cam_perm_needed: 'Allow camera and microphone in your phone settings to broadcast directly from the app.',
    product_details: 'Product details', close: 'Close', you_winning: "✓ You're winning", crown: '👑',
    viewers_word: 'viewers',
    wallet_title: 'Bztam Wallet', balance: 'Available balance', deposit: '＋ Deposit', withdraw: 'Withdraw',
    balance_hint: 'Your bids are held during the auction and refunded if you are outbid.', history: 'History',
    no_txns: 'No transactions yet', deposit_title: 'Deposit Bztam', withdraw_title: 'Withdraw to my bank',
    amount_dep: 'Amount (50 - 500,000 MAD)', rib_label: 'Bank account RIB (24 digits)', holder_label: 'Account holder name', rib_invalid: 'Invalid RIB: 24 digits required', amount_wd: 'Amount (min 100 MAD)',
    card: '💳 Card', cash: '🏪 Cash Plus', transfer: '🏦 Transfer', confirm: 'Confirm', enter_amount: 'Enter an amount',
    held_balance: 'Held balance', held_hint: 'Amounts from your sales, released after delivery confirmation.',
    bank_transfer: 'Bank transfer', our_rib: 'Our bank details (RIB)', deposit_unavailable: 'Deposits are temporarily unavailable. Contact us.', copy_rib: 'Copy',
    upload_receipt: 'Attach transfer receipt', receipt_added: 'Receipt attached ✓',
    deposit_pending: 'Your balance will be credited within 48h after receipt verification.', send_receipt: 'Send receipt',
    delivery_reserved: 'Reserved for delivery', max_biddable: 'Max biddable', delivery_fee_label: 'Delivery fee 15 DH',
    blue_verified: 'Verified buyer 💎', rib_copied: 'RIB copied',
    souk_banner: "You're a verified buyer 💎 — sellers can see you! Pick a live", souk_hint: 'All lives happening now — sellers are calling you',
    notifications: 'Notifications', nothing_new: 'Nothing new for now',
    my_space: 'My space', vendor_role: '🏺 Seller — Hanout', buyer_role: '🛍 Buyer', verified: '✓ Verified',
    active_lots: 'Active lots', sales: 'Sales', revenue: 'Revenue MAD',
    sub_title: '⭐ Hanout subscription — 100 MAD/yr', sub_txt: 'Required to sell lots and create lives.',
    activate_hanout: 'Activate my Hanout', sell_item: 'List an item for sale', create_live: 'Create a live',
    my_inventory: 'My inventory', my_favorites: 'My favorites', my_orders: 'My orders', wallet_menu: 'Bztam Wallet',
    notif_menu: 'Notifications', logout: 'Log out', allow_photos: 'Allow photo access',
    avatar_updated: 'Profile photo updated!', language: 'Language · اللغة',
    inventory_title: 'My inventory', orders_title: 'My orders', watchlist_title: 'My favorites',
    claim_title: 'Confirm your purchase', claim_sub: 'You won this item. Confirm you want it.',
    claim_yes: 'Yes, I want it', claim_no: 'Decline', claim_left: 'Left',
    claim_ok: 'Purchase confirmed', claim_expired: 'The confirmation window has closed',
    addr_title: 'Delivery address', addr_sub: 'Required to ship your order',
    addr_name: 'Full name', addr_phone: 'Phone', addr_line1: 'Address',
    addr_line2: 'Additional info', addr_city: 'City', addr_zip: 'Postal code',
    addr_save: 'Save address', addr_saved: 'Address saved',
    addr_required: 'Please fill the required fields',
    photos_add: 'Add photos', photos_count: '{n} of 10', photos_main: 'Main',
    photos_max: 'Maximum 10 photos', photos_remove: 'Remove',
    empty_here: "It's empty here for now", buyer_label: 'Buyer', seller_label: 'Seller',
    sell_title: 'List for sale', add_photo_treasure: 'Add the treasure photo', title_ph: 'Title (e.g. Vintage Beni Ourain rug)',
    story_ph: 'Story, origin, condition...', collection: 'Collection', price_ph: 'Starting price (MAD)',
    city_ph: 'City (e.g. Marrakech)', seven_days: 'The auction lasts 7 days. The photo is stored safely in the cloud.',
    publish: 'Publish to the sales room', required_fields: 'Title, photo, collection and price are required',
    on_sale: 'Your treasure is on sale! 🎉',
    create_live_title: 'Create a live', live_title_ph: 'Title (e.g. Atlas treasures — evening sale)',
    lots_present: 'Lots to present during the live', add_first: 'Add products to your inventory first.',
    camera_note: '📱 The camera streams directly from your phone. Create the session then tap “Start broadcasting”.',
    create_session: 'Create the session', live_created: 'Live created! Control Room enabled.',
     give_title: 'Give your live a title',
    phone_verify_title: 'Phone verification', verify_phone_btn: 'Verify my number', phone_verified_badge: 'Phone verified ✓',
    phone_label: 'Phone number', phone_ph: '0612345678', phone_hint: 'We will send you a code by SMS to confirm your number.',
    send_code: 'Send code', code_sent_to: 'Code sent to', confirm_code: 'Confirm code',
    resend_code: 'Resend', change_number: 'Change number', phone_verified_ok: 'Your number is verified! ✓', invalid_code: 'Incorrect code',
    send_via: 'Receive the code via', phone_required_msg: 'Please verify your phone number first 📱', whatsapp_opt: 'WhatsApp', sms_opt: 'SMS', recommended_tag: 'Recommended · fast',
    tab_home: 'Home', tab_explore: 'Explore', tab_live: 'Live', tab_wallet: 'Bztam', tab_profile: 'Profile',
  },
};

// ============================================================================
// 4. HELPERS
// ============================================================================
const fmt = (n) => {
  const v = Math.round(Number(n) || 0);
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
};
const MAD = (n) => `${fmt(n)} MAD`;
const nextBidInc = (cur) => (Number(cur) < 10000 ? 100 : 500);

const timeLeft = (iso, lang = 'ar') => {
  if (!iso) return '';
  const diff = new Date(iso).getTime() - Date.now();
  const U = lang === 'ar' ? { end: 'منتهي', d: 'ي', h: 'س', m: 'د' }
          : lang === 'en' ? { end: 'Ended', d: 'd', h: 'h', m: 'min' }
          : { end: 'Terminé', d: 'j', h: 'h', m: 'min' };
  if (diff <= 0) return U.end;
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (d > 0) return `${d}${U.d} ${h}${U.h}`;
  if (h > 0) return `${h}${U.h} ${m}${U.m}`;
  return `${m}${U.m}`;
};

const timeAgo = (iso, lang = 'ar') => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (lang === 'ar') {
    if (m < 1) return 'الآن';
    if (m < 60) return `منذ ${m} د`;
    const h = Math.floor(m / 60);
    if (h < 24) return `منذ ${h} س`;
    return `منذ ${Math.floor(h / 24)} ي`;
  }
  if (lang === 'en') {
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  }
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h}h`;
  return `il y a ${Math.floor(h / 24)}j`;
};

// ============================================================================
// 5. CLIENT API (mêmes endpoints que le site web — NE PAS MODIFIER)
// ============================================================================
const api = {
  token: null,
  async load() { api.token = await AsyncStorage.getItem('token'); },
  async setToken(t) { api.token = t; if (t) await AsyncStorage.setItem('token', t); else await AsyncStorage.removeItem('token'); },
  headers(json = true) {
    const h = {};
    if (json) h['Content-Type'] = 'application/json';
    if (api.token) h['Authorization'] = `Bearer ${api.token}`;
    return h;
  },
  async req(method, endpoint, body, multipart = false) {
    const res = await fetch(`${API}${endpoint}`, {
      method,
      headers: api.headers(!multipart),
      body: multipart ? body : (body ? JSON.stringify(body) : undefined),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Erreur ${res.status}`);
    return data;
  },
  get: (e) => api.req('GET', e),
  post: (e, b) => api.req('POST', e, b),
  put: (e, b) => api.req('PUT', e, b),
  del: (e) => api.req('DELETE', e),
  upload: (e, formData) => api.req('POST', e, formData, true),
};

// ============================================================================
// 5bis. TÉLÉMÉTRIE UX — événements anonymes envoyés par lots au backend,
//       analysés chaque jour par l'IA (Claude) pour produire un rapport UX.
//       Aucune donnée sensible : noms d'écrans, erreurs, actions réussies.
// ============================================================================
const TRACK = {
  q: [],
  screen: '',
  session: Math.random().toString(36).slice(2) + Date.now().toString(36),
  push(event, meta) {
    try {
      TRACK.q.push({ event, screen: TRACK.screen, meta: meta || {}, ts: Date.now(), session: TRACK.session });
      if (TRACK.q.length >= 15) TRACK.flush();
    } catch (e) {}
  },
  async flush() {
    if (!TRACK.q.length) return;
    const batch = TRACK.q.splice(0, 50);
    try { await api.post('/analytics/events', { events: batch }); }
    catch (e) { TRACK.q = [...batch, ...TRACK.q].slice(-100); } // hors-ligne : on garde pour plus tard
  },
};
const track = (event, meta) => TRACK.push(event, meta);
setInterval(() => { TRACK.flush(); }, 25000);

// ============================================================================
// 6. CONTEXTE GLOBAL (utilisateur, portefeuille, toasts, LANGUE)
// ============================================================================
const Ctx = createContext(null);
const useApp = () => useContext(Ctx);

// ============================================================================
// 7. COMPOSANTS UI
// ============================================================================

const Toast = ({ toast }) => {
  const y = useRef(new Animated.Value(-120)).current;
  useEffect(() => {
    if (!toast) return;
    Animated.sequence([
      Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 8 }),
      Animated.delay(2600),
      Animated.timing(y, { toValue: -120, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [toast]);
  if (!toast) return null;
  const isErr = toast.type === 'error';
  return (
    <Animated.View style={[s.toast, { transform: [{ translateY: y }] }, isErr ? s.toastErr : s.toastOk]}>
      <Feather name={isErr ? 'alert-circle' : 'check-circle'} size={18} color={isErr ? '#FFD7D7' : '#0A0806'} />
      <Text style={[s.toastTxt, isErr && { color: T.crimson }]} numberOfLines={2}>{toast.msg}</Text>
    </Animated.View>
  );
};

const GoldBtn = ({ title, onPress, disabled, loading, outline, small, icon, style, danger }) => (
  <TouchableOpacity
    onPress={onPress}
    disabled={disabled || loading}
    activeOpacity={0.85}
    style={[
      outline ? s.btnOutline : s.btn,
      danger && !outline && { backgroundColor: T.crimson },
      small && { paddingVertical: 10, paddingHorizontal: 16 },
      (disabled || loading) && { opacity: 0.45 },
      style,
    ]}
  >
    {loading ? (
      <ActivityIndicator color={outline ? T.gold : '#0A0806'} />
    ) : (
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {icon ? <Feather name={icon} size={16} color={outline ? T.gold : danger ? '#fff' : '#0A0806'} style={{ marginRight: 8 }} /> : null}
        <Text style={[outline ? s.btnOutlineTxt : s.btnTxt, danger && !outline && { color: '#fff' }, small && { fontSize: 13 }]}>{title}</Text>
      </View>
    )}
  </TouchableOpacity>
);

const Chip = ({ label, active, onPress }) => (
  <TouchableOpacity onPress={onPress} style={[s.chip, active && s.chipActive]} activeOpacity={0.8}>
    <Text style={[s.chipTxt, active && s.chipTxtActive]}>{label}</Text>
  </TouchableOpacity>
);

const Section = ({ title, action, onAction, children }) => {
  const { rtl } = useApp();
  return (
    <View style={{ marginTop: 28 }}>
      <View style={[s.sectionHead, rtl && { flexDirection: 'row-reverse' }]}>
        <Text style={s.sectionTitle}>{title}</Text>
        {action ? (
          <TouchableOpacity onPress={onAction}><Text style={s.sectionAction}>{action}</Text></TouchableOpacity>
        ) : null}
      </View>
      {children}
    </View>
  );
};

const LivePulse = () => {
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 0.25, duration: 700, useNativeDriver: true }),
      Animated.timing(a, { toValue: 1, duration: 700, useNativeDriver: true }),
    ])).start();
  }, []);
  return <Animated.View style={[s.pulseDot, { opacity: a }]} />;
};

const Empty = ({ icon = 'inbox', text }) => (
  <View style={s.empty}>
    <View style={s.emptyIcon}><Feather name={icon} size={26} color={T.muted} /></View>
    <Text style={s.emptyTxt}>{text}</Text>
  </View>
);

const Loading = () => (
  <View style={{ paddingVertical: 60, alignItems: 'center' }}>
    <ActivityIndicator color={T.gold} size="large" />
  </View>
);

const Avatar = ({ uri, name, size = 40 }) => (
  uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: T.goldBorder }} />
  ) : (
    <View style={[s.avatarFallback, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={{ color: T.gold, fontWeight: '700', fontSize: size * 0.4 }}>{(name || '?').charAt(0).toUpperCase()}</Text>
    </View>
  )
);

// --- Sélecteur de langue (ar par défaut) ---
const LangSwitch = ({ compact }) => {
  const { lang, setLang } = useApp();
  return (
    <View style={[s.langRow, compact && { marginTop: 0 }]}>
      {[{ k: 'ar', l: 'العربية' }, { k: 'fr', l: 'Français' }, { k: 'en', l: 'English' }].map((o) => (
        <TouchableOpacity key={o.k} onPress={() => setLang(o.k)} style={[s.langBtn, lang === o.k && s.langBtnActive]} activeOpacity={0.8}>
          <Text style={[s.langTxt, lang === o.k && { color: '#0A0806' }]}>{o.l}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

// --- Glissez pour Enchérir ---
const SwipeToBid = ({ onConfirm, amount, disabled }) => {
  const { t } = useApp();
  const pan = useRef(new Animated.ValueXY()).current;
  const sliderW = W - 48;
  const knobW = 62;
  const maxTravel = sliderW - knobW - 8;
  const [done, setDone] = useState(false);

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled,
      onPanResponderMove: (_, g) => {
        const x = Math.max(0, Math.min(g.dx, maxTravel));
        pan.setValue({ x, y: 0 });
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx >= maxTravel * 0.9) {
          Animated.timing(pan, { toValue: { x: maxTravel, y: 0 }, duration: 120, useNativeDriver: false }).start(() => {
            setDone(true);
            onConfirm && onConfirm();
            setTimeout(() => {
              setDone(false);
              Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
            }, 1200);
          });
        } else {
          Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
        }
      },
    })
  ).current;

  const fillW = pan.x.interpolate({ inputRange: [0, maxTravel], outputRange: [knobW + 8, sliderW], extrapolate: 'clamp' });

  return (
    <View style={[s.swipeTrack, disabled && { opacity: 0.5 }]}>
      <Animated.View style={[s.swipeFill, { width: fillW }]} />
      <Text style={s.swipeLabel}>{done ? t('bid_sent') : `${t('swipe_bid')} · ${MAD(amount)}`}</Text>
      <Animated.View {...responder.panHandlers} style={[s.swipeKnob, { transform: [{ translateX: pan.x }] }]}>
        <Feather name={done ? 'check' : 'chevrons-right'} size={22} color="#0A0806" />
      </Animated.View>
    </View>
  );
};

const LotCard = ({ lot, onPress, wide }) => {
  const { t, lang } = useApp();
  return (
    <TouchableOpacity style={[s.lotCard, wide && { width: W * 0.62, marginRight: 14 }]} onPress={onPress} activeOpacity={0.9}>
      <View style={s.lotImgWrap}>
        {lot.primary_image ? (
          <Image source={{ uri: lot.primary_image }} style={s.lotImg} />
        ) : (
          <View style={[s.lotImg, s.lotImgPlaceholder]}><Feather name="image" size={26} color={T.muted} /></View>
        )}
        <View style={s.lotTimeChip}>
          <Feather name="clock" size={10} color={T.gold} />
          <Text style={s.lotTimeTxt}>{timeLeft(lot.auction_ends_at, lang)}</Text>
        </View>
        {lot.is_promoted ? <View style={s.promoChip}><Text style={s.promoTxt}>★</Text></View> : null}
      </View>
      <View style={{ padding: 12 }}>
        <Text style={s.lotCat}>{catLabel(lot.category, lang)}</Text>
        <Text style={s.lotTitle} numberOfLines={2}>{lot.title}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 8 }}>
          <View>
            <Text style={s.lotBidLabel}>{t('current_bid')}</Text>
            <Text style={s.lotBid}>{MAD(lot.current_bid)}</Text>
          </View>
          <Text style={s.lotBidCount}>{lot.bid_count || 0} {t('bids_word')}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

// ============================================================================
// 8. ÉCRANS — AUTHENTIFICATION
// ============================================================================
const AuthScreen = () => {
  const { login, register, socialLogin, toast, t } = useApp();
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('buyer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const logoScale = useRef(new Animated.Value(0.7)).current;

  // --- Google Sign-In (fonctionne dans les builds EAS, pas dans Expo Go) ---
  const [gRequest, gResponse, gPrompt] = Google.useIdTokenAuthRequest({
    clientId: GOOGLE_WEB_CLIENT_ID,
    androidClientId: GOOGLE_ANDROID_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
  });

  useEffect(() => {
    if (gResponse?.type === 'success' && gResponse.params?.id_token) {
      setSocialBusy(true);
      socialLogin('google', gResponse.params.id_token)
        .catch((e) => toast(e.message, 'error'))
        .finally(() => setSocialBusy(false));
    } else if (gResponse?.type === 'error') {
      toast('Google: ' + (gResponse.error?.message || 'erreur'), 'error');
    }
  }, [gResponse]);

  // --- Apple Sign-In (iOS uniquement — obligatoire sur l'App Store si Google est proposé) ---
  const appleLogin = async () => {
    try {
      setSocialBusy(true);
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (cred.identityToken) {
        const fullName = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(' ');
        await socialLogin('apple', cred.identityToken, fullName);
      }
    } catch (e) {
      if (e.code !== 'ERR_REQUEST_CANCELED') toast(e.message, 'error');
    }
    setSocialBusy(false);
  };

  useEffect(() => {
    Animated.spring(logoScale, { toValue: 1, friction: 5, useNativeDriver: true }).start();
  }, []);

  const submit = async () => {
    if (!email || !pw || (mode === 'register' && !name)) { toast(t('fill_all'), 'error'); return; }
    setBusy(true);
    try {
      if (mode === 'login') await login(email.trim(), pw);
      else await register({ name: name.trim(), email: email.trim(), password: pw, role });
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 28 }} keyboardShouldPersistTaps="handled">
        <Animated.View style={{ alignItems: 'center', marginBottom: 30, transform: [{ scale: logoScale }] }}>
          <View style={s.logoRing}><Text style={s.logoMark}>ت</Text></View>
          <Text style={s.logoName}>TADLALLTE</Text>
          <Text style={s.logoTag}>{t('tagline')}</Text>
        </Animated.View>

        <LangSwitch />

        <View style={s.segment}>
          {['login', 'register'].map((m) => (
            <TouchableOpacity key={m} style={[s.segmentBtn, mode === m && s.segmentBtnActive]} onPress={() => setMode(m)}>
              <Text style={[s.segmentTxt, mode === m && s.segmentTxtActive]}>{m === 'login' ? t('login') : t('register')}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {mode === 'register' && (
          <>
            <View style={{ flexDirection: 'row', marginBottom: 14 }}>
              {[
                { k: 'buyer', icon: 'shopping-bag', label: t('buyer'), sub: t('buyer_sub') },
                { k: 'vendor', icon: 'briefcase', label: t('vendor'), sub: t('vendor_sub') },
              ].map((r) => (
                <TouchableOpacity key={r.k} style={[s.roleCard, role === r.k && s.roleCardActive]} onPress={() => setRole(r.k)} activeOpacity={0.85}>
                  <Feather name={r.icon} size={20} color={role === r.k ? T.gold : T.muted} />
                  <Text style={[s.roleLabel, role === r.k && { color: T.ivory }]}>{r.label}</Text>
                  <Text style={s.roleSub}>{r.sub}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={s.input} placeholder={t('full_name')} placeholderTextColor={T.muted} value={name} onChangeText={setName} />
          </>
        )}

        <TextInput style={s.input} placeholder={t('email')} placeholderTextColor={T.muted} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <TextInput style={s.input} placeholder={t('password_ph')} placeholderTextColor={T.muted} value={pw} onChangeText={setPw} secureTextEntry />

        <GoldBtn title={mode === 'login' ? t('enter_halqa') : t('create_account')} onPress={submit} loading={busy} style={{ marginTop: 8 }} />

        {/* ---------- Connexions sociales ---------- */}
        {(GOOGLE_ENABLED || Platform.OS === 'ios') && (
          <View style={s.orRow}>
            <View style={s.orLine} /><Text style={s.orTxt}>{t('or_with')}</Text><View style={s.orLine} />
          </View>
        )}
        {GOOGLE_ENABLED && (
          <TouchableOpacity style={s.socialBtn} onPress={() => gPrompt()} disabled={!gRequest || socialBusy} activeOpacity={0.85}>
            {socialBusy ? <ActivityIndicator color={T.ivory} /> : (
              <>
                <Ionicons name="logo-google" size={19} color="#DB4437" />
                <Text style={s.socialTxt}>{t('continue_google')}</Text>
              </>
            )}
          </TouchableOpacity>
        )}
        {Platform.OS === 'ios' && (
          <TouchableOpacity style={[s.socialBtn, { backgroundColor: '#000', borderColor: '#000' }]} onPress={appleLogin} disabled={socialBusy} activeOpacity={0.85}>
            <Ionicons name="logo-apple" size={20} color="#fff" />
            <Text style={[s.socialTxt, { color: '#fff' }]}>{t('continue_apple')}</Text>
          </TouchableOpacity>
        )}

        <Text style={s.authFoot}>{t('auth_foot')}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// ============================================================================
// 9. ACCUEIL — style Whatnot : les LIVES d'abord, grande grille claire
// ============================================================================
const HomeScreen = ({ navigate }) => {
  const { user, wallet, t, lang, rtl } = useApp();
  const [lives, setLives] = useState([]);
  const [cats, setCats] = useState([]);
  const [lots, setLots] = useState([]);
  const [ending, setEnding] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [lv, ct, lt] = await Promise.all([
        api.get('/live/').catch(() => ({ sessions: [] })),
        api.get('/categories').catch(() => ({ categories: [] })),
        api.get('/lots?sort=ending_soon&page=1').catch(() => ({ lots: [] })),
      ]);
      setLives(lv.sessions || []);
      setCats(ct.categories || []);
      setEnding((lt.lots || []).slice(0, 6));
      const pop = await api.get('/lots?sort=most_bids&page=1').catch(() => ({ lots: [] }));
      setLots(pop.lots || []);
    } catch (e) {}
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Lives en premier (en direct avant programmés)
  const feed = [...lives].sort((a, b) => (a.status === 'live' ? -1 : 1) - (b.status === 'live' ? -1 : 1));

  const LiveBigCard = ({ lv }) => (
    <TouchableOpacity style={s.wnWrap} activeOpacity={0.9} onPress={() => navigate('LiveRoom', { session: lv })}>
      <View style={[s.wnHostRow, rtl && { flexDirection: 'row-reverse' }]}>
        <Avatar name={lv.shop_name || lv.host_name} size={20} />
        <Text style={[s.wnHostName, rtl && { textAlign: 'right' }]} numberOfLines={1}>{lv.shop_name || lv.host_name}</Text>
      </View>
      <View style={s.wnCard}>
        {lv.thumbnail_url || lv.current_item_image ? (
          <Image source={{ uri: lv.thumbnail_url || lv.current_item_image }} style={s.wnImg} />
        ) : (
          <View style={[s.wnImg, s.lotImgPlaceholder]}><Feather name="video" size={30} color={T.muted} /></View>
        )}
        {lv.status === 'live' ? (
          <View style={s.wnPill}>
            <Text style={s.wnPillTxt}>{t('live_badge')}</Text>
            <View style={s.wnPillCount}><Feather name="eye" size={9} color="#fff" /><Text style={s.wnPillCountTxt}>{lv.viewer_count || 0}</Text></View>
          </View>
        ) : (
          <View style={[s.wnPill, { backgroundColor: 'rgba(10,8,6,0.75)' }]}>
            <Feather name="calendar" size={10} color={T.gold} />
            <Text style={[s.wnPillTxt, { marginLeft: 4 }]}>{t('scheduled_badge')}</Text>
          </View>
        )}
        {lv.current_item_name ? (
          <View style={s.wnItemChip}><Text style={s.wnItemTxt} numberOfLines={1}>🔨 {lv.current_item_name}</Text></View>
        ) : null}
      </View>
      <Text style={[s.wnTitle, rtl && { textAlign: 'right' }]} numberOfLines={2}>{lv.title}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      {/* ------- barre haute compacte : avatar · recherche · bztam · cloche ------- */}
      <View style={[s.wnTop, rtl && { flexDirection: 'row-reverse' }]}>
        <TouchableOpacity onPress={() => navigate('Profile')}><Avatar uri={user?.avatar_url} name={user?.name} size={34} /></TouchableOpacity>
        <TouchableOpacity style={[s.wnSearch, rtl && { flexDirection: 'row-reverse' }]} onPress={() => navigate('Explore')} activeOpacity={0.9}>
          <Feather name="search" size={15} color={T.muted} />
          <Text style={[s.wnSearchTxt, rtl && { marginLeft: 0, marginRight: 8 }]} numberOfLines={1}>{t('search_ph')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.walletChip} onPress={() => navigate('Wallet')} activeOpacity={0.85}>
          <Feather name="credit-card" size={12} color={T.gold} />
          <Text style={s.walletChipTxt}>{fmt(wallet)}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.bellBtn} onPress={() => navigate('Notifications')}>
          <Feather name="bell" size={18} color={T.ivory} />
        </TouchableOpacity>
      </View>

      {/* ------- onglets catégories (Pour vous + collections) ------- */}
      <View style={{ height: 42 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, alignItems: 'center' }}>
          <View style={[s.wnTab, s.wnTabActive]}><Text style={[s.wnTabTxt, s.wnTabTxtActive]}>{t('for_you')}</Text></View>
          {cats.map((c) => (
            <TouchableOpacity key={c.id} style={s.wnTab} onPress={() => navigate('Explore', { category: c.name })}>
              <Text style={s.wnTabTxt}>{catLabel(c.name, lang)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? <Loading /> : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={T.gold} />}
          contentContainerStyle={{ paddingBottom: 110 }}
        >
          {/* ============ LES LIVES D'ABORD — grande grille 2 colonnes ============ */}
          {feed.length > 0 ? (
            <View style={s.wnGrid}>
              {feed.map((lv) => <LiveBigCard key={lv.id} lv={lv} />)}
            </View>
          ) : (
            <Empty icon="video-off" text={t('no_lives')} />
          )}

          {/* ------- ensuite les enchères classiques ------- */}
          {ending.length > 0 && (
            <Section title={t('last_minutes')} action={t('see_all')} onAction={() => navigate('Explore', { sort: 'ending_soon' })}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
                {ending.map((l) => <LotCard key={l.id} lot={l} wide onPress={() => navigate('LotDetail', { lotId: l.id })} />)}
              </ScrollView>
            </Section>
          )}

          <Section title={t('most_contested')}>
            <View style={s.grid}>
              {lots.map((l) => (
                <View key={l.id} style={s.gridItem}>
                  <LotCard lot={l} onPress={() => navigate('LotDetail', { lotId: l.id })} />
                </View>
              ))}
              {lots.length === 0 && <Empty icon="package" text={t('no_lots')} />}
            </View>
          </Section>
        </ScrollView>
      )}
    </View>
  );
};

// ============================================================================
// 10. EXPLORER (recherche + filtres)
// ============================================================================
const ExploreScreen = ({ navigate, params }) => {
  const { t, lang, rtl } = useApp();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState(params?.category || null);
  const [sort, setSort] = useState(params?.sort || 'ending_soon');
  const [cats, setCats] = useState([]);
  const [lots, setLots] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);

  useEffect(() => { api.get('/categories').then((d) => setCats(d.categories || [])).catch(() => {}); }, []);

  const load = useCallback(async (p = 1, append = false) => {
    if (p === 1) setLoading(true); else setMore(true);
    try {
      const q = new URLSearchParams({ sort, page: String(p) });
      if (cat) q.append('category', cat);
      if (search.trim()) q.append('search', search.trim());
      const d = await api.get(`/lots?include_ended=1&${q.toString()}`);
      setLots(append ? (prev) => [...prev, ...(d.lots || [])] : (d.lots || []));
      setTotal(d.total || 0);
      setPage(p);
    } catch (e) {}
    setLoading(false); setMore(false);
  }, [cat, sort, search]);

  useEffect(() => { load(1); }, [cat, sort]);

  const SORTS = [
    { k: 'ending_soon', l: t('sort_ending') },
    { k: 'most_bids', l: t('sort_popular') },
    { k: 'price_low', l: t('sort_price_low') },
    { k: 'price_high', l: t('sort_price_high') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <View style={s.screenHead}><Text style={[s.screenTitle, rtl && { textAlign: 'right' }]}>{t('explore')}</Text></View>
      <View style={[s.searchBar, { marginTop: 0 }, rtl && { flexDirection: 'row-reverse' }]}>
        <Feather name="search" size={16} color={T.muted} />
        <TextInput
          style={[s.searchInput, rtl && { textAlign: 'right', marginLeft: 0, marginRight: 10 }]}
          placeholder={t('search_treasure')}
          placeholderTextColor={T.muted}
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => load(1)}
          returnKeyType="search"
        />
        {search ? <TouchableOpacity onPress={() => { setSearch(''); setTimeout(() => load(1), 50); }}><Feather name="x" size={16} color={T.muted} /></TouchableOpacity> : null}
      </View>
      <View style={{ height: 44 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, alignItems: 'center' }}>
          <Chip label={t('all')} active={!cat} onPress={() => setCat(null)} />
          {cats.map((c) => <Chip key={c.id} label={catLabel(c.name, lang)} active={cat === c.name} onPress={() => setCat(c.name)} />)}
        </ScrollView>
      </View>
      <View style={{ height: 44 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, alignItems: 'center' }}>
          {SORTS.map((o) => <Chip key={o.k} label={o.l} active={sort === o.k} onPress={() => setSort(o.k)} />)}
        </ScrollView>
      </View>

      {loading ? <Loading /> : (
        <FlatList
          data={lots}
          keyExtractor={(i) => String(i.id)}
          numColumns={2}
          columnWrapperStyle={{ paddingHorizontal: 14 }}
          contentContainerStyle={{ paddingBottom: 120 }}
          renderItem={({ item }) => (
            <View style={{ flex: 1, paddingHorizontal: 6, marginBottom: 12 }}>
              <LotCard lot={item} onPress={() => navigate('LotDetail', { lotId: item.id })} />
            </View>
          )}
          ListEmptyComponent={<Empty icon="search" text={t('no_results')} />}
          ListFooterComponent={
            lots.length < total ? (
              <GoldBtn title={more ? '...' : t('see_more')} outline small onPress={() => load(page + 1, true)} style={{ marginHorizontal: 60, marginTop: 8 }} />
            ) : null
          }
        />
      )}
    </View>
  );
};

// ============================================================================
// 11. DÉTAIL D'UN LOT (enchère classique)
// ============================================================================
const LotDetailScreen = ({ navigate, goBack, params }) => {
  const { user, wallet, setWallet, toast, t, lang, rtl } = useApp();
  const insets = useSafeAreaInsets();
  const [lot, setLot] = useState(null);
  const [watching, setWatching] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);
  const [, forceTick] = useState(0);

  const load = useCallback(async () => {
    try {
      const d = await api.get(`/lots/${params.lotId}`);
      setLot(d.lot);
    } catch (e) { toast(e.message, 'error'); }
  }, [params.lotId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const tick = setInterval(() => forceTick((x) => x + 1), 30000);
    return () => clearInterval(tick);
  }, []);

  if (!lot) return <View style={{ flex: 1, backgroundColor: T.bg }}><Loading /></View>;

  const images = (lot.images || []).map((i) => i.image_url);
  const nextBid = Number(lot.current_bid) + nextBidInc(lot.current_bid);
  const isMine = user && String(lot.seller_id) === String(user.id);
  const ended = new Date(lot.auction_ends_at).getTime() < Date.now() || lot.status !== 'active';

  const placeBid = async (amount) => {
    if (Number(amount) > maxBiddable(wallet)) { toast(`${t('max_biddable')}: ${MAD(maxBiddable(wallet))} · ${t('delivery_fee_label')}`, 'error'); return; }
    try {
      const d = await api.post(`/lots/${lot.id}/bids`, { amount });
      setWallet(d.new_wallet_balance);
      track('bid_ok', { lot: lot.id, amount });
      toast(`${t('bid_placed')} ${MAD(amount)} !`);
      load();
    } catch (e) { toast(e.message, 'error'); }
  };

  const toggleWatch = async () => {
    try {
      const d = await api.post(`/lots/${lot.id}/watch`, {});
      setWatching(d.watching);
      toast(d.watching ? t('added_fav') : t('removed_fav'));
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 170 }}>
        <View>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setImgIndex(Math.round(e.nativeEvent.contentOffset.x / W))}>
            {(images.length ? images : [null]).map((uri, i) => (
              uri ? <Image key={i} source={{ uri }} style={s.detailImg} />
                  : <View key={i} style={[s.detailImg, s.lotImgPlaceholder]}><Feather name="image" size={40} color={T.muted} /></View>
            ))}
          </ScrollView>
          {images.length > 1 && (
            <View style={s.dots}>{images.map((_, i) => <View key={i} style={[s.dot, i === imgIndex && s.dotActive]} />)}</View>
          )}
          <TouchableOpacity style={s.backFloat} onPress={goBack}><Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={20} color="#F9F6F0" /></TouchableOpacity>
          <TouchableOpacity style={[s.backFloat, { left: undefined, right: 20 }]} onPress={toggleWatch}>
            <Ionicons name={watching ? 'heart' : 'heart-outline'} size={20} color={watching ? T.crimson : '#F9F6F0'} />
          </TouchableOpacity>
        </View>

        <View style={{ padding: 20 }}>
          <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }}>
            <Text style={s.lotCat}>{catLabel(lot.category, lang)}</Text>
            {lot.condition_label ? <Text style={s.condChip}>{lot.condition_label}</Text> : null}
          </View>
          <Text style={[s.detailTitle, rtl && { textAlign: 'right' }]}>{lot.title}</Text>

          <View style={[s.sellerRow, rtl && { flexDirection: 'row-reverse' }]}>
            <Avatar name={lot.shop_name || lot.seller_name} size={34} />
            <View style={{ marginHorizontal: 10, flex: 1 }}>
              <Text style={[s.sellerName, rtl && { textAlign: 'right' }]}>{lot.shop_name || lot.seller_name}</Text>
              <Text style={[s.sellerMeta, rtl && { textAlign: 'right' }]}>{lot.seller_rating ? `★ ${lot.seller_rating}` : t('seller')} · {lot.location || 'Maroc'}</Text>
            </View>
          </View>

          <View style={[s.bidPanel, rtl && { flexDirection: 'row-reverse' }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.lotBidLabel, rtl && { textAlign: 'right' }]}>{t('current_bid')}</Text>
              <Text style={[s.bidBig, rtl && { textAlign: 'right' }]}>{MAD(lot.current_bid)}</Text>
              <Text style={[s.lotBidCount, rtl && { textAlign: 'right' }]}>{lot.bid_count || 0} {t('bids_word')} · {t('starting')} {MAD(lot.starting_price)}</Text>
            </View>
            <View style={{ alignItems: rtl ? 'flex-start' : 'flex-end' }}>
              <Text style={s.lotBidLabel}>{t('ends_in')}</Text>
              <Text style={[s.bidBig, { fontSize: 20, color: ended ? T.crimson : T.ivory }]}>{ended ? t('ended') : timeLeft(lot.auction_ends_at, lang)}</Text>
            </View>
          </View>

          <Text style={[s.descTitle, rtl && { textAlign: 'right' }]}>{t('story_title')}</Text>
          <Text style={[s.desc, rtl && { textAlign: 'right' }]}>{lot.description}</Text>
          {lot.provenance ? <Text style={[s.provenance, rtl && { textAlign: 'right' }]}>{t('provenance_label')} : {lot.provenance}</Text> : null}

          <Text style={[s.descTitle, rtl && { textAlign: 'right' }]}>{t('bid_history')}</Text>
          {(lot.bid_history || []).length === 0 ? (
            <Text style={[s.desc, rtl && { textAlign: 'right' }]}>{t('be_first')}</Text>
          ) : (
            (lot.bid_history || []).map((b, i) => (
              <View key={i} style={[s.bidRow, rtl && { flexDirection: 'row-reverse' }]}>
                <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', flex: 1 }}>
                  <View style={[s.bidRank, i === 0 && { backgroundColor: T.gold }]}>
                    <Text style={[s.bidRankTxt, i === 0 && { color: '#0A0806' }]}>{i + 1}</Text>
                  </View>
                  <Text style={[s.bidName, { marginHorizontal: 10 }]}>{b.bidder_name}</Text>
                </View>
                <Text style={[s.bidAmount, i === 0 && { color: T.gold }]}>{MAD(b.amount)}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {!ended && !isMine && (
        <View style={[s.bidDock, { paddingBottom: Math.max(insets.bottom, 16) + 6 }]}>
          <View style={{ flexDirection: 'row', marginBottom: 10 }}>
            {[nextBid, nextBid + nextBidInc(nextBid), nextBid + nextBidInc(nextBid) * 3].map((a) => (
              <TouchableOpacity key={a} style={s.quickBid} onPress={() => placeBid(a)} activeOpacity={0.8}>
                <Text style={s.quickBidTxt}>{fmt(a)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <SwipeToBid amount={nextBid} onConfirm={() => placeBid(nextBid)} />
        </View>
      )}
      {isMine && <View style={[s.bidDock, { paddingBottom: Math.max(insets.bottom, 16) + 6 }]}><Text style={[s.desc, { textAlign: 'center' }]}>{t('your_lot')}</Text></View>}
    </View>
  );
};

// ============================================================================
// 12. LISTE DES LIVES
// ============================================================================
const LiveListScreen = ({ navigate }) => {
  const { user, t, rtl } = useApp();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { const d = await api.get('/live/'); setSessions(d.sessions || []); } catch (e) {}
    setLoading(false); setRefreshing(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const liveNow = sessions.filter((x) => x.status === 'live');
  const scheduled = sessions.filter((x) => x.status === 'scheduled');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: T.bg }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={T.gold} />}
    >
      <View style={s.screenHead}><Text style={[s.screenTitle, rtl && { textAlign: 'right' }]}>{t('live_halqa_title')}</Text></View>

      {/* 💎 Bannière souk : l'acheteur avec solde est « vu » par les vendeurs */}
      {hasMoney(user) && liveNow.length > 0 && (
        <View style={s.soukBanner}>
          <Feather name="check-circle" size={16} color="#fff" />
          <Text style={s.soukBannerTxt} numberOfLines={2}>{t('souk_banner')}</Text>
        </View>
      )}

      {/* Aperçu multi-lives : toutes les vignettes défilent (le buyer voit tout avant d'entrer) */}
      {hasMoney(user) && liveNow.length > 1 && (
        <View>
          <Text style={[s.soukHint, rtl && { textAlign: 'right' }]}>{t('souk_hint')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 6 }}>
            {liveNow.map((lv) => (
              <TouchableOpacity key={'prev'+lv.id} style={s.soukCard} activeOpacity={0.9} onPress={() => navigate('LiveRoom', { session: lv })}>
                {lv.thumbnail_url || lv.current_item_image
                  ? <Image source={{ uri: lv.thumbnail_url || lv.current_item_image }} style={s.soukImg} />
                  : <View style={[s.soukImg, s.lotImgPlaceholder]}><Feather name="video" size={22} color={T.muted} /></View>}
                <View style={s.soukLivePill}><LivePulse /><Text style={s.soukLivePillTxt}> {lv.viewer_count || 0}</Text></View>
                <View style={s.soukCardFoot}><Text style={s.soukCardName} numberOfLines={1}>{lv.shop_name || lv.host_name}</Text></View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {loading ? <Loading /> : (
        <View style={{ paddingHorizontal: 20, paddingBottom: 120 }}>
          {liveNow.length === 0 && scheduled.length === 0 && <Empty icon="video-off" text={t('no_lives')} />}
          {liveNow.map((lv) => (
            <TouchableOpacity key={lv.id} style={[s.liveRow, rtl && { flexDirection: 'row-reverse' }]} onPress={() => navigate('LiveRoom', { session: lv })} activeOpacity={0.9}>
              {lv.thumbnail_url || lv.current_item_image ? (
                <Image source={{ uri: lv.thumbnail_url || lv.current_item_image }} style={s.liveRowImg} />
              ) : <View style={[s.liveRowImg, s.lotImgPlaceholder]}><Feather name="video" size={22} color={T.muted} /></View>}
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }}>
                  <LivePulse /><Text style={s.liveRowStatus}> {t('live_badge')} · {lv.viewer_count || 0} 👁</Text>
                </View>
                <Text style={[s.liveRowTitle, rtl && { textAlign: 'right' }]} numberOfLines={2}>{lv.title}</Text>
                <Text style={[s.liveHost, rtl && { textAlign: 'right' }]}>{lv.shop_name || lv.host_name}</Text>
                {lv.current_item_name ? <Text style={[s.liveRowItem, rtl && { textAlign: 'right' }]} numberOfLines={1}>🔨 {lv.current_item_name} · {MAD(lv.current_item_bid)}</Text> : null}
              </View>
              <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={20} color={T.gold} />
            </TouchableOpacity>
          ))}
          {scheduled.length > 0 && <Text style={[s.descTitle, { marginTop: 20 }, rtl && { textAlign: 'right' }]}>{t('scheduled_title')}</Text>}
          {scheduled.map((lv) => (
            <View key={lv.id} style={[s.liveRow, { opacity: 0.75 }, rtl && { flexDirection: 'row-reverse' }]}>
              {lv.thumbnail_url ? <Image source={{ uri: lv.thumbnail_url }} style={s.liveRowImg} /> : <View style={[s.liveRowImg, s.lotImgPlaceholder]}><Feather name="calendar" size={20} color={T.muted} /></View>}
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={[s.liveRowTitle, rtl && { textAlign: 'right' }]} numberOfLines={2}>{lv.title}</Text>
                <Text style={[s.liveHost, rtl && { textAlign: 'right' }]}>{lv.shop_name || lv.host_name}{lv.scheduled_at ? ` · ${new Date(lv.scheduled_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
};

// ============================================================================
// 13. SALLE DE LIVE — plein écran style TikTok
//     · vidéo LiveKit plein écran (WebView) · chat superposé transparent
//     · enchère 30s superposée · cœurs · win.json / laugh.json
//     · compteur spectateurs (poll 10s + socket) · pastille reconnexion
//     · fiche produit · modération hôte · vente libre ⚡
// ============================================================================
const buildPlayerHtml = (url, token, TX) => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;background:#000;height:100%;overflow:hidden}
video{width:100%;height:100%;object-fit:cover;background:#000}
#unmute{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:#D4AF37;color:#0A0806;border:none;padding:10px 24px;border-radius:999px;font-weight:bold;font-size:14px;display:none;z-index:9}
#wait{position:fixed;top:50%;left:0;right:0;text-align:center;color:#C9B896;font-family:sans-serif;font-size:13px}
</style></head><body>
<div id="wait">${TX.connecting}</div>
<video id="v" autoplay playsinline muted></video>
<button id="unmute">${TX.unmute}</button>
<script src="https://cdn.jsdelivr.net/npm/livekit-client@2/dist/livekit-client.umd.min.js"><\/script>
<script>
const send=(m)=>{try{window.ReactNativeWebView.postMessage(JSON.stringify(m))}catch(e){}};
(async()=>{try{
const room=new LivekitClient.Room({adaptiveStream:true});
const el=document.getElementById('v');const btn=document.getElementById('unmute');const wait=document.getElementById('wait');
el.addEventListener('waiting',()=>send({type:'lag'}));
el.addEventListener('stalled',()=>send({type:'lag'}));
el.addEventListener('playing',()=>send({type:'ok'}));
el.addEventListener('canplay',()=>send({type:'ok'}));
room.on(LivekitClient.RoomEvent.Reconnecting,()=>send({type:'lag'}));
room.on(LivekitClient.RoomEvent.Reconnected,()=>send({type:'ok'}));
room.on(LivekitClient.RoomEvent.TrackSubscribed,(t)=>{t.attach(el);wait.style.display='none';send({type:'ready'});if(t.kind==='audio'){btn.style.display='block';}});
btn.onclick=async()=>{el.muted=false;try{await room.startAudio()}catch(e){};btn.style.display='none';};
await room.connect(${JSON.stringify(url)},${JSON.stringify(token)});
wait.textContent='${TX.waiting}';
}catch(e){document.getElementById('wait').textContent='Video: '+e.message}})();
<\/script></body></html>`;

// HTML de DIFFUSION pour l'hôte : caméra du TÉLÉPHONE -> LiveKit (publie audio+vidéo).
// Le token 'host' renvoyé par /live/{id}/video-token autorise déjà la publication.
const buildHostHtml = (url, token, TX) => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;background:#000;height:100%;overflow:hidden}
video{width:100%;height:100%;object-fit:cover;background:#000;transform:scaleX(-1)}
#wait{position:fixed;top:50%;left:0;right:0;text-align:center;color:#C9B896;font-family:sans-serif;font-size:13px;z-index:5}
</style></head><body>
<div id="wait">${TX.preparing}</div>
<video id="v" autoplay playsinline muted></video>
<script src="https://cdn.jsdelivr.net/npm/livekit-client@2/dist/livekit-client.umd.min.js"><\/script>
<script>
const send=(m)=>{try{window.ReactNativeWebView.postMessage(JSON.stringify(m))}catch(e){}};
let room=null,tracks=[],facing='user';
(async()=>{try{
room=new LivekitClient.Room({adaptiveStream:true});
room.on(LivekitClient.RoomEvent.Reconnecting,()=>send({type:'lag'}));
room.on(LivekitClient.RoomEvent.Reconnected,()=>send({type:'ok'}));
tracks=await LivekitClient.createLocalTracks({audio:true,video:{facingMode:'user'}});
const vt=tracks.find(t=>t.kind==='video');
if(vt)vt.attach(document.getElementById('v'));
document.getElementById('wait').style.display='none';
await room.connect(${JSON.stringify(url)},${JSON.stringify(token)});
send({type:'host_ready'});
}catch(e){send({type:'host_err',msg:e.message});document.getElementById('wait').textContent='Camera: '+e.message}})();
window.goLive=async()=>{try{for(const tr of tracks){await room.localParticipant.publishTrack(tr);}send({type:'publishing'});}catch(e){send({type:'host_err',msg:e.message});}};
window.stopLive=async()=>{try{for(const tr of tracks){await room.localParticipant.unpublishTrack(tr);}send({type:'stopped'});}catch(e){send({type:'host_err',msg:e.message});}};
window.flipCam=async()=>{try{facing=(facing==='user')?'environment':'user';const vt=tracks.find(t=>t.kind==='video');await vt.restartTrack({facingMode:facing});document.getElementById('v').style.transform=(facing==='user')?'scaleX(-1)':'none';}catch(e){send({type:'host_err',msg:e.message});}};
<\/script></body></html>`;

// Cœur flottant (TikTok)
const FloatingHeart = ({ onDone }) => {
  const y = useRef(new Animated.Value(0)).current;
  const x = useRef((Math.random() - 0.5) * 60).current;
  useEffect(() => {
    Animated.timing(y, { toValue: 1, duration: 1900, useNativeDriver: true }).start(onDone);
  }, []);
  return (
    <Animated.View style={{
      position: 'absolute', bottom: 0, right: 10 + Math.random() * 20,
      opacity: y.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
      transform: [
        { translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, -260] }) },
        { translateX: y.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
        { scale: y.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.6, 1.15, 1] }) },
      ],
    }}>
      <Ionicons name="heart" size={30} color={T.crimson} />
    </Animated.View>
  );
};

const LiveRoomScreen = ({ goBack, navigate, params }) => {
  const { user, wallet: walletForBid, setWallet, toast, t, lang, rtl } = useApp();
  const insets = useSafeAreaInsets();
  const session = params.session;
  const [video, setVideo] = useState(null);       // {role, livekit_url, token}
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [viewers, setViewers] = useState(session.viewer_count || 0);
  const [auction, setAuction] = useState(null);   // {item_id, lot_id, title, image, current_bid, winner_name, ...}
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState(null);     // {result, winner_name, final_price, title}
  const [busyBid, setBusyBid] = useState(false);
  const [hostModal, setHostModal] = useState(false);
  const [myLots, setMyLots] = useState([]);
  const [pickedLot, setPickedLot] = useState(null);
  const [startPrice, setStartPrice] = useState('');
  // Vente libre ⚡ (vendre n'importe quoi instantanément)
  const [hostTab, setHostTab] = useState('free');
  const [freeTitle, setFreeTitle] = useState('');
  const [freePrice, setFreePrice] = useState('');
  const [freeImg, setFreeImg] = useState(null);
  const [busyHost, setBusyHost] = useState(false);
  // Santé / présence / fun
  const [connected, setConnected] = useState(true);
  const everConnected = useRef(false);
  const [lagging, setLagging] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  // Diffusion depuis le téléphone (hôte)
  const [hostReady, setHostReady] = useState(false);       // caméra prête dans la WebView
  const [broadcasting, setBroadcasting] = useState(false); // en train de publier
  const [camPerm, setCamPerm] = useState(Platform.OS === 'ios'); // iOS: la WebView demande elle-même
  const hostWebRef = useRef(null);
  const [hearts, setHearts] = useState([]);
  const [showLaugh, setShowLaugh] = useState(false);
  const [productSheet, setProductSheet] = useState(null); // full lot object
  const [muted, setMuted] = useState([]);
  const mutedRef = useRef([]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  const myIdRef = useRef(user?.id);
  useEffect(() => { myIdRef.current = user?.id; }, [user]);
  const socketRef = useRef(null);
  const chatRef = useRef(null);
  const laughTimer = useRef(null);

  const isHost = video?.role === 'host';

  // --- vidéo (jeton LiveKit) ---
  useEffect(() => {
    api.get(`/live/${session.id}/video-token`).then(setVideo).catch((e) => toast(e.message, 'error'));
  }, [session.id]);

  // --- permissions caméra/micro (Android) pour diffuser depuis le téléphone ---
  useEffect(() => {
    if (!isHost) return;
    (async () => {
      if (Platform.OS === 'android') {
        try {
          const res = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.CAMERA,
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          ]);
          setCamPerm(
            res[PermissionsAndroid.PERMISSIONS.CAMERA] === PermissionsAndroid.RESULTS.GRANTED &&
            res[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED
          );
        } catch (e) { setCamPerm(false); }
      } else setCamPerm(true);
    })();
  }, [isHost]);

  // --- socket temps réel ---
  useEffect(() => {
    const socket = io(SOCKET_URL, {
      auth: { token: api.token },
      transports: ['polling', 'websocket'],
      reconnection: true,
    });
    socketRef.current = socket;
    track('live_join', { sid: session.id });
    socket.on('connect', () => { everConnected.current = true; setConnected(true); socket.emit('live:join', { session_id: session.id }); });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => { if (everConnected.current) setConnected(false); });
    socket.on('live:joined', (d) => { if (d?.viewer_count != null) setViewers(d.viewer_count); });
    socket.on('live:viewer_count', (d) => { const n = d?.viewer_count ?? d?.count; if (typeof n === 'number') setViewers(n); });
    socket.on('live:reaction', () => spawnHeart());
    socket.on('live:chat_deleted', (d) => {
      if (!d) return;
      setMessages((prev) => prev.filter((m) => !(m.user_name === d.user_name && m.message === d.message)));
    });
    socket.on('live:user_muted', (d) => {
      if (!d?.user_name) return;
      setMuted((prev) => prev.includes(d.user_name) ? prev : [...prev, d.user_name]);
      setMessages((prev) => prev.filter((m) => m.user_name !== d.user_name));
    });
    socket.on('live:chat_msg', (m) => {
      if (m.user_name && mutedRef.current.includes(m.user_name)) return;
      setMessages((prev) => [...prev.slice(-80), { ...m, _k: Math.random() }]);
    });
    socket.on('live:auction_started', (a) => { setResult(null); setAuction(a); setSeconds(a.seconds_remaining || 30); });
    socket.on('live:bid_placed', (b) => {
      setAuction((prev) => {
        // 😂 si J'ÉTAIS en tête et que quelqu'un me dépasse -> laugh.json
        if (prev && myIdRef.current &&
            String(prev.current_winner_id) === String(myIdRef.current) &&
            String(b.current_winner_id) !== String(myIdRef.current)) {
          triggerLaugh();
        }
        return prev ? { ...prev, current_bid: b.current_bid, winner_name: b.winner_name, current_winner_id: b.current_winner_id } : prev;
      });
      setSeconds(b.seconds_remaining || 30);
    });
    socket.on('live:auction_ended', (r) => {
      setAuction(null); setResult(r); setTimeout(() => setResult(null), 8000);
      // Le gagnant n'a que 60 s pour confirmer : on affiche tout de suite le bandeau de confirmation
      if (r?.result === 'sold') setTimeout(refreshClaims, 800);
    });
    return () => { track('live_leave', { sid: session.id }); socket.emit('live:leave', { session_id: session.id }); socket.disconnect(); };
  }, [session.id]);

  // --- compteur spectateurs : poll toutes les 10s (fonctionne même sans event socket) ---
  useEffect(() => {
    let stop = false;
    const poll = async () => {
      try {
        const d = await api.get('/live/');
        if (stop) return;
        const sfound = (d.sessions || []).find((x) => x.id === session.id);
        if (sfound && typeof sfound.viewer_count === 'number') setViewers(sfound.viewer_count);
      } catch (e) {}
    };
    const iv = setInterval(poll, 10000);
    return () => { stop = true; clearInterval(iv); };
  }, [session.id]);

  // --- compte à rebours local ---
  useEffect(() => {
    if (!auction) return;
    const tick = setInterval(() => setSeconds((x) => (x > 0 ? x - 1 : 0)), 1000);
    return () => clearInterval(tick);
  }, [auction]);

  useEffect(() => { chatRef.current?.scrollToEnd({ animated: true }); }, [messages]);

  const triggerLaugh = () => {
    setShowLaugh(true);
    if (laughTimer.current) clearTimeout(laughTimer.current);
    laughTimer.current = setTimeout(() => setShowLaugh(false), 3800);
  };

  const spawnHeart = () => {
    const id = Date.now() + Math.random();
    setHearts((prev) => [...prev.slice(-14), id]);
  };
  const removeHeart = (id) => setHearts((prev) => prev.filter((x) => x !== id));

  const sendHeart = () => {
    spawnHeart();
    socketRef.current?.emit('live:reaction', { session_id: session.id, type: 'heart' });
  };

  const sendChat = () => {
    const msg = chatInput.trim();
    if (!msg) return;
    socketRef.current?.emit('live:chat_send', { session_id: session.id, message: msg });
    setChatInput('');
  };

  // Modération hôte (appui long sur un message)
  const moderate = (m) => {
    if (!isHost) return;
    Alert.alert(t('moderation_q'), `${m.user_name}: ${m.message}`, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete_msg'), style: 'destructive', onPress: () => {
          setMessages((prev) => prev.filter((x) => x._k !== m._k));
          socketRef.current?.emit('live:mod_delete', { session_id: session.id, user_name: m.user_name, message: m.message });
          toast(t('msg_deleted'));
      } },
      { text: t('mute_user'), style: 'destructive', onPress: () => {
          setMuted((prev) => prev.includes(m.user_name) ? prev : [...prev, m.user_name]);
          setMessages((prev) => prev.filter((x) => x.user_name !== m.user_name));
          socketRef.current?.emit('live:mod_mute', { session_id: session.id, user_name: m.user_name });
          toast(t('user_muted'));
      } },
    ]);
  };

  const bidNow = async () => {
    if (!auction) return;
    { const nextAmt = auction.current_winner_id ? Number(auction.current_bid) + nextBidInc(auction.current_bid) : Number(auction.current_bid);
      if (nextAmt > maxBiddable(walletForBid)) { toast(`${t('max_biddable')}: ${MAD(maxBiddable(walletForBid))} · ${t('delivery_fee_label')}`, 'error'); return; } }
    const hasWinner = !!auction.current_winner_id;
    const amount = hasWinner ? Number(auction.current_bid) + nextBidInc(auction.current_bid) : Number(auction.current_bid);
    setBusyBid(true);
    try {
      const d = await api.post(`/live/${session.id}/auction/bid`, { amount });
      track('live_bid_ok', { sid: session.id, amount });
      if (d.new_wallet_balance != null) setWallet(d.new_wallet_balance);
    } catch (e) { toast(e.message, 'error'); }
    setBusyBid(false);
  };

  // Fiche produit (sans quitter le live)
  const openProduct = async () => {
    if (!auction?.lot_id) return;
    try {
      const d = await api.get(`/lots/${auction.lot_id}`);
      setProductSheet(d.lot);
    } catch (e) { setProductSheet({ title: auction.title, description: '', current_bid: auction.current_bid, images: auction.image ? [{ image_url: auction.image }] : [] }); }
  };

  // --- contrôles vendeur ---
  const openHostModal = async () => {
    try { const d = await api.get('/dashboard/inventory'); setMyLots((d.lots || []).filter((l) => l.status === 'active')); } catch (e) {}
    setHostModal(true);
  };
  const startAuction = async () => {
    if (!pickedLot || !startPrice) { toast(t('pick_lot_price'), 'error'); return; }
    setBusyHost(true);
    try {
      await api.post(`/live/${session.id}/auction/start`, { lot_id: pickedLot.id, starting_price: Number(startPrice) });
      setHostModal(false); setPickedLot(null); setStartPrice('');
    } catch (e) { toast(e.message, 'error'); }
    setBusyHost(false);
  };
  // ⚡ VENTE LIBRE : créer le lot à la volée via POST /lots/ existant, puis lancer l'enchère.
  const startFreeSale = async () => {
    if (!freeTitle.trim() || !freePrice) { toast(t('pick_lot_price'), 'error'); return; }
    setBusyHost(true);
    try {
      const fd = new FormData();
      fd.append('title', freeTitle.trim());
      fd.append('description', freeTitle.trim());
      fd.append('starting_price', String(Number(freePrice)));
      fd.append('location', 'Maroc');
      try {
        const cd = await api.get('/categories');
        if (cd.categories && cd.categories[0]) fd.append('category_id', String(cd.categories[0].id));
      } catch (e) {}
      if (freeImg) fd.append('image', { uri: freeImg.uri, name: 'flash.jpg', type: 'image/jpeg' });
      const created = await api.upload('/lots/', fd);
      if (!created.lot_id) throw new Error(created.error || 'Erreur');
      await api.post(`/live/${session.id}/auction/start`, { lot_id: Number(created.lot_id), starting_price: Number(freePrice) });
      setHostModal(false); setFreeTitle(''); setFreePrice(''); setFreeImg(null);
    } catch (e) { toast(e.message, 'error'); }
    setBusyHost(false);
  };
  const pickFreeImg = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { toast(t('allow_photos'), 'error'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    if (!res.canceled) setFreeImg(res.assets[0]);
  };
  const endNow = async () => {
    try { await api.post(`/live/${session.id}/auction/end-now`, {}); } catch (e) { toast(e.message, 'error'); }
  };
  const startSession = async () => {
    try { await api.put(`/live/${session.id}/start`, {}); toast(t('live_started')); } catch (e) { toast(e.message, 'error'); }
  };
  // 🔴 GO LIVE : démarre la session côté backend (PUT /live/{id}/start, inchangé)
  // puis publie la caméra du téléphone via la WebView LiveKit.
  const goLive = async () => {
    if (session.status !== 'live') {
      try { await api.put(`/live/${session.id}/start`, {}); } catch (e) { /* déjà démarré */ }
    }
    track('golive_press', { sid: session.id });
    hostWebRef.current?.injectJavaScript('window.goLive && window.goLive(); true;');
  };
  const stopLive = () => {
    hostWebRef.current?.injectJavaScript('window.stopLive && window.stopLive(); true;');
  };
  const flipCam = () => {
    hostWebRef.current?.injectJavaScript('window.flipCam && window.flipCam(); true;');
  };

  const iAmWinning = auction && user && String(auction.current_winner_id) === String(user.id);
  const bidLabel = auction
    ? (auction.current_winner_id ? MAD(Number(auction.current_bid) + nextBidInc(auction.current_bid)) : MAD(auction.current_bid))
    : '';
  const timerColor = seconds <= 10 ? T.crimson : T.gold;

  const onPlayerMsg = (e) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.type === 'lag') setLagging(true);
      if (m.type === 'ok') setLagging(false);
      if (m.type === 'ready') { setVideoReady(true); setLagging(false); }
      if (m.type === 'host_ready') setHostReady(true);
      if (m.type === 'publishing') { setBroadcasting(true); toast(t('you_are_live')); }
      if (m.type === 'stopped') setBroadcasting(false);
      if (m.type === 'host_err') toast(m.msg || 'Camera', 'error');
    } catch (err) {}
  };

  // ============================ RENDU PLEIN ÉCRAN (TikTok) ============================
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      {/* ---------- VIDÉO PLEIN ÉCRAN ---------- */}
      <View style={StyleSheet.absoluteFill}>
        {video && !isHost ? (
          <WebView
            source={{ html: buildPlayerHtml(video.livekit_url, video.token, { connecting: t('connecting'), waiting: t('waiting_seller'), unmute: t('unmute') }), baseUrl: 'https://tadlalte.com' }}
            style={{ flex: 1, backgroundColor: '#000' }}
            originWhitelist={["*"]}
            javaScriptEnabled
            domStorageEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            onMessage={onPlayerMsg}
          />
        ) : isHost ? (
          camPerm ? (
            <WebView
              ref={hostWebRef}
              source={{ html: buildHostHtml(video.livekit_url, video.token, { preparing: t('preparing_cam') }), baseUrl: 'https://tadlalte.com' }}
              style={{ flex: 1, backgroundColor: '#000' }}
              originWhitelist={["*"]}
              javaScriptEnabled
              domStorageEnabled
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              mediaCapturePermissionGrantType="grant"
              onMessage={onPlayerMsg}
            />
          ) : (
            <View style={[s.hostPanel, { flex: 1 }]}>
              <View style={s.logoRing}><Feather name="video-off" size={30} color={T.gold} /></View>
              <Text style={s.hostPanelTitle}>{t('regie_mode')}</Text>
              <Text style={s.hostPanelTxt}>{t('cam_perm_needed')}</Text>
            </View>
          )
        ) : <View style={{ flex: 1, justifyContent: 'center' }}><Loading /></View>}
      </View>

      {/* dégradés haut / bas (au-dessus de la vidéo) */}
      <View pointerEvents="none" style={s.gradTop} />
      <View pointerEvents="none" style={s.gradBottom} />

      {/* ---------- BARRE HAUTE ---------- */}
      <View style={[s.liveTop, { top: insets.top + 8 }]}>
        <View style={s.liveHostChip}>
          <Avatar name={session.shop_name || session.host_name} size={32} />
          <View style={{ marginHorizontal: 8, maxWidth: W * 0.34 }}>
            <Text style={{ color: '#F9F6F0', fontWeight: '800', fontSize: 12 }} numberOfLines={1}>{session.shop_name || session.host_name}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
              <LivePulse />
              <Text style={{ color: '#F9F6F0', fontSize: 9, fontWeight: '800', letterSpacing: 1, marginLeft: 4 }}>{t('live_badge')}</Text>
              <Feather name="eye" size={10} color={T.gold} style={{ marginLeft: 8 }} />
              <Text style={{ color: T.gold, fontSize: 10, fontWeight: '800', marginLeft: 3 }}>{viewers}</Text>
            </View>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {everConnected.current && !connected && (
            <View style={[s.pill, { backgroundColor: 'rgba(230,126,34,0.9)' }]}>
              <ActivityIndicator size={10} color="#fff" />
              <Text style={s.pillTxt}> {t('reconnecting')}</Text>
            </View>
          )}
          {lagging && videoReady && (
            <View style={[s.pill, { backgroundColor: T.glass, borderWidth: 1, borderColor: 'rgba(230,126,34,0.5)' }]}>
              <Text style={[s.pillTxt, { color: '#F0A868' }]}>{t('lagging')}</Text>
            </View>
          )}
          <TouchableOpacity style={s.liveClose} onPress={goBack}><Feather name="x" size={20} color="#F9F6F0" /></TouchableOpacity>
        </View>
      </View>

      {/* ---------- CONTRÔLES HÔTE (haut) ---------- */}
      {isHost && (
        <View style={[s.hostControls, { top: insets.top + 64 }]}>
          {!auction && (
            <TouchableOpacity style={[s.hostBtn, { backgroundColor: T.gold }]} onPress={openHostModal}>
              <Text style={s.hostBtnTxt}>{t('start_auction')}</Text>
            </TouchableOpacity>
          )}
          {auction && (
            <TouchableOpacity style={[s.hostBtn, { backgroundColor: T.crimson }]} onPress={endNow}>
              <Text style={[s.hostBtnTxt, { color: '#fff' }]}>{t('adjudicate')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* ---------- RAIL LATÉRAL (cœur + produit) ---------- */}
      <View style={s.sideRail}>
        <TouchableOpacity style={s.railBtn} onPress={sendHeart} activeOpacity={0.7}>
          <Ionicons name="heart" size={26} color="#FFFFFF" />
        </TouchableOpacity>
        {isHost && camPerm && (
          <TouchableOpacity style={s.railBtn} onPress={flipCam} activeOpacity={0.7} accessibilityLabel={t('flip_cam')}>
            <Feather name="refresh-cw" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        )}
        {auction && (
          <TouchableOpacity style={s.railBtn} onPress={openProduct} activeOpacity={0.7}>
            <Feather name="shopping-bag" size={23} color="#FFFFFF" />
          </TouchableOpacity>
        )}
        <View style={{ position: 'absolute', bottom: 60, right: 0, width: 70, height: 300 }} pointerEvents="none">
          {hearts.map((id) => <FloatingHeart key={id} onDone={() => removeHeart(id)} />)}
        </View>
      </View>

      {/* ---------- 😂 SURENCHÉRI (laugh.json) ---------- */}
      {showLaugh && (
        <View style={s.centerOverlay} pointerEvents="none">
          <LottieView source={ANIM.laugh} autoPlay loop style={{ width: 190, height: 190 }} />
          <View style={s.overlayLabel}><Text style={s.overlayLabelTxt}>{t('outbid_live')}</Text></View>
        </View>
      )}

      {/* ---------- 🏆 RÉSULTAT + GAGNANT (win.json, vu par TOUS) ---------- */}
      {result && (
        <View style={s.centerOverlay} pointerEvents="none">
          {result.result === 'sold' ? (
            <>
              <LottieView source={ANIM.win} autoPlay loop style={{ width: 230, height: 230, marginBottom: -20 }} />
              <View style={[s.winCard]}>
                <Text style={s.winSmall}>{t('sold_title')}</Text>
                <Text style={s.winLabel}>{t('winner_is')}</Text>
                <Text style={s.winName}>🎉 {result.winner_name} 🎉</Text>
                <Text style={s.winPrice}>{MAD(result.final_price)}</Text>
              </View>
            </>
          ) : (
            <View style={[s.winCard, { backgroundColor: 'rgba(120,60,20,0.92)', borderColor: 'rgba(240,168,104,0.6)' }]}>
              <Text style={s.winSmall}>🔨 {t('unsold_title')}</Text>
              <Text style={s.winLabel}>{t('no_bid_yet')}</Text>
            </View>
          )}
        </View>
      )}

      {/* ---------- PILE BAS : chat + enchère + saisie ---------- */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.bottomStack, { paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 28 : 14) + 6 }]} pointerEvents="box-none">
        {/* CHAT superposé transparent */}
        <View style={s.chatOverlay}>
          <ScrollView ref={chatRef} showsVerticalScrollIndicator={false}>
            {messages.length === 0 && <Text style={s.chatHint}>{t('say_salam')}</Text>}
            {messages.map((m) => (
              <TouchableOpacity key={m._k} onLongPress={() => moderate(m)} activeOpacity={isHost ? 0.6 : 1} delayLongPress={350}>
                <View style={s.chatBubble}>
                  <Text style={s.chatName}>{m.user_name}</Text>
                  <Text style={s.chatTxt}>{m.message}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* CARTE ENCHÈRE superposée */}
        {auction && (
          <TouchableOpacity style={[s.auctionCardTk, iAmWinning && { borderColor: 'rgba(46,158,107,0.7)' }]} onPress={openProduct} activeOpacity={0.9}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {auction.image ? <Image source={{ uri: auction.image }} style={s.auctionImg} /> : <View style={[s.auctionImg, s.lotImgPlaceholder]} />}
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={s.auctionTitle} numberOfLines={1}>{auction.title}</Text>
                <Text style={s.auctionBid}>{MAD(auction.current_bid)}</Text>
                <Text style={[s.auctionWinner, iAmWinning && { color: '#7ADFA9', fontWeight: '800' }]} numberOfLines={1}>
                  {iAmWinning ? t('you_winning') : auction.winner_name ? `${t('crown')} ${auction.winner_name}` : t('no_bid_yet')}
                </Text>
              </View>
              <View style={[s.timerRing, { borderColor: timerColor }]}>
                <Text style={[s.timerTxt, { color: timerColor }]}>{seconds}</Text>
              </View>
            </View>
            <View style={s.auctionBar}><View style={[s.auctionBarFill, { width: `${Math.min(100, (seconds / 30) * 100)}%`, backgroundColor: timerColor }]} /></View>
            {!isHost && (
              <GoldBtn title={busyBid ? '...' : `${t('bid_btn')} · ${bidLabel}`} onPress={bidNow} loading={busyBid} style={{ marginTop: 10 }} />
            )}
          </TouchableOpacity>
        )}

        {/* 🔴 BOUTON GO LIVE (hôte) — diffuse la caméra du téléphone */}
        {isHost && camPerm && (
          <TouchableOpacity
            style={[s.goLiveBtn, broadcasting && { backgroundColor: T.crimson }, !hostReady && { opacity: 0.55 }]}
            onPress={broadcasting ? stopLive : goLive}
            disabled={!hostReady}
            activeOpacity={0.85}
          >
            <View style={[s.goLiveDot, broadcasting && { backgroundColor: '#fff' }]} />
            <Text style={[s.goLiveTxt, broadcasting && { color: '#fff' }]}>
              {!hostReady ? t('preparing_cam') : broadcasting ? t('broadcast_stop') : t('broadcast_start')}
            </Text>
          </TouchableOpacity>
        )}

        {/* SAISIE CHAT */}
        <View style={s.chatDockTk}>
          <TextInput
            style={[s.chatInputTk, rtl && { textAlign: 'right' }]}
            placeholder={t('chat_ph')}
            placeholderTextColor="rgba(249,246,240,0.5)"
            value={chatInput}
            onChangeText={setChatInput}
            onSubmitEditing={sendChat}
            returnKeyType="send"
          />
          <TouchableOpacity style={s.chatSend} onPress={sendChat}><Feather name="send" size={17} color="#0A0806" /></TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* ---------- FICHE PRODUIT (sans quitter le live) ---------- */}
      <Modal visible={!!productSheet} transparent animationType="slide" onRequestClose={() => setProductSheet(null)}>
        <View style={s.modalBg}>
          <View style={[s.modalCard, { maxHeight: H * 0.78 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={[s.modalTitle, { marginBottom: 0 }]}>{t('product_details')}</Text>
              <TouchableOpacity onPress={() => setProductSheet(null)}><Feather name="x" size={22} color={T.muted} /></TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {productSheet?.images?.[0]?.image_url || productSheet?.primary_image ? (
                <Image source={{ uri: productSheet.images?.[0]?.image_url || productSheet.primary_image }} style={s.sheetImg} />
              ) : null}
              <Text style={[s.detailTitle, { fontSize: 19, marginTop: 12 }, rtl && { textAlign: 'right' }]}>{productSheet?.title}</Text>
              {productSheet?.description ? <Text style={[s.desc, { marginTop: 8 }, rtl && { textAlign: 'right' }]}>{productSheet.description}</Text> : null}
              <View style={[s.bidPanel, { marginTop: 14 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.lotBidLabel}>{t('current_bid')}</Text>
                  <Text style={s.bidBig}>{MAD(auction?.current_bid ?? productSheet?.current_bid)}</Text>
                </View>
                {auction && <View style={{ justifyContent: 'center' }}><Text style={[s.timerTxt, { color: timerColor, fontSize: 24 }]}>{seconds}s</Text></View>}
              </View>
              {auction && !isHost && (
                <GoldBtn title={`${t('bid_btn')} · ${bidLabel}`} onPress={() => { setProductSheet(null); bidNow(); }} style={{ marginTop: 14 }} />
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ---------- MODAL HÔTE : lancer une enchère (⚡ vente libre par défaut) ---------- */}
      <Modal visible={hostModal} transparent animationType="slide" onRequestClose={() => setHostModal(false)}>
        <View style={s.modalBg}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>{t('start_auction_30')}</Text>

            <View style={[s.segment, { marginBottom: 14 }]}>
              {[{ k: 'free', l: t('quick_sell') }, { k: 'inv', l: t('my_products') }].map((m) => (
                <TouchableOpacity key={m.k} style={[s.segmentBtn, hostTab === m.k && s.segmentBtnActive]} onPress={() => setHostTab(m.k)}>
                  <Text style={[s.segmentTxt, { fontSize: 13 }, hostTab === m.k && s.segmentTxtActive]}>{m.l}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {hostTab === 'free' ? (
              <>
                <Text style={[s.desc, { marginBottom: 12, fontSize: 12 }]}>{t('sell_anything')}</Text>
                <TextInput style={[s.input, rtl && { textAlign: 'right' }]} placeholder={t('product_name_ph')} placeholderTextColor={T.muted} value={freeTitle} onChangeText={setFreeTitle} />
                <TextInput style={s.input} placeholder={t('start_price_ph')} placeholderTextColor={T.muted} keyboardType="numeric" value={freePrice} onChangeText={setFreePrice} />
                <TouchableOpacity style={[s.pickRow, { justifyContent: 'center' }]} onPress={pickFreeImg} activeOpacity={0.85}>
                  {freeImg ? <Image source={{ uri: freeImg.uri }} style={s.pickImg} /> : <Feather name="camera" size={18} color={T.gold} />}
                  <Text style={[s.pickTitle, { flex: 0 }]}>{t('optional_photo')}</Text>
                </TouchableOpacity>
                <GoldBtn title={busyHost ? t('creating') : t('lets_go')} onPress={startFreeSale} loading={busyHost} style={{ marginTop: 6 }} />
              </>
            ) : (
              <>
                <ScrollView style={{ maxHeight: 220 }}>
                  {myLots.map((l) => (
                    <TouchableOpacity key={l.id} style={[s.pickRow, pickedLot?.id === l.id && s.pickRowActive]} onPress={() => { setPickedLot(l); if (!startPrice) setStartPrice(String(l.current_bid || 100)); }}>
                      {l.primary_image ? <Image source={{ uri: l.primary_image }} style={s.pickImg} /> : <View style={[s.pickImg, s.lotImgPlaceholder]} />}
                      <Text style={s.pickTitle} numberOfLines={1}>{l.title}</Text>
                      {pickedLot?.id === l.id && <Feather name="check-circle" size={18} color={T.gold} />}
                    </TouchableOpacity>
                  ))}
                  {myLots.length === 0 && <Text style={s.desc}>{t('no_active_lots')}</Text>}
                </ScrollView>
                <TextInput style={s.input} placeholder={t('start_price_ph')} placeholderTextColor={T.muted} keyboardType="numeric" value={startPrice} onChangeText={setStartPrice} />
                <GoldBtn title={busyHost ? '...' : t('lets_go')} onPress={startAuction} loading={busyHost} />
              </>
            )}
            <TouchableOpacity onPress={() => setHostModal(false)} style={{ marginTop: 12 }}><Text style={[s.sectionAction, { textAlign: 'center' }]}>{t('cancel')}</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

// ============================================================================
// 14. PORTEFEUILLE BZTAM
// ============================================================================
const WalletScreen = ({ navigate }) => {
  const { user, wallet, setWallet, toast, t, lang, rtl } = useApp();
  const [txns, setTxns] = useState([]);
  const [modal, setModal] = useState(null); // 'deposit' | 'withdraw'
  const [amount, setAmount] = useState('');
  const [rib, setRib] = useState('');        // retrait : RIB (24 chiffres)
  const [holder, setHolder] = useState('');  // retrait : titulaire du compte
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);   // reçu de virement (image)
  // Coordonnées bancaires RÉELLES, configurées sur le serveur (jamais de RIB fictif)
  const [depositInfo, setDepositInfo] = useState(null);
  useEffect(() => { api.get('/config').then((d) => setDepositInfo(d.deposit || { enabled: false })).catch(() => setDepositInfo({ enabled: false })); }, []);
  const held = Number(user?.held_balance) || 0;

  const load = useCallback(async () => {
    try {
      const [w, tx] = await Promise.all([api.get('/wallet'), api.get('/wallet/transactions')]);
      setWallet(w.balance);
      setTxns(tx.transactions || []);
    } catch (e) {}
  }, []);
  useEffect(() => { load(); }, [load]);

  const pickReceipt = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { toast(t('allow_photos'), 'error'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
    if (!res.canceled) setReceipt(res.assets[0]);
  };

  const submit = async () => {
    const a = Number(amount);
    if (!a) { toast(t('enter_amount'), 'error'); return; }
    if (modal === 'deposit' && !depositInfo?.enabled) { toast(t('deposit_unavailable'), 'error'); return; }
    if (modal === 'deposit' && !receipt) { toast(t('upload_receipt'), 'error'); return; }   // le reçu est obligatoire
    setBusy(true);
    try {
      if (modal === 'deposit') {
        // Dépôt par virement : la photo du reçu est envoyée au serveur, un admin la vérifie (<48h)
        const fd = new FormData();
        fd.append('amount', String(a));
        fd.append('receipt', { uri: receipt.uri, name: 'receipt.jpg', type: receipt.mimeType || 'image/jpeg' });
        await api.upload('/wallet/deposit-request', fd);
        track('deposit_request', { amount: a });
        toast(t('deposit_pending'));
      } else {
        const r = rib.replace(/\D/g, '');
        if (r.length !== 24) { toast(t('rib_invalid'), 'error'); setBusy(false); return; }
        if (holder.trim().length < 3) { toast(t('holder_label'), 'error'); setBusy(false); return; }
        // Le montant est mis de côté ; Tadlalte fait le virement sur ce RIB puis confirme
        const d = await api.post('/wallet/withdraw', { amount: a, rib: r, holder: holder.trim() });
        setWallet(d.new_balance);
        track('withdraw_ok', { amount: a });
        toast(d.message);
      }
      setModal(null); setAmount(''); setReceipt(null); setRib(''); setHolder('');
      load();
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  const TXICON = { deposit: 'arrow-down-circle', withdrawal: 'arrow-up-circle', bid_hold: 'lock', bid_refund: 'unlock', subscription: 'star' };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: T.bg }} contentContainerStyle={{ paddingBottom: 120 }}>
      <View style={s.screenHead}><Text style={[s.screenTitle, rtl && { textAlign: 'right' }]}>{t('wallet_title')}</Text></View>

      <View style={s.balanceCard}>
        <Text style={[s.balanceLabel, rtl && { textAlign: 'right' }]}>{t('balance')}</Text>
        <Text style={[s.balanceValue, rtl && { textAlign: 'right' }]}>{MAD(wallet)}</Text>
        <View style={{ flexDirection: 'row', marginTop: 16 }}>
          <GoldBtn small title={t('deposit')} onPress={() => setModal('deposit')} style={{ flex: 1, marginRight: 8 }} />
          <GoldBtn small outline title={t('withdraw')} onPress={() => setModal('withdraw')} style={{ flex: 1 }} />
        </View>
        <Text style={[s.balanceHint, rtl && { textAlign: 'right' }]}>{t('balance_hint')}</Text>
      </View>

      {held > 0 && (
        <View style={[s.balanceCard, { backgroundColor: 'rgba(46,158,107,0.10)', borderColor: 'rgba(46,158,107,0.4)', marginTop: 12 }]}>
          <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }}>
            <Feather name="lock" size={15} color={T.green} />
            <Text style={[s.balanceLabel, { color: T.green, marginHorizontal: 8 }]}>{t('held_balance')}</Text>
          </View>
          <Text style={[s.balanceValue, { color: T.green, fontSize: 26 }, rtl && { textAlign: 'right' }]}>{MAD(held)}</Text>
          <Text style={[s.balanceHint, rtl && { textAlign: 'right' }]}>{t('held_hint')}</Text>
        </View>
      )}

      <Section title={t('history')}>
        <View style={{ paddingHorizontal: 20 }}>
          {txns.length === 0 && <Empty icon="file-text" text={t('no_txns')} />}
          {txns.map((tx) => (
            <View key={tx.id} style={[s.txnRow, rtl && { flexDirection: 'row-reverse' }]}>
              <View style={[s.txnIcon, Number(tx.amount) >= 0 ? { backgroundColor: 'rgba(46,158,107,0.15)' } : { backgroundColor: 'rgba(192,57,43,0.12)' }]}>
                <Feather name={TXICON[tx.type] || 'activity'} size={16} color={Number(tx.amount) >= 0 ? T.green : T.crimson} />
              </View>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={[s.txnDesc, rtl && { textAlign: 'right' }]} numberOfLines={1}>{tx.description || tx.type}</Text>
                <Text style={[s.txnDate, rtl && { textAlign: 'right' }]}>{timeAgo(tx.created_at, lang)}</Text>
              </View>
              <Text style={[s.txnAmount, { color: Number(tx.amount) >= 0 ? T.green : T.ivory }]}>
                {Number(tx.amount) >= 0 ? '+' : ''}{fmt(tx.amount)}
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Modal visible={!!modal} transparent animationType="slide" onRequestClose={() => setModal(null)}>
        <View style={s.modalBg}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>{modal === 'deposit' ? t('deposit_title') : t('withdraw_title')}</Text>
            <TextInput style={s.input} placeholder={modal === 'deposit' ? t('amount_dep') : t('amount_wd')} placeholderTextColor={T.muted} keyboardType="numeric" value={amount} onChangeText={setAmount} />
            {modal === 'withdraw' && (
              <>
                <TextInput style={[s.input, { marginTop: 10 }]} placeholder={t('rib_label')} placeholderTextColor={T.muted} keyboardType="number-pad" maxLength={30} value={rib} onChangeText={setRib} />
                <TextInput style={[s.input, { marginTop: 10 }]} placeholder={t('holder_label')} placeholderTextColor={T.muted} maxLength={120} value={holder} onChangeText={setHolder} />
              </>
            )}
            {modal === 'deposit' && (
              <>
                <View style={s.ribCard}>
                  <Text style={[s.ribLabel, rtl && { textAlign: 'right' }]}>{t('bank_transfer')}</Text>
                  {depositInfo?.enabled ? (
                    <>
                      <Text style={[s.ribTitle, rtl && { textAlign: 'right' }]}>{depositInfo.account_holder} — {t('our_rib')}</Text>
                      <Text style={s.ribNumber} selectable dir="ltr">{depositInfo.rib_formatted}</Text>
                    </>
                  ) : (
                    <Text style={[s.ribTitle, { color: '#C0392B' }, rtl && { textAlign: 'right' }]}>{t('deposit_unavailable')}</Text>
                  )}
                </View>
                <TouchableOpacity style={[s.pickRow, { justifyContent: 'center' }]} onPress={pickReceipt} activeOpacity={0.85}>
                  {receipt ? <Image source={{ uri: receipt.uri }} style={s.pickImg} /> : <Feather name="upload" size={18} color={T.gold} />}
                  <Text style={[s.pickTitle, { flex: 0, marginHorizontal: 10 }]}>{receipt ? t('receipt_added') : t('upload_receipt')}</Text>
                </TouchableOpacity>
                <Text style={[s.balanceHint, { marginBottom: 8 }, rtl && { textAlign: 'right' }]}>{t('deposit_pending')}</Text>
              </>
            )}
            <GoldBtn title={modal === 'deposit' ? t('send_receipt') : t('confirm')} onPress={submit} loading={busy} />
            <TouchableOpacity onPress={() => setModal(null)} style={{ marginTop: 12 }}><Text style={[s.sectionAction, { textAlign: 'center' }]}>{t('cancel')}</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

// ============================================================================
// 15. NOTIFICATIONS
// ============================================================================
const NotificationsScreen = ({ goBack }) => {
  const { t, lang, rtl } = useApp();
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/notifications').then((d) => { setNotifs(d.notifications || []); setLoading(false); api.put('/notifications/read-all', {}).catch(() => {}); }).catch(() => setLoading(false));
  }, []);
  const ICON = { outbid: 'trending-up', won: 'award', order: 'package' };
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <View style={[s.screenHead, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }]}>
        <TouchableOpacity onPress={goBack} style={{ marginHorizontal: 14 }}><Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={22} color={T.ivory} /></TouchableOpacity>
        <Text style={s.screenTitle}>{t('notifications')}</Text>
      </View>
      {loading ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
          {notifs.length === 0 && <Empty icon="bell-off" text={t('nothing_new')} />}
          {notifs.map((n) => (
            <View key={n.id} style={[s.notifRow, !n.is_read && { borderColor: T.goldBorder }, rtl && { flexDirection: 'row-reverse' }]}>
              <View style={s.txnIcon}><Feather name={ICON[n.type] || 'bell'} size={16} color={T.gold} /></View>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={[s.txnDesc, rtl && { textAlign: 'right' }]}>{n.title}</Text>
                <Text style={[s.txnDate, { marginTop: 2 }, rtl && { textAlign: 'right' }]}>{n.body}</Text>
                <Text style={[s.txnDate, rtl && { textAlign: 'right' }]}>{timeAgo(n.created_at, lang)}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

// ============================================================================
// 16. PROFIL + ESPACE VENDEUR (+ sélecteur de langue)
// ============================================================================
const ProfileScreen = ({ navigate }) => {
  const { user, logout, toast, refreshMe, t, rtl } = useApp();
  const isVendor = user?.role === 'vendor';
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (isVendor) api.get('/dashboard/overview').then(setStats).catch(() => {});
  }, [isVendor]);

  const changeAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { toast(t('allow_photos'), 'error'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsEditing: true, aspect: [1, 1] });
    if (res.canceled) return;
    const a = res.assets[0];
    const fd = new FormData();
    fd.append('avatar', { uri: a.uri, name: 'avatar.jpg', type: 'image/jpeg' });
    try { await api.upload('/auth/avatar', fd); toast(t('avatar_updated')); refreshMe(); } catch (e) { toast(e.message, 'error'); }
  };


  const Row = ({ icon, label, onPress, danger }) => (
    <TouchableOpacity style={[s.menuRow, rtl && { flexDirection: 'row-reverse' }]} onPress={onPress} activeOpacity={0.8}>
      <Feather name={icon} size={18} color={danger ? T.crimson : T.gold} />
      <Text style={[s.menuLabel, danger && { color: T.crimson }, rtl && { textAlign: 'right', marginLeft: 0, marginRight: 14 }]}>{label}</Text>
      <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={18} color={T.muted} />
    </TouchableOpacity>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: T.bg }} contentContainerStyle={{ paddingBottom: 120 }}>
      <View style={s.screenHead}><Text style={[s.screenTitle, rtl && { textAlign: 'right' }]}>{t('my_space')}</Text></View>

      <View style={{ alignItems: 'center', marginTop: 4 }}>
        <TouchableOpacity onPress={changeAvatar}>
          <Avatar uri={user?.avatar_url} name={user?.name} size={84} />
          <View style={s.avatarEdit}><Feather name="camera" size={12} color="#0A0806" /></View>
        </TouchableOpacity>
        <Text style={s.profileName}>{user?.name}</Text>
        <Text style={s.profileRole}>{isVendor ? t('vendor_role') : t('buyer_role')}{user?.is_verified ? ` · ${t('verified')}` : ''}</Text>
        {hasMoney(user) && (
          <View style={s.blueBadge}><Feather name="check-circle" size={12} color="#fff" /><Text style={s.blueBadgeTxt}>{t('blue_verified')}</Text></View>
        )}
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: 16 }}>
        <Text style={[s.inputLabel, { textAlign: 'center' }]}>{t('language')}</Text>
        <LangSwitch compact />
      </View>

      {isVendor && (
        <>
          <View style={s.statsRow}>
            <View style={s.statCard}><Text style={s.statValue}>{stats?.stats?.active_lots ?? '—'}</Text><Text style={s.statLabel}>{t('active_lots')}</Text></View>
            <View style={s.statCard}><Text style={s.statValue}>{stats?.stats?.total_orders ?? '—'}</Text><Text style={s.statLabel}>{t('sales')}</Text></View>
            <View style={s.statCard}><Text style={s.statValue}>{stats?.stats?.total_revenue != null ? fmt(stats.stats.total_revenue) : '—'}</Text><Text style={s.statLabel}>{t('revenue')}</Text></View>
          </View>
        </>
      )}

      <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
        {isVendor && <Row icon="plus-square" label={t('sell_item')} onPress={() => navigate('AddLot')} />}
        {isVendor && <Row icon="video" label={t('create_live')} onPress={() => navigate('CreateLive')} />}
        {isVendor && <Row icon="archive" label={t('my_inventory')} onPress={() => navigate('Inventory')} />}
        <Row icon="smartphone" label={user?.phone_verified ? t('phone_verified_badge') : t('verify_phone_btn')} onPress={() => navigate('PhoneVerify')} />
        <Row icon="heart" label={t('my_favorites')} onPress={() => navigate('Watchlist')} />
        <Row icon="package" label={t('my_orders')} onPress={() => navigate('Orders')} />
        <Row icon="credit-card" label={t('wallet_menu')} onPress={() => navigate('Wallet')} />
        <Row icon="bell" label={t('notif_menu')} onPress={() => navigate('Notifications')} />
        <Row icon="log-out" label={t('logout')} onPress={logout} danger />
      </View>
    </ScrollView>
  );
};

// ============================================================================
// 16bis. VÉRIFICATION DU NUMÉRO DE TÉLÉPHONE (SMS OTP)
//        POST /auth/phone/send-otp {phone} puis /auth/phone/verify-otp {phone, code}
// ============================================================================
const PhoneVerifyScreen = ({ goBack }) => {
  const { toast, refreshMe, t, rtl } = useApp();
  const [step, setStep] = useState('input'); // 'input' | 'code'
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState('whatsapp'); // 'whatsapp' (moins cher) | 'sms'

  const sendOtp = async () => {
    if (!phone.trim()) return;
    setBusy(true);
    try {
      const d = await api.post('/auth/phone/send-otp', { phone: phone.trim(), channel });
      if (d.error) toast(d.error, 'error');
      else { setStep('code'); track('phone_otp_sent', { channel }); toast(`${t('code_sent_to')} ${d.phone || phone}`); }
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  const verifyOtp = async () => {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const d = await api.post('/auth/phone/verify-otp', { phone: phone.trim(), code: code.trim() });
      if (d.verified) {
        track('phone_verified', {});
        toast(t('phone_verified_ok'));
        refreshMe();
        goBack();
      } else toast(d.error || t('invalid_code'), 'error');
    } catch (e) { toast(e.message || t('invalid_code'), 'error'); }
    setBusy(false);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: T.bg }}>
      <View style={[s.screenHead, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }]}>
        <TouchableOpacity onPress={goBack} style={{ marginHorizontal: 14 }}><Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={22} color={T.ivory} /></TouchableOpacity>
        <Text style={s.screenTitle}>{t('phone_verify_title')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginBottom: 24 }}>
          <View style={s.logoRing}><Feather name="smartphone" size={30} color={T.gold} /></View>
        </View>

        {step === 'input' ? (
          <>
            <Text style={[s.desc, { textAlign: 'center', marginBottom: 20 }]}>{t('phone_hint')}</Text>

            <Text style={[s.inputLabel, rtl && { textAlign: 'right' }]}>{t('send_via')}</Text>
            <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 16 }}>
              <TouchableOpacity
                onPress={() => setChannel('whatsapp')}
                activeOpacity={0.85}
                style={[s.channelBtn, channel === 'whatsapp' && s.channelBtnWa]}
              >
                <Text style={{ fontSize: 20 }}>💬</Text>
                <Text style={[s.channelTxt, channel === 'whatsapp' && { color: '#7ADFA9' }]}>{t('whatsapp_opt')}</Text>
                <Text style={s.channelTag}>{t('recommended_tag')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setChannel('sms')}
                activeOpacity={0.85}
                style={[s.channelBtn, channel === 'sms' && s.channelBtnSms]}
              >
                <Text style={{ fontSize: 20 }}>✉️</Text>
                <Text style={[s.channelTxt, channel === 'sms' && { color: T.gold }]}>{t('sms_opt')}</Text>
              </TouchableOpacity>
            </View>

            <Text style={[s.inputLabel, rtl && { textAlign: 'right' }]}>{t('phone_label')}</Text>
            <TextInput
              style={[s.input, { textAlign: 'center', fontSize: 20, letterSpacing: 2 }]}
              placeholder={t('phone_ph')}
              placeholderTextColor={T.muted}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              autoFocus
            />
            <GoldBtn title={t('send_code')} onPress={sendOtp} loading={busy} disabled={!phone.trim()} style={{ marginTop: 8 }} />
          </>
        ) : (
          <>
            <Text style={[s.desc, { textAlign: 'center', marginBottom: 20 }]}>{t('code_sent_to')} {phone}</Text>
            <TextInput
              style={[s.input, { textAlign: 'center', fontSize: 28, letterSpacing: 12, fontWeight: '800' }]}
              placeholder="••••••"
              placeholderTextColor={T.muted}
              keyboardType="number-pad"
              maxLength={6}
              value={code}
              onChangeText={(v) => setCode(v.replace(/[^0-9]/g, ''))}
              autoFocus
            />
            <GoldBtn title={t('confirm_code')} onPress={verifyOtp} loading={busy} disabled={code.length < 4} style={{ marginTop: 8 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }}>
              <TouchableOpacity onPress={() => { setStep('input'); setCode(''); }}><Text style={s.sectionAction}>{t('change_number')}</Text></TouchableOpacity>
              <TouchableOpacity onPress={sendOtp} disabled={busy}><Text style={s.sectionAction}>{t('resend_code')}</Text></TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// ============================================================================
// 17. LISTES SECONDAIRES (favoris, commandes, inventaire)
// ============================================================================
const SimpleListScreen = ({ goBack, navigate, title, endpoint, kind }) => {
  const { t, lang, rtl } = useApp();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get(endpoint).then((d) => { setItems(d.lots || d.orders || []); setLoading(false); }).catch(() => setLoading(false));
  }, [endpoint]);
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <View style={[s.screenHead, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }]}>
        <TouchableOpacity onPress={goBack} style={{ marginHorizontal: 14 }}><Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={22} color={T.ivory} /></TouchableOpacity>
        <Text style={s.screenTitle}>{title}</Text>
      </View>
      {loading ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
          {items.length === 0 && <Empty icon="inbox" text={t('empty_here')} />}
          {kind === 'orders' ? items.map((o) => (
            <View key={o.id} style={[s.orderRow, rtl && { flexDirection: 'row-reverse' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[s.txnDesc, rtl && { textAlign: 'right' }]} numberOfLines={1}>{o.lot_title}</Text>
                <Text style={[s.txnDate, rtl && { textAlign: 'right' }]}>{o.buyer_name ? `${t('buyer_label')} : ${o.buyer_name}` : `${t('seller_label')} : ${o.seller_name}`} · {timeAgo(o.created_at, lang)}</Text>
                <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 6 }}>
                  <Text style={s.orderStatus}>📦 {o.shipping_status || 'pending'}</Text>
                  <Text style={[s.orderStatus, { marginHorizontal: 8 }]}>🔒 {o.escrow_status || 'held'}</Text>
                </View>
              </View>
              <Text style={s.bidAmount}>{MAD(o.hammer_price)}</Text>
            </View>
          )) : items.map((l) => (
            <TouchableOpacity key={l.id} style={[s.orderRow, rtl && { flexDirection: 'row-reverse' }]} onPress={() => navigate('LotDetail', { lotId: l.id })} activeOpacity={0.85}>
              {l.primary_image ? <Image source={{ uri: l.primary_image }} style={s.pickImg} /> : <View style={[s.pickImg, s.lotImgPlaceholder]} />}
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={[s.txnDesc, rtl && { textAlign: 'right' }]} numberOfLines={1}>{l.title}</Text>
                <Text style={[s.txnDate, rtl && { textAlign: 'right' }]}>{l.status === 'active' ? `⏳ ${timeLeft(l.auction_ends_at, lang)}` : l.status} · {l.bid_count || 0} {t('bids_word')}</Text>
              </View>
              <Text style={s.bidAmount}>{MAD(l.current_bid)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

// ============================================================================
// 18. VENDEUR — AJOUTER UN LOT (photo -> Cloudinary via backend)
// ============================================================================
const AddLotScreen = ({ goBack }) => {
  const { toast, t, lang, rtl } = useApp();
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState('');
  const [location, setLocation] = useState('');
  const [catId, setCatId] = useState(null);
  const [cats, setCats] = useState([]);
  const [img, setImg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/categories').then((d) => setCats(d.categories || [])).catch(() => {}); }, []);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { toast(t('allow_photos'), 'error'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85 });
    if (!res.canceled) setImg(res.assets[0]);
  };

  const submit = async () => {
    if (!title || !img || !catId || !price) { toast(t('required_fields'), 'error'); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('description', desc || 'Pièce authentique');
      fd.append('category_id', String(catId));
      fd.append('starting_price', String(price));
      fd.append('location', location || 'Maroc');
      fd.append('image', { uri: img.uri, name: 'lot.jpg', type: 'image/jpeg' });
      await api.upload('/lots/', fd);
      toast(t('on_sale'));
      goBack();
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: T.bg }}>
      <View style={[s.screenHead, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }]}>
        <TouchableOpacity onPress={goBack} style={{ marginHorizontal: 14 }}><Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={22} color={T.ivory} /></TouchableOpacity>
        <Text style={s.screenTitle}>{t('sell_title')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={s.imagePicker} onPress={pickImage} activeOpacity={0.85}>
          {img ? <Image source={{ uri: img.uri }} style={{ width: '100%', height: '100%', borderRadius: 14 }} />
               : <><Feather name="camera" size={26} color={T.gold} /><Text style={s.imagePickerTxt}>{t('add_photo_treasure')}</Text></>}
        </TouchableOpacity>
        <TextInput style={[s.input, rtl && { textAlign: 'right' }]} placeholder={t('title_ph')} placeholderTextColor={T.muted} value={title} onChangeText={setTitle} />
        <TextInput style={[s.input, { height: 90, textAlignVertical: 'top' }, rtl && { textAlign: 'right' }]} placeholder={t('story_ph')} placeholderTextColor={T.muted} value={desc} onChangeText={setDesc} multiline />
        <Text style={[s.inputLabel, rtl && { textAlign: 'right' }]}>{t('collection')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 }}>
          {cats.map((c) => <Chip key={c.id} label={catLabel(c.name, lang)} active={catId === c.id} onPress={() => setCatId(c.id)} />)}
        </View>
        <TextInput style={s.input} placeholder={t('price_ph')} placeholderTextColor={T.muted} keyboardType="numeric" value={price} onChangeText={setPrice} />
        <TextInput style={[s.input, rtl && { textAlign: 'right' }]} placeholder={t('city_ph')} placeholderTextColor={T.muted} value={location} onChangeText={setLocation} />
        <Text style={[s.desc, { marginBottom: 14 }, rtl && { textAlign: 'right' }]}>{t('seven_days')}</Text>
        <GoldBtn title={t('publish')} onPress={submit} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// ============================================================================
// 19. VENDEUR — CRÉER UN LIVE
// ============================================================================
const CreateLiveScreen = ({ goBack, navigate }) => {
  const { toast, t, rtl } = useApp();
  const [title, setTitle] = useState('');
  const [lots, setLots] = useState([]);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/dashboard/inventory').then((d) => setLots((d.lots || []).filter((l) => l.status === 'active'))).catch(() => {});
  }, []);

  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const submit = async () => {
    if (!title.trim()) { toast(t('give_title'), 'error'); return; }
    setBusy(true);
    try {
      const d = await api.post('/live/', { title: title.trim(), lot_ids: picked });
      toast(t('live_created'));
      const sessions = await api.get('/live/');
      const mine = (sessions.sessions || []).find((x) => x.id === d.session_id);
      goBack();
      if (mine) navigate('LiveRoom', { session: mine });
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <View style={[s.screenHead, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }]}>
        <TouchableOpacity onPress={goBack} style={{ marginHorizontal: 14 }}><Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={22} color={T.ivory} /></TouchableOpacity>
        <Text style={s.screenTitle}>{t('create_live_title')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <TextInput style={[s.input, rtl && { textAlign: 'right' }]} placeholder={t('live_title_ph')} placeholderTextColor={T.muted} value={title} onChangeText={setTitle} />
        <Text style={[s.inputLabel, rtl && { textAlign: 'right' }]}>{t('lots_present')}</Text>
        {lots.map((l) => (
          <TouchableOpacity key={l.id} style={[s.pickRow, picked.includes(l.id) && s.pickRowActive]} onPress={() => toggle(l.id)}>
            {l.primary_image ? <Image source={{ uri: l.primary_image }} style={s.pickImg} /> : <View style={[s.pickImg, s.lotImgPlaceholder]} />}
            <Text style={s.pickTitle} numberOfLines={1}>{l.title}</Text>
            <Feather name={picked.includes(l.id) ? 'check-circle' : 'circle'} size={18} color={picked.includes(l.id) ? T.gold : T.muted} />
          </TouchableOpacity>
        ))}
        {lots.length === 0 && <Text style={[s.desc, rtl && { textAlign: 'right' }]}>{t('add_first')}</Text>}
        <Text style={[s.desc, { marginVertical: 14 }, rtl && { textAlign: 'right' }]}>{t('camera_note')}</Text>
        <GoldBtn title={t('create_session')} onPress={submit} loading={busy} />
      </ScrollView>
    </View>
  );
};

// ============================================================================
// 20. NAVIGATION — barre d'onglets + pile d'écrans
// ============================================================================
const TABS = [
  { key: 'Home', icon: 'home', label: 'tab_home' },
  { key: 'Explore', icon: 'compass', label: 'tab_explore' },
  { key: 'LiveTab', icon: 'video', label: 'tab_live', center: true },
  { key: 'Wallet', icon: 'credit-card', label: 'tab_wallet' },
  { key: 'Profile', icon: 'user', label: 'tab_profile' },
];

const TabBar = ({ active, onTab }) => {
  const { t } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.tabBar, { paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 26 : 10) + 6 }]}>
      {TABS.map((tb) => (
        <TouchableOpacity key={tb.key} style={s.tabBtn} onPress={() => onTab(tb.key)} activeOpacity={0.8}>
          {tb.center ? (
            <View style={[s.tabCenter, active === tb.key && { transform: [{ scale: 1.06 }] }]}>
              <Feather name={tb.icon} size={22} color="#0A0806" />
            </View>
          ) : (
            <>
              <Feather name={tb.icon} size={21} color={active === tb.key ? T.gold : T.muted} />
              <Text style={[s.tabLabel, active === tb.key && { color: T.gold }]}>{t(tb.label)}</Text>
            </>
          )}
        </TouchableOpacity>
      ))}
    </View>
  );
};

// ============================================================================
// 21. RACINE DE L'APPLICATION — splash dlala.json + langue AR par défaut
// ============================================================================
function AppInner() {
  // 📱 Mode immersif Android : cache la barre de navigation système.
  // Un glissement depuis le bas la montre 2s, puis elle se recache (règle Android).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const hide = () => {
      NavigationBar.setVisibilityAsync('hidden').catch(() => {});
      NavigationBar.setBehaviorAsync('overlay-swipe').catch(() => {});
    };
    hide();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') hide(); });
    return () => sub.remove();
  }, []);

  const [booted, setBooted] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [user, setUser] = useState(null);
  const [wallet, setWallet] = useState(0);
  const [toastState, setToastState] = useState(null);
  const [tab, setTab] = useState('Home');
  const [stack, setStack] = useState([]); // écrans au-dessus des onglets
  const [lang, setLangState] = useState('ar');   // 🇲🇦 ARABE PAR DÉFAUT

  const setLang = useCallback((l) => { setLangState(l); AsyncStorage.setItem('lang', l).catch(() => {}); }, []);
  const t = useCallback((key) => (L[lang] && L[lang][key]) ?? L.ar[key] ?? L.fr[key] ?? key, [lang]);
  const rtl = lang === 'ar';

  const toast = useCallback((msg, type = 'ok') => {
    if (type === 'error') track('error', { msg: String(msg).slice(0, 140) });
    setToastState({ msg, type, id: Date.now() });
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const d = await api.get('/auth/me');
      setUser(d.user);
      if (d.user?.wallet_balance != null) setWallet(d.user.wallet_balance);
    } catch (e) { await api.setToken(null); setUser(null); }
  }, []);

  useEffect(() => {
    (async () => {
      const started = Date.now();
      const savedLang = await AsyncStorage.getItem('lang').catch(() => null);
      if (savedLang === 'ar' || savedLang === 'fr' || savedLang === 'en') setLangState(savedLang);
      await api.load();
      track('app_open', { lang: savedLang || 'ar' });
      if (api.token) await refreshMe();
      // Le splash dlala.json reste visible au moins 2,4 s pour être apprécié
      const remaining = Math.max(0, 2400 - (Date.now() - started));
      setTimeout(() => { setBooted(true); setSplashDone(true); }, remaining);
    })();
  }, [refreshMe]);

  const login = async (email, password) => {
    const d = await api.post('/auth/login', { email, password });
    await api.setToken(d.token);
    setUser(d.user);
    setWallet(d.user.wallet_balance || 0);
    track('login_ok', {});
    toast(`${t('marhba')}, ${d.user.name} !`);
  };

  const register = async (payload) => {
    const d = await api.post('/auth/register', payload);
    await api.setToken(d.token);
    setUser(d.user);
    setWallet(d.user.wallet_balance || 0);
    track('register_ok', {});
    toast(t('welcome_reg'));
  };

  // Connexion sociale : le backend vérifie le jeton Google/Apple puis renvoie
  // le MÊME format que /auth/login (token + user).
  const socialLogin = async (provider, idToken, name) => {
    const d = await api.post('/auth/social', { provider, id_token: idToken, name: name || undefined });
    await api.setToken(d.token);
    setUser(d.user);
    setWallet(d.user.wallet_balance || 0);
    track('login_social', { provider });
    toast(`${t('marhba')}, ${d.user.name} !`);
  };

  const logout = async () => { await api.setToken(null); setUser(null); setStack([]); setTab('Home'); };

  const navigate = useCallback((name, params = {}) => {
    TRACK.screen = name;
    track('screen', { name });
    if (TABS.some((tb) => tb.key === name)) { setStack([]); setTab(name); }
    else setStack((st) => [...st, { name, params, key: Date.now() }]);
  }, []);
  const goBack = useCallback(() => setStack((st) => st.slice(0, -1)), []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 0) { goBack(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, goBack]);

  // ---------- 🎬 SPLASH : animation dlala.json ----------
  if (!booted || !splashDone) {
    return (
      <View style={[s.fill, { justifyContent: 'center', alignItems: 'center' }]}>
        <StatusBar barStyle="dark-content" backgroundColor={T.bg} />
        <LottieView source={ANIM.dlala} autoPlay loop style={{ width: W * 0.72, height: W * 0.72 }} />
        <Text style={[s.logoName, { marginTop: 4 }]}>TADLALLTE</Text>
        <Text style={s.logoTag}>تدلالت · دار المزادات المغربية</Text>
      </View>
    );
  }

  // `navigate` est expose : le bandeau de confirmation d'achat doit pouvoir
  // ouvrir l'ecran d'adresse depuis n'importe quel ecran de l'application.
  const ctxValue = { user, wallet, setWallet, login, register, socialLogin, logout, refreshMe, toast, t, lang, setLang, rtl, navigate };

  if (!user) {
    return (
      <Ctx.Provider value={ctxValue}>
        <StatusBar barStyle="dark-content" backgroundColor={T.bg} />
        <AuthScreen />
        <Toast toast={toastState} />
      </Ctx.Provider>
    );
  }

  const top = stack[stack.length - 1];
  const renderStack = () => {
    if (!top) return null;
    const P = { navigate, goBack, params: top.params };
    switch (top.name) {
      case 'LotDetail': return <LotDetailScreen {...P} />;
      case 'LiveRoom': return <LiveRoomScreen {...P} />;
      case 'Notifications': return <NotificationsScreen {...P} />;
      case 'PhoneVerify': return <PhoneVerifyScreen {...P} />;
      case 'AddLot': return <AddLotScreen {...P} />;
      case 'CreateLive': return <CreateLiveScreen {...P} />;
      case 'Inventory': return <SimpleListScreen {...P} title={t('inventory_title')} endpoint="/dashboard/inventory" kind="lots" />;
      case 'Orders': return <SimpleListScreen {...P} title={t('orders_title')} endpoint="/dashboard/orders" kind="orders" />;
      case 'Watchlist': return <SimpleListScreen {...P} title={t('watchlist_title')} endpoint="/watchlist" kind="lots" />;
      case 'Explore': return <ExploreScreen {...P} />;
      case 'Wallet': return <WalletScreen {...P} />;
      case 'Address': return <AddressScreen {...P} />;
      default: return null;
    }
  };

  const renderTab = () => {
    const P = { navigate };
    switch (tab) {
      case 'Home': return <HomeScreen {...P} />;
      case 'Explore': return <ExploreScreen {...P} params={{}} />;
      case 'LiveTab': return <LiveListScreen {...P} />;
      case 'Wallet': return <WalletScreen {...P} />;
      case 'Profile': return <ProfileScreen {...P} />;
      default: return <HomeScreen {...P} />;
    }
  };

  return (
    <Ctx.Provider value={ctxValue}>
      <View style={s.fill}>
        <StatusBar barStyle="dark-content" backgroundColor={T.bg} />
        <View style={{ flex: 1 }}>{renderTab()}</View>
        {!top && <TabBar active={tab} onTab={(k) => { setTab(k); setStack([]); }} />}
        {top && <View style={StyleSheet.absoluteFill}>{renderStack()}</View>}
        {/* Monte au-dessus de tout : une enchere peut etre remportee alors
            que l'utilisateur consulte n'importe quel ecran. */}
        <ClaimBanner />
        <Toast toast={toastState} />
      </View>
    </Ctx.Provider>
  );
}

// ============================================================================
// 22. STYLES
// ============================================================================
// ============================================================================
// CONFIRMATION D'ACHAT
//
// Sans cet ecran, un acheteur mobile qui remporte une enchere n'a AUCUN moyen
// de confirmer : sa commande reste bloquee, puis la tache de fond l'annule et
// lui preleve les frais de livraison. L'argent etait immobilise sans recours.
//
// Deux gestes separes, comme cote serveur : la revendication se joue pendant
// que l'acheteur est encore devant son ecran, l'adresse demande de retrouver
// un code postal. Les exiger ensemble ferait echouer des ventes valides.
// ============================================================================
// Permet à un autre écran (ex : le live, à la fin d'une enchère) de relancer le bandeau tout de suite
const claimListeners = new Set();
const refreshClaims = () => claimListeners.forEach((fn) => fn());

const ClaimBanner = () => {
  const { t, user, toast, navigate } = useApp();
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(null);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    if (!user) { setOrders([]); return; }
    try {
      const d = await api.get('/orders/pending-decisions');
      setOrders(d.orders || []);
      setTick(0);   // seconds_left vient d'être recalculé par le serveur
    } catch (e) { /* silencieux : un bandeau ne doit jamais gener */ }
  }, [user]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { claimListeners.add(load); return () => { claimListeners.delete(load); }; }, [load]);

  // Relecture reguliere : l'utilisateur peut gagner une enchere alors qu'il
  // consulte une autre page de l'application.
  useEffect(() => {
    const i = setInterval(load, 15000);
    return () => clearInterval(i);
  }, [load]);

  // Compte a rebours local, purement visuel. L'autorite reste le serveur.
  useEffect(() => {
    if (!orders.length) return;
    const i = setInterval(() => setTick(x => x + 1), 1000);
    return () => clearInterval(i);
  }, [orders.length]);

  if (!orders.length) return null;
  const order = orders[0];
  const left = Math.max(0, (order.seconds_left || 0) - tick);

  // Format adapte a la duree : « 27s » en direct, « 23h 45min » au catalogue.
  const fmtLeft = (sec) => {
    if (sec >= 3600) return `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}min`;
    if (sec >= 60) return `${Math.floor(sec / 60)}min ${sec % 60}s`;
    return `${sec}s`;
  };

  const decide = async (accept) => {
    setBusy(order.order_id);
    try {
      if (accept) {
        const d = await api.post(`/orders/${order.order_id}/claim`, {});
        toast(t('claim_ok'));
        // Le serveur indique s'il attend encore une adresse.
        if (d.shipping_status === 'claimed' || d.address_required) navigate('Address');
      } else {
        await api.post(`/orders/${order.order_id}/decline`, {});
      }
      setOrders(o => o.filter(x => x.order_id !== order.order_id));
    } catch (err) {
      toast(err.message === 'expired' ? t('claim_expired') : err.message, 'error');
      setOrders(o => o.filter(x => x.order_id !== order.order_id));
    }
    setBusy(null);
  };

  return (
    <View style={s.claimWrap} pointerEvents="box-none">
      <View style={s.claimCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {order.image ? <Image source={{ uri: order.image }} style={s.claimImg} /> : null}
          <View style={{ flex: 1, marginHorizontal: 10 }}>
            <Text style={s.claimTitle}>{t('claim_title')}</Text>
            <Text style={s.claimLot} numberOfLines={1}>{order.lot_title}</Text>
            <Text style={s.claimPrice}>{MAD(order.hammer_price)}</Text>
          </View>
          <View style={s.claimTimer}>
            <Text style={s.claimTimerTxt}>{fmtLeft(left)}</Text>
            <Text style={s.claimTimerLbl}>{t('claim_left')}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          <TouchableOpacity onPress={() => decide(false)} disabled={busy != null}
            style={[s.claimBtn, s.claimBtnGhost]}>
            <Text style={s.claimBtnGhostTxt}>{t('claim_no')}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => decide(true)} disabled={busy != null}
            style={[s.claimBtn, s.claimBtnGold]}>
            <Text style={s.claimBtnGoldTxt}>{busy ? '…' : t('claim_yes')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const AddressScreen = ({ goBack }) => {
  const { t, toast } = useApp();
  const [f, setF] = useState({ full_name: '', phone: '', line1: '', line2: '', city: '', postal_code: '', country: 'MA' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/me/address')
      .then(d => { if (d && d.address) setF(v => ({ ...v, ...d.address })); })
      .catch(() => {});
  }, []);

  const save = async () => {
    if (!f.full_name.trim() || !f.phone.trim() || !f.line1.trim() || !f.city.trim()) {
      toast(t('addr_required'), 'error'); return;
    }
    setBusy(true);
    try {
      await api.put('/me/address', f);
      toast(t('addr_saved'));
      goBack();
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  const field = (key, label, extra = {}) => (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.addrLabel}>{label}</Text>
      <TextInput value={f[key]} onChangeText={v => setF(o => ({ ...o, [key]: v }))}
        style={s.addrInput} placeholderTextColor={T.muted} {...extra} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <View style={[s.screenHead, { flexDirection: 'row', alignItems: 'center' }]}>
        <TouchableOpacity onPress={goBack} style={{ marginRight: 14 }}>
          <Feather name="arrow-left" size={22} color={T.ink} />
        </TouchableOpacity>
        <Text style={s.screenTitle}>{t('addr_title')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: T.muted, fontSize: 13, marginBottom: 18 }}>{t('addr_sub')}</Text>
        {field('full_name', t('addr_name'))}
        {field('phone', t('addr_phone'), { keyboardType: 'phone-pad' })}
        {field('line1', t('addr_line1'))}
        {field('line2', t('addr_line2'))}
        {field('city', t('addr_city'))}
        {field('postal_code', t('addr_zip'), { keyboardType: 'number-pad' })}
        <TouchableOpacity onPress={save} disabled={busy} style={[s.btn, busy && { opacity: 0.5 }]}>
          <Text style={s.btnTxt}>{busy ? '…' : t('addr_save')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppInner />
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  // --- Confirmation d'achat ---
  claimWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, zIndex: 300 },
  claimCard: { backgroundColor: T.card, borderRadius: 20, padding: 14, borderWidth: 1.5, borderColor: T.gold, elevation: 12,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  claimImg: { width: 52, height: 52, borderRadius: 10 },
  claimTitle: { color: T.gold, fontWeight: '800', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.8 },
  claimLot: { color: T.ink, fontWeight: '700', fontSize: 14, marginTop: 2 },
  claimPrice: { color: T.gold, fontWeight: '800', fontSize: 16, marginTop: 2 },
  claimTimer: { alignItems: 'center', minWidth: 62 },
  claimTimerTxt: { color: T.ink, fontWeight: '800', fontSize: 16 },
  claimTimerLbl: { color: T.muted, fontSize: 9, textTransform: 'uppercase' },
  claimBtn: { flex: 1, paddingVertical: 13, borderRadius: 999, alignItems: 'center', marginHorizontal: 4 },
  claimBtnGhost: { borderWidth: 1.5, borderColor: T.line },
  claimBtnGhostTxt: { color: T.muted, fontWeight: '700', fontSize: 13 },
  claimBtnGold: { backgroundColor: T.gold },
  claimBtnGoldTxt: { color: '#fff', fontWeight: '800', fontSize: 13 },
  // --- Adresse ---
  addrLabel: { color: T.muted, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  addrInput: { backgroundColor: T.card, borderWidth: 1, borderColor: T.line, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 13, color: T.ink, fontSize: 15 },
  fill: { flex: 1, backgroundColor: T.bg },

  // Toast
  toast: { position: 'absolute', top: 54, left: 20, right: 20, zIndex: 999, flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14 },
  toastOk: { backgroundColor: T.gold },
  toastErr: { backgroundColor: '#FDECEA', borderWidth: 1, borderColor: T.crimson },
  toastTxt: { color: '#0A0806', fontWeight: '700', marginLeft: 10, flex: 1, fontSize: 13 },

  // Boutons
  btn: { backgroundColor: T.gold, paddingVertical: 16, paddingHorizontal: 20, borderRadius: 999, alignItems: 'center' },
  btnTxt: { color: '#0A0806', fontWeight: '800', fontSize: 15, letterSpacing: 0.4 },
  btnOutline: { borderWidth: 1.5, borderColor: T.goldBorder, paddingVertical: 15, paddingHorizontal: 20, borderRadius: 999, alignItems: 'center' },
  btnOutlineTxt: { color: T.gold, fontWeight: '700', fontSize: 14 },

  // Chips
  chip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, backgroundColor: T.card, borderWidth: 1, borderColor: T.line, marginRight: 8, marginBottom: 8 },
  chipActive: { backgroundColor: T.goldSoft, borderColor: T.goldBorder },
  chipTxt: { color: T.muted, fontSize: 13, fontWeight: '600' },
  chipTxtActive: { color: T.gold },

  // Sections
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 14 },
  sectionTitle: { color: T.ivory, fontSize: 19, fontFamily: T.serif, fontWeight: Platform.OS === 'ios' ? '600' : 'bold' },
  sectionAction: { color: T.gold, fontSize: 13, fontWeight: '600' },

  // États
  empty: { alignItems: 'center', paddingVertical: 40, width: '100%' },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: T.card, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  emptyTxt: { color: T.muted, fontSize: 14, textAlign: 'center', paddingHorizontal: 40 },

  avatarFallback: { backgroundColor: T.goldSoft, borderWidth: 1, borderColor: T.goldBorder, justifyContent: 'center', alignItems: 'center' },

  // Logo / Auth
  logoRing: { width: 84, height: 84, borderRadius: 42, borderWidth: 1.5, borderColor: T.gold, justifyContent: 'center', alignItems: 'center', backgroundColor: T.goldSoft },
  logoMark: { color: T.gold, fontSize: 40, fontFamily: T.serif },
  logoName: { color: T.ivory, fontSize: 26, letterSpacing: 8, marginTop: 16, fontFamily: T.serif },
  logoTag: { color: T.sand, fontSize: 12, marginTop: 6, letterSpacing: 1 },
  segment: { flexDirection: 'row', backgroundColor: T.card, borderRadius: 999, padding: 4, marginBottom: 18 },
  segmentBtn: { flex: 1, paddingVertical: 12, borderRadius: 999, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: T.gold },
  segmentTxt: { color: T.muted, fontWeight: '700', fontSize: 14 },
  segmentTxtActive: { color: '#0A0806' },
  roleCard: { flex: 1, backgroundColor: T.card, borderRadius: 16, padding: 14, marginHorizontal: 4, borderWidth: 1.5, borderColor: T.line, alignItems: 'center' },
  roleCardActive: { borderColor: T.gold, backgroundColor: T.goldSoft },
  roleLabel: { color: T.muted, fontWeight: '700', marginTop: 8, fontSize: 14 },
  roleSub: { color: T.muted, fontSize: 10, marginTop: 3 },
  input: { backgroundColor: T.card, borderWidth: 1, borderColor: T.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, color: T.ivory, fontSize: 15, marginBottom: 12 },
  inputLabel: { color: T.sand, fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  authFoot: { color: T.muted, fontSize: 11, textAlign: 'center', marginTop: 18, letterSpacing: 0.3 },

  // Sélecteur de langue
  langRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: 18, marginTop: 4 },
  langBtn: { paddingVertical: 8, paddingHorizontal: 18, borderRadius: 999, backgroundColor: T.card, borderWidth: 1, borderColor: T.line, marginHorizontal: 4 },
  langBtnActive: { backgroundColor: T.gold, borderColor: T.gold },
  langTxt: { color: T.sand, fontSize: 13, fontWeight: '700' },

  // Accueil
  homeHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 58 : 46, paddingBottom: 6 },
  greeting: { color: T.sand, fontSize: 12 },
  userName: { color: T.ivory, fontSize: 16, fontWeight: '700' },
  walletChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.goldSoft, borderWidth: 1, borderColor: T.goldBorder, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12, marginRight: 8 },
  walletChipTxt: { color: T.gold, fontWeight: '800', fontSize: 12, marginLeft: 6 },
  bellBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: T.card, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.line },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.card, borderRadius: 16, marginHorizontal: 20, marginTop: 14, marginBottom: 4, paddingHorizontal: 16, paddingVertical: 13, borderWidth: 1, borderColor: T.line },
  searchPlaceholder: { color: T.muted, marginLeft: 10, fontSize: 14 },
  searchInput: { flex: 1, color: T.ivory, marginLeft: 10, fontSize: 14, paddingVertical: 0 },

  // Cartes live
  liveCard: { width: W * 0.68, height: 200, borderRadius: 20, overflow: 'hidden', marginRight: 14, backgroundColor: T.card },
  liveImg: { position: 'absolute', width: '100%', height: '100%' },
  liveOverlay: { position: 'absolute', width: '100%', height: '100%', backgroundColor: 'rgba(5,5,5,0.42)' },
  liveBadge: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 },
  liveBadgeTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 1, marginLeft: 5 },
  pulseDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: T.crimson },
  liveInfo: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 14 },
  liveTitle: { color: '#F9F6F0', fontSize: 16, fontWeight: '700', fontFamily: T.serif },
  liveHost: { color: T.sand, fontSize: 12, flex: 1 },
  viewerChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8 },
  viewerTxt: { color: T.gold, fontSize: 10, fontWeight: '700', marginLeft: 4 },

  // Catégories
  catCard: { width: 110, height: 130, borderRadius: 16, overflow: 'hidden', marginRight: 12, backgroundColor: T.card, justifyContent: 'flex-end', padding: 10 },
  catImg: { position: 'absolute', width: '100%', height: '100%' },
  catOverlay: { position: 'absolute', width: '100%', height: '100%', backgroundColor: 'rgba(5,5,5,0.5)' },
  catName: { color: T.ivory, fontWeight: '700', fontSize: 13 },
  catCount: { color: T.sand, fontSize: 10, marginTop: 2 },

  // Cartes lot
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14 },
  gridItem: { width: '50%', paddingHorizontal: 6, marginBottom: 12 },
  lotCard: { backgroundColor: T.card, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: T.line },
  lotImgWrap: { height: 140 },
  lotImg: { width: '100%', height: '100%' },
  lotImgPlaceholder: { backgroundColor: T.cardSoft, justifyContent: 'center', alignItems: 'center' },
  lotTimeChip: { position: 'absolute', bottom: 8, left: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 8 },
  lotTimeTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', marginLeft: 4 },
  promoChip: { position: 'absolute', top: 8, right: 8, backgroundColor: T.gold, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8 },
  promoTxt: { color: '#0A0806', fontSize: 9, fontWeight: '800' },
  lotCat: { color: T.gold, fontSize: 10, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' },
  lotTitle: { color: T.ivory, fontSize: 14, fontWeight: '600', marginTop: 4, lineHeight: 19 },
  lotBidLabel: { color: T.muted, fontSize: 10 },
  lotBid: { color: T.gold, fontSize: 15, fontWeight: '800' },
  lotBidCount: { color: T.muted, fontSize: 11 },

  // Écrans
  screenHead: { paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 58 : 46, paddingBottom: 14 },
  screenTitle: { color: T.ivory, fontSize: 24, fontFamily: T.serif, fontWeight: Platform.OS === 'ios' ? '600' : 'bold' },

  // Détail lot
  detailImg: { width: W, height: 340 },
  dots: { position: 'absolute', bottom: 14, alignSelf: 'center', flexDirection: 'row' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)', marginHorizontal: 3 },
  dotActive: { backgroundColor: T.gold, width: 16 },
  backFloat: { position: 'absolute', top: Platform.OS === 'ios' ? 56 : 44, left: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(10,8,6,0.7)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.line },
  detailTitle: { color: T.ivory, fontSize: 23, fontFamily: T.serif, marginTop: 8, lineHeight: 30 },
  condChip: { color: T.sand, fontSize: 11, marginHorizontal: 10, backgroundColor: T.card, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, overflow: 'hidden' },
  sellerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16, backgroundColor: T.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: T.line },
  sellerName: { color: T.ivory, fontWeight: '700', fontSize: 14 },
  sellerMeta: { color: T.muted, fontSize: 11, marginTop: 1 },
  bidPanel: { flexDirection: 'row', marginTop: 16, backgroundColor: T.goldSoft, borderWidth: 1, borderColor: T.goldBorder, borderRadius: 18, padding: 16 },
  bidBig: { color: T.gold, fontSize: 26, fontWeight: '800', marginVertical: 2 },
  descTitle: { color: T.ivory, fontSize: 16, fontFamily: T.serif, marginTop: 24, marginBottom: 8 },
  desc: { color: T.sand, fontSize: 14, lineHeight: 22 },
  provenance: { color: T.muted, fontSize: 12, fontStyle: 'italic', marginTop: 8 },
  bidRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: T.line },
  bidRank: { width: 24, height: 24, borderRadius: 12, backgroundColor: T.card, justifyContent: 'center', alignItems: 'center' },
  bidRankTxt: { color: T.muted, fontSize: 11, fontWeight: '800' },
  bidName: { color: T.ivory, fontSize: 13 },
  bidAmount: { color: T.ivory, fontSize: 14, fontWeight: '700' },
  bidDock: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF', padding: 16, paddingBottom: Platform.OS === 'ios' ? 30 : 16, borderTopWidth: 1, borderTopColor: T.line },
  quickBid: { flex: 1, backgroundColor: T.card, borderWidth: 1, borderColor: T.goldBorder, borderRadius: 12, paddingVertical: 10, alignItems: 'center', marginHorizontal: 4 },
  quickBidTxt: { color: T.gold, fontWeight: '800', fontSize: 13 },

  // Swipe to bid
  swipeTrack: { height: 58, borderRadius: 999, backgroundColor: T.card, borderWidth: 1, borderColor: T.goldBorder, justifyContent: 'center', overflow: 'hidden' },
  swipeFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: T.goldSoft, borderRadius: 999 },
  swipeLabel: { color: T.gold, textAlign: 'center', fontWeight: '700', fontSize: 14 },
  swipeKnob: { position: 'absolute', left: 4, width: 62, height: 50, borderRadius: 999, backgroundColor: T.gold, justifyContent: 'center', alignItems: 'center' },

  // Liste des lives
  liveRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.card, borderRadius: 18, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: T.line },
  liveRowImg: { width: 84, height: 84, borderRadius: 14 },
  liveRowStatus: { color: T.crimson, fontSize: 10, fontWeight: '800', letterSpacing: 1, marginLeft: 6 },
  liveRowTitle: { color: T.ivory, fontSize: 15, fontWeight: '700', marginTop: 3 },
  liveRowItem: { color: T.gold, fontSize: 12, marginTop: 4 },

  // ===== SALLE DE LIVE plein écran (TikTok) =====
  gradTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 150, backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 2 },
  gradBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: H * 0.5, backgroundColor: 'transparent', zIndex: 2 },
  liveTop: { position: 'absolute', top: Platform.OS === 'ios' ? 52 : 40, left: 12, right: 12, zIndex: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveHostChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.glass, borderRadius: 999, padding: 5, paddingRight: 12, borderWidth: 1, borderColor: 'rgba(249,246,240,0.12)' },
  pill: { flexDirection: 'row', alignItems: 'center', borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10, marginRight: 8 },
  pillTxt: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  liveClose: { width: 40, height: 40, borderRadius: 20, backgroundColor: T.glass, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(249,246,240,0.12)' },
  hostPanel: { justifyContent: 'center', alignItems: 'center', backgroundColor: T.card, padding: 24 },
  hostPanelTitle: { color: T.ivory, fontSize: 18, fontFamily: T.serif, marginTop: 10 },
  hostPanelTxt: { color: T.sand, fontSize: 12, textAlign: 'center', marginTop: 6, lineHeight: 18 },
  hostControls: { position: 'absolute', top: Platform.OS === 'ios' ? 108 : 96, right: 12, zIndex: 20, alignItems: 'flex-end' },
  hostBtn: { borderRadius: 999, paddingVertical: 10, paddingHorizontal: 16, marginBottom: 8, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, elevation: 6 },
  hostBtnTxt: { color: '#0A0806', fontWeight: '800', fontSize: 12, letterSpacing: 0.4 },
  sideRail: { position: 'absolute', right: 10, bottom: 200, zIndex: 20, alignItems: 'center' },
  railBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: T.glass, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(249,246,240,0.15)', marginTop: 12 },
  centerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 120, zIndex: 30, justifyContent: 'center', alignItems: 'center' },
  overlayLabel: { backgroundColor: T.glass, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18, borderWidth: 1, borderColor: 'rgba(249,246,240,0.2)', marginTop: 4 },
  overlayLabelTxt: { color: '#F9F6F0', fontWeight: '800', fontSize: 14 },
  winCard: { backgroundColor: 'rgba(30,110,70,0.93)', borderWidth: 2, borderColor: 'rgba(122,223,169,0.8)', borderRadius: 24, paddingVertical: 18, paddingHorizontal: 30, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 16, elevation: 10 },
  winSmall: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase' },
  winLabel: { color: '#fff', fontSize: 15, fontFamily: T.serif, marginTop: 6 },
  winName: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 4, textAlign: 'center' },
  winPrice: { color: '#C8F5DC', fontSize: 20, fontWeight: '800', marginTop: 6 },
  bottomStack: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 25, padding: 12, paddingBottom: Platform.OS === 'ios' ? 28 : 14 },
  chatOverlay: { maxHeight: H * 0.26, marginBottom: 10, paddingRight: 64 },
  chatHint: { color: 'rgba(249,246,240,0.6)', fontSize: 13, marginBottom: 6 },
  chatBubble: { alignSelf: 'flex-start', backgroundColor: 'rgba(10,8,6,0.5)', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12, marginBottom: 6, flexDirection: 'row', flexWrap: 'wrap', maxWidth: W - 100 },
  chatName: { color: '#E7B94C', fontWeight: '800', fontSize: 12.5, marginRight: 6 },
  chatTxt: { color: '#F9F6F0', fontSize: 13, flexShrink: 1 },
  chatDockTk: { flexDirection: 'row', alignItems: 'center' },
  chatInputTk: { flex: 1, backgroundColor: 'rgba(10,8,6,0.55)', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 11, color: '#F9F6F0', fontSize: 14, borderWidth: 1, borderColor: 'rgba(249,246,240,0.25)' },
  chatSend: { width: 44, height: 44, borderRadius: 22, backgroundColor: T.gold, justifyContent: 'center', alignItems: 'center', marginLeft: 10 },
  auctionCardTk: { backgroundColor: 'rgba(10,8,6,0.72)', borderWidth: 1, borderColor: T.goldBorder, borderRadius: 20, padding: 12, marginBottom: 10 },
  auctionImg: { width: 54, height: 54, borderRadius: 10 },
  auctionTitle: { color: '#F9F6F0', fontWeight: '700', fontSize: 14 },
  auctionBid: { color: T.gold, fontWeight: '800', fontSize: 18, marginTop: 2 },
  auctionWinner: { color: '#C9B896', fontSize: 11, marginTop: 2 },
  timerRing: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: T.gold, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  timerTxt: { color: T.gold, fontWeight: '800', fontSize: 18 },
  auctionBar: { height: 4, backgroundColor: T.line, borderRadius: 2, marginTop: 10, overflow: 'hidden' },
  auctionBarFill: { height: '100%', borderRadius: 2 },
  sheetImg: { width: '100%', height: 220, borderRadius: 16, backgroundColor: T.cardSoft },
  goLiveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: T.gold, borderRadius: 999, paddingVertical: 14, marginBottom: 10, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, elevation: 6 },
  goLiveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: T.crimson, marginRight: 8 },
  goLiveTxt: { color: '#0A0806', fontWeight: '800', fontSize: 14, letterSpacing: 0.6 },
  ribCard: { backgroundColor: T.card, borderWidth: 1, borderColor: T.goldBorder, borderRadius: 14, padding: 14, marginBottom: 12 },
  ribLabel: { color: T.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  ribTitle: { color: T.ivory, fontSize: 13, fontWeight: '700', marginTop: 6 },
  ribNumber: { color: T.ivory, fontSize: 16, fontWeight: '800', letterSpacing: 1, marginTop: 6, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  blueBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2E7BE0', borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12, marginTop: 8 },
  blueBadgeTxt: { color: '#fff', fontSize: 11, fontWeight: '800', marginLeft: 5 },
  soukBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2E7BE0', marginHorizontal: 16, marginBottom: 12, borderRadius: 14, padding: 12 },
  soukBannerTxt: { color: '#fff', fontSize: 12.5, fontWeight: '700', marginLeft: 8, flex: 1, lineHeight: 17 },
  soukHint: { color: T.gold, fontSize: 12, fontWeight: '800', paddingHorizontal: 20, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  soukCard: { width: 120, height: 160, borderRadius: 14, overflow: 'hidden', marginRight: 10, backgroundColor: T.cardSoft },
  soukImg: { width: '100%', height: '100%' },
  soukLivePill: { position: 'absolute', top: 6, left: 6, flexDirection: 'row', alignItems: 'center', backgroundColor: T.crimson, borderRadius: 6, paddingVertical: 2, paddingHorizontal: 6 },
  soukLivePillTxt: { color: '#fff', fontSize: 9, fontWeight: '800' },
  soukCardFoot: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(10,8,6,0.72)', paddingVertical: 5, paddingHorizontal: 8 },
  soukCardName: { color: '#fff', fontSize: 10.5, fontWeight: '700' },
  channelBtn: { flex: 1, backgroundColor: T.card, borderWidth: 1.5, borderColor: T.line, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginHorizontal: 4 },
  channelBtnWa: { borderColor: '#2E9E6B', backgroundColor: 'rgba(46,158,107,0.12)' },
  channelBtnSms: { borderColor: T.gold, backgroundColor: T.goldSoft },
  channelTxt: { color: T.muted, fontWeight: '800', fontSize: 13, marginTop: 6 },
  channelTag: { color: '#7ADFA9', fontSize: 8.5, fontWeight: '800', marginTop: 3, letterSpacing: 0.5, textTransform: 'uppercase' },

  // ===== Accueil style Whatnot (clair, lives d'abord) =====
  wnTop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 56 : 44, paddingBottom: 10 },
  wnSearch: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: T.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: T.line, marginHorizontal: 8 },
  wnSearchTxt: { color: T.muted, fontSize: 13, marginLeft: 8, flex: 1 },
  wnTab: { paddingHorizontal: 14, paddingVertical: 8, marginRight: 2 },
  wnTabActive: { borderBottomWidth: 2.5, borderBottomColor: T.ivory },
  wnTabTxt: { color: T.muted, fontSize: 14, fontWeight: '700' },
  wnTabTxtActive: { color: T.ivory },
  wnGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, paddingTop: 12 },
  wnWrap: { width: '50%', paddingHorizontal: 6, marginBottom: 18 },
  wnHostRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  wnHostName: { color: T.ivory, fontSize: 12, fontWeight: '800', marginHorizontal: 6, flex: 1 },
  wnCard: { height: 215, borderRadius: 16, overflow: 'hidden', backgroundColor: T.cardSoft, shadowColor: '#000', shadowOpacity: 0.10, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  wnImg: { width: '100%', height: '100%' },
  wnPill: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: T.crimson, borderRadius: 8, paddingVertical: 4, paddingHorizontal: 8 },
  wnPillTxt: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  wnPillCount: { flexDirection: 'row', alignItems: 'center', marginLeft: 6, backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  wnPillCountTxt: { color: '#fff', fontSize: 9.5, fontWeight: '800', marginLeft: 3 },
  wnItemChip: { position: 'absolute', bottom: 8, left: 8, right: 8, backgroundColor: 'rgba(10,8,6,0.72)', borderRadius: 10, paddingVertical: 5, paddingHorizontal: 8 },
  wnItemTxt: { color: '#F9F6F0', fontSize: 10.5, fontWeight: '700' },
  wnTitle: { color: T.ivory, fontSize: 13.5, fontWeight: '700', marginTop: 7, lineHeight: 18 },

  // ===== Connexions sociales =====
  orRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 18 },
  orLine: { flex: 1, height: 1, backgroundColor: T.line },
  orTxt: { color: T.muted, fontSize: 12, fontWeight: '700', marginHorizontal: 12, textTransform: 'uppercase' },
  socialBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderWidth: 1.5, borderColor: T.line, borderRadius: 999, paddingVertical: 14, marginBottom: 10, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  socialTxt: { color: T.ivory, fontWeight: '800', fontSize: 14, marginLeft: 10 },

  // Modals
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: T.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: Platform.OS === 'ios' ? 40 : 24, borderWidth: 1, borderColor: T.goldBorder },
  modalTitle: { color: T.ivory, fontSize: 18, fontFamily: T.serif, marginBottom: 16, textAlign: 'center' },
  pickRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.card, borderRadius: 12, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: T.line },
  pickRowActive: { borderColor: T.gold, backgroundColor: T.goldSoft },
  pickImg: { width: 42, height: 42, borderRadius: 8 },
  pickTitle: { color: T.ivory, fontSize: 13, flex: 1, marginHorizontal: 10 },

  // Portefeuille
  balanceCard: { marginHorizontal: 20, backgroundColor: T.goldSoft, borderWidth: 1, borderColor: T.goldBorder, borderRadius: 22, padding: 22 },
  balanceLabel: { color: T.sand, fontSize: 12, letterSpacing: 1 },
  balanceValue: { color: T.gold, fontSize: 34, fontWeight: '800', marginTop: 6 },
  balanceHint: { color: T.muted, fontSize: 11, marginTop: 14, lineHeight: 16 },
  txnRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: T.line },
  txnIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: T.card, justifyContent: 'center', alignItems: 'center' },
  txnDesc: { color: T.ivory, fontSize: 13, fontWeight: '600' },
  txnDate: { color: T.muted, fontSize: 11, marginTop: 2 },
  txnAmount: { fontSize: 14, fontWeight: '800' },

  notifRow: { flexDirection: 'row', backgroundColor: T.card, borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: T.line },

  // Profil
  profileName: { color: T.ivory, fontSize: 20, fontFamily: T.serif, marginTop: 12 },
  profileRole: { color: T.sand, fontSize: 12, marginTop: 4 },
  avatarEdit: { position: 'absolute', bottom: 0, right: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: T.gold, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: T.bg },
  statsRow: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 20 },
  statCard: { flex: 1, backgroundColor: T.card, borderRadius: 16, padding: 14, marginHorizontal: 4, alignItems: 'center', borderWidth: 1, borderColor: T.line },
  statValue: { color: T.gold, fontSize: 18, fontWeight: '800' },
  statLabel: { color: T.muted, fontSize: 10, marginTop: 4, textAlign: 'center' },
  subBanner: { marginHorizontal: 20, marginTop: 16, backgroundColor: T.goldSoft, borderWidth: 1, borderColor: T.goldBorder, borderRadius: 16, padding: 16 },
  subTitle: { color: T.gold, fontWeight: '800', fontSize: 14 },
  subTxt: { color: T.sand, fontSize: 12, marginTop: 4 },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: T.line },
  menuLabel: { color: T.ivory, fontSize: 14, flex: 1, marginLeft: 14 },
  orderRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.card, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: T.line },
  orderStatus: { color: T.sand, fontSize: 10, backgroundColor: T.cardSoft, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, overflow: 'hidden' },
  imagePicker: { height: 190, borderRadius: 14, borderWidth: 1.5, borderColor: T.goldBorder, borderStyle: 'dashed', backgroundColor: T.card, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  imagePickerTxt: { color: T.sand, fontSize: 13, marginTop: 8 },

  // Barre d'onglets
  tabBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: T.line, paddingBottom: Platform.OS === 'ios' ? 26 : 10, paddingTop: 10 },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { color: T.muted, fontSize: 10, marginTop: 4, fontWeight: '600' },
  tabCenter: { width: 54, height: 54, borderRadius: 27, backgroundColor: T.gold, justifyContent: 'center', alignItems: 'center', marginTop: -26, borderWidth: 4, borderColor: T.bg },
});