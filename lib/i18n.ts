import "server-only";
import { cookies } from "next/headers";
import { shopEn, shopHi } from "./i18n-shop";

export type Lang = "en" | "hi";

const en = {
  s: shopEn,
  shop: "Shop", about: "About us", contact: "Contact", distributor: "Distributors", search: "Search products", searchBtn: "Search",
  heroTitle: "Everyday shopping, under one roof", heroText: "Fashion, groceries, electronics, gifts and more from Mangalmurti Network.", heroBtn: "See products",
  shelves: "Shop by category", fresh: "New in the shop", seeAll: "See all products",
  emptyTitle: "Products are on their way", emptyText: "We are adding the first products now. Tell us what you need and we will call you.", emptyBtn: "Tell us what you need",
  promises: "What you get from us", aboutTitle: "One shop for the whole house", readMore: "Read about us",
  joinTitle: "Want to sell our products?", joinText: "Send your name and number. Our team will call and explain the terms before you decide anything.", joinBtn: "Send an enquiry",
  allProducts: "All products", newest: "Newest first", low: "Price, low to high", high: "Price, high to low", sort: "Sort by", anySize: "Any size", size: "Size", apply: "Apply",
  noneTitle: "Nothing matches that", noneText: "Try another word or look at all products.", results: (n: number) => (n === 1 ? "1 product" : `${n} products`),
  mrp: "MRP", off: (n: number) => `${n}% off`, taxes: "Inclusive of all taxes", inStock: "In stock", lowStock: (n: number) => `Only ${n} left`, out: "Out of stock",
  lowLeft: "Only {n} left", sizes: "Size", details: "Details", madeBy: "Made or packed by", origin: "Country of origin", askTitle: "Interested in this product?", askText: "Leave your number and we will call you.", whatsapp: "Ask on WhatsApp",
  mission: "Our mission", vision: "Our vision", contactTitle: "Talk to us", contactText: "Call, write, or leave your number and we will call back.", contactSoon: "Our phone number and address will be listed here soon. Until then, use the form.",
  phone: "Phone", email: "Email", address: "Address", hours: "Hours", complaintTitle: "Complaints",
  name: "Your name", mobile: "Mobile number", city: "City or town", message: "Message", optional: "optional", send: "Send", sending: "Sending", sentTitle: "Sent. We will call you.", sentText: "Your message has reached our team.",
  errName: "Enter your name.", errPhone: "Enter a 10 digit mobile number.", errCity: "Enter your city or town.", errSave: "This could not be saved. Check your connection and send it again.",
  consent: "We use your number only to reply to this enquiry.", joinNote: "This enquiry is free. It does not register you and it does not commit you to buying anything.",
  policySoon: "This policy is being finalised and will be published here soon.", other: "हिंदी", policies: "Policies", company: "Company",
  drag: "Drag to turn", view3d: "3D view", photo: "Photo", menu: "Menu", prev: "Previous products", next: "Next products",
  seeCat: (c: string) => `See all ${c.toLowerCase()}`, similar: (c: string) => `More in ${c.toLowerCase()}`, shutter: "Your town next?", loading3d: "Loading 3D view",
  missing: "This page does not exist", missingText: "The link may be old, or the product may have been removed.", back: "Go to the shop",
};

const hi: typeof en = {
  s: shopHi,
  shop: "दुकान", about: "हमारे बारे में", contact: "संपर्क", distributor: "डिस्ट्रीब्यूटर", search: "प्रोडक्ट खोजें", searchBtn: "खोजें",
  heroTitle: "रोज़ की खरीदारी, एक ही जगह", heroText: "फ़ैशन, किराना, इलेक्ट्रॉनिक्स, उपहार और बहुत कुछ, मंगलमूर्ति नेटवर्क से।", heroBtn: "प्रोडक्ट देखें",
  shelves: "कैटेगरी चुनें", fresh: "दुकान में नया", seeAll: "सभी प्रोडक्ट देखें",
  emptyTitle: "प्रोडक्ट जल्द आ रहे हैं", emptyText: "हम पहले प्रोडक्ट जोड़ रहे हैं। आपको क्या चाहिए, बताइए। हम आपको कॉल करेंगे।", emptyBtn: "अपनी ज़रूरत बताएँ",
  promises: "हमसे आपको क्या मिलेगा", aboutTitle: "पूरे घर के लिए एक दुकान", readMore: "हमारे बारे में पढ़ें",
  joinTitle: "हमारे प्रोडक्ट बेचना चाहते हैं?", joinText: "अपना नाम और नंबर भेजें। आपके फ़ैसले से पहले हमारी टीम कॉल करके शर्तें समझाएगी।", joinBtn: "जानकारी माँगें",
  allProducts: "सभी प्रोडक्ट", newest: "नए पहले", low: "कीमत, कम से ज़्यादा", high: "कीमत, ज़्यादा से कम", sort: "क्रम", anySize: "कोई भी साइज़", size: "साइज़", apply: "लागू करें",
  noneTitle: "ऐसा कुछ नहीं मिला", noneText: "कोई दूसरा शब्द लिखें या सभी प्रोडक्ट देखें।", results: (n) => `${n} प्रोडक्ट`,
  mrp: "MRP", off: (n) => `${n}% छूट`, taxes: "सभी टैक्स शामिल", inStock: "स्टॉक में है", lowStock: (n) => `सिर्फ़ ${n} बचे हैं`, out: "स्टॉक में नहीं है",
  lowLeft: "सिर्फ़ {n} बचे हैं", sizes: "साइज़", details: "जानकारी", madeBy: "निर्माता या पैकर", origin: "मूल देश", askTitle: "यह प्रोडक्ट चाहिए?", askText: "अपना नंबर छोड़ें, हम आपको कॉल करेंगे।", whatsapp: "WhatsApp पर पूछें",
  mission: "हमारा मिशन", vision: "हमारा विज़न", contactTitle: "हमसे बात करें", contactText: "कॉल करें, लिखें या अपना नंबर छोड़ें। हम आपको कॉल करेंगे।", contactSoon: "हमारा फ़ोन नंबर और पता जल्द यहाँ आएगा। तब तक यह फ़ॉर्म भरें।",
  phone: "फ़ोन", email: "ईमेल", address: "पता", hours: "समय", complaintTitle: "शिकायत",
  name: "आपका नाम", mobile: "मोबाइल नंबर", city: "शहर या कस्बा", message: "संदेश", optional: "ज़रूरी नहीं", send: "भेजें", sending: "भेजा जा रहा है", sentTitle: "भेज दिया गया। हम आपको कॉल करेंगे।", sentText: "आपका संदेश हमारी टीम तक पहुँच गया है।",
  errName: "अपना नाम लिखें।", errPhone: "10 अंकों का मोबाइल नंबर लिखें।", errCity: "अपना शहर या कस्बा लिखें।", errSave: "यह सेव नहीं हो सका। इंटरनेट देखकर फिर से भेजें।",
  consent: "आपके नंबर का इस्तेमाल सिर्फ़ इस संदेश का जवाब देने के लिए होगा।", joinNote: "जानकारी माँगना मुफ़्त है। इससे न रजिस्ट्रेशन होता है, न कुछ खरीदना ज़रूरी है।",
  policySoon: "यह पॉलिसी तैयार हो रही है और जल्द यहाँ प्रकाशित होगी।", other: "English", policies: "पॉलिसी", company: "कंपनी",
  drag: "घुमाने के लिए खींचें", view3d: "3D में देखें", photo: "फ़ोटो", menu: "मेन्यू", prev: "पिछले प्रोडक्ट", next: "अगले प्रोडक्ट",
  seeCat: (c) => `सभी ${c} देखें`, similar: (c) => `${c} में और भी`, shutter: "अगला शहर आपका?", loading3d: "3D लोड हो रहा है",
  missing: "यह पेज मौजूद नहीं है", missingText: "लिंक पुराना हो सकता है या प्रोडक्ट हटा दिया गया है।", back: "दुकान पर जाएँ",
};

export type Text = typeof en;
export async function getLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "hi" ? "hi" : "en";
}
export async function getText() {
  const lang = await getLang();
  return { lang, t: lang === "hi" ? hi : en, pick: (e: string, h: string) => (lang === "hi" ? h || e : e || h) };
}
