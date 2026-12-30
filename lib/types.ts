/*
  The shop's categories, in the order Preksha gave them.
  Never change an id: products in the database point to it. Names and colours can change freely.
  `short` is for the very large type. A category with a `model` gets its own 3D scene on the homepage.
*/
const CATEGORY_IDS = ["fashion", "grocery", "electronics", "beauty", "kitchen", "gifts", "sports", "baby", "home-care"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];
export type Category = { id: CategoryId; en: string; hi: string; short: string; shortHi: string; color: string; lineEn: string; lineHi: string; model?: string; still?: string };

export const CATEGORIES: readonly Category[] = [
  { id: "fashion", en: "Fashion & Lifestyle", hi: "फ़ैशन और लाइफ़स्टाइल", short: "Fashion", shortHi: "फ़ैशन", color: "#cf2f62", model: "kurta", still: "/images/clothing.webp",
    lineEn: "Everyday wear, and a few pieces kept for occasions.", lineHi: "रोज़ पहनने के कपड़े, और कुछ ख़ास मौकों के लिए।" },
  { id: "grocery", en: "Grocery & Food Products", hi: "किराना और खाने का सामान", short: "Grocery", shortHi: "किराना", color: "#3f7a24",
    lineEn: "Staples for the daily kitchen.", lineHi: "रोज़ की रसोई का सामान।" },
  { id: "electronics", en: "Electronics & Home Appliances", hi: "इलेक्ट्रॉनिक्स और घरेलू उपकरण", short: "Electronics", shortHi: "इलेक्ट्रॉनिक्स", color: "#2a2a86", model: "headphones", still: "/images/electronics.webp",
    lineEn: "Sound, light and air for the house.", lineHi: "घर के लिए आवाज़, रोशनी और हवा।" },
  { id: "beauty", en: "Beauty, Cosmetics & Personal Care", hi: "ब्यूटी, कॉस्मेटिक्स और पर्सनल केयर", short: "Beauty", shortHi: "ब्यूटी", color: "#7d2a5c",
    lineEn: "For skin and hair, every day.", lineHi: "रोज़ की त्वचा और बालों की देखभाल।" },
  { id: "kitchen", en: "Home & Kitchen", hi: "घर और रसोई", short: "Kitchen", shortHi: "रसोई", color: "#a3560f",
    lineEn: "Iron, steel and copper that gets used.", lineHi: "लोहा, स्टील और ताँबा, जो रोज़ काम आए।" },
  { id: "gifts", en: "Gifts, Toys & Stationery", hi: "उपहार, खिलौने और स्टेशनरी", short: "Gifts", shortHi: "उपहार", color: "#c93a1b", model: "elephant", still: "/images/gifts.webp",
    lineEn: "Brass, clay and ribbon. Things people keep.", lineHi: "पीतल, मिट्टी और रिबन। जो लोग संभालकर रखते हैं।" },
  { id: "sports", en: "Sports, Fitness & Outdoor", hi: "खेल, फ़िटनेस और आउटडोर", short: "Sports", shortHi: "खेल", color: "#0e6a9e",
    lineEn: "For the ground, the park and the terrace.", lineHi: "मैदान, पार्क और छत के लिए।" },
  { id: "baby", en: "Baby & Kids Care", hi: "बच्चों की देखभाल", short: "Baby", shortHi: "बच्चे", color: "#6a4bb0",
    lineEn: "Soft cotton for small people.", lineHi: "छोटे बच्चों के लिए नरम सूती चीज़ें।" },
  { id: "home-care", en: "Home Care & Cleaning", hi: "होम केयर और सफ़ाई", short: "Home care", shortHi: "होम केयर", color: "#0b7a75", model: "bucket", still: "/images/home-care.webp",
    lineEn: "For the kitchen, the floor and everything between.", lineHi: "रसोई, फ़र्श और बाकी पूरे घर के लिए।" },
];

/** Files in public/models. */
export const MODELS = ["kurta", "bucket", "elephant", "headphones"];
export const isCategory = (v: unknown): v is CategoryId => CATEGORY_IDS.includes(v as CategoryId);
type FoodMark = "" | "veg" | "nonveg";

/** All money is in paise. */
export type Product = {
  id: string;
  slug: string;
  name: string;
  nameHi: string;
  category: CategoryId;
  description: string;
  mrp: number;
  price: number;
  /** One entry per size. A product without sizes has one entry with size "". */
  variants: { size: string; stock: number }[];
  /** All sizes added together. */
  stock: number;
  sizes: string[];
  photos: string[];
  madeBy: string;
  importer: string;
  origin: string;
  bestBefore: string;
  /** As printed on the pack, for example "500 g". */
  netQuantity: string;
  ingredients: string;
  food: FoodMark;
  hsn: string;
  gstRate: number | null;
  live: boolean;
  /** Name of a file in public/models. Shows a 3D view on the product page. */
  model?: string;
  /** True for the demo products that came with the site. Cleared on the first edit. */
  sample?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type EnquiryType = "distributor" | "contact" | "product" | "complaint";

export type Enquiry = {
  id: string;
  type: EnquiryType;
  /** Complaints get a number the customer can quote. */
  no: string;
  name: string;
  phone: string;
  city: string;
  message: string;
  product: string;
  orderNo: string;
  reply: string;
  acknowledgedAt: string | null;
  done: boolean;
  createdAt: string;
};

export type Address = { name: string; phone: string; line: string; area: string; city: string; state: string; pin: string };
export type PayMethod = "cod" | "online";
export type PayStatus = "pending" | "paid" | "refund_due" | "refunding" | "refunded" | "none";
export type OrderStatus = "pending_payment" | "placed" | "confirmed" | "packed" | "shipped" | "delivered" | "return_requested" | "returned" | "cancelled";
export type OrderItem = { productId: string | null; slug: string; name: string; nameHi: string; size: string; photo: string | null; hsn: string; gstRate: number | null; mrp: number; price: number; qty: number };
export type OrderEvent = { status: string; by: "shop" | "customer" | "system"; note: string; at: string };
export type Order = {
  id: number; no: string; token: string; customerId: string | null; status: OrderStatus; payMethod: PayMethod; payStatus: PayStatus;
  name: string; phone: string; email: string; address: Address; lang: string;
  subtotal: number; discount: number; coupon: string | null; delivery: number; codFee: number; total: number;
  memberOff: number; walletUsed: number; commissionBase: number;
  customerNote: string; shopNote: string; reason: string; courier: string; trackingNo: string; trackingUrl: string;
  invoiceNo: string | null; invoiceAt: string | null; rzOrder: string | null; rzPayment: string | null; refundRef: string;
  createdAt: string; deliveredAt: string | null; items: OrderItem[]; events: OrderEvent[];
};
export type Coupon = { code: string; kind: "percent" | "flat"; value: number; minTotal: number; maxOff: number | null; endsAt: string | null; maxUses: number | null; perPhone: number | null; live: boolean; used: number };

export const STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];
export const MAX_QTY = 10;

export const POLICIES = [
  { slug: "privacy", key: "policyPrivacy", en: "Privacy policy", hi: "प्राइवेसी पॉलिसी" },
  { slug: "terms", key: "policyTerms", en: "Terms and conditions", hi: "नियम और शर्तें" },
  { slug: "returns", key: "policyReturns", en: "Returns and refunds", hi: "रिटर्न और रिफंड" },
  { slug: "shipping", key: "policyShipping", en: "Shipping", hi: "डिलीवरी" },
  { slug: "complaints", key: "policyComplaints", en: "Complaints", hi: "शिकायत" },
] as const;

export const EMPTY_SETTINGS = {
  registeredName: "",
  phone: "",
  whatsapp: "",
  email: "",
  address: "",
  gst: "",
  hours: "",
  complaintName: "",
  complaintPhone: "",
  complaintEmail: "",
  offerEn: "",
  offerHi: "",
  promisesEn: "",
  promisesHi: "",
  aboutEn: "Mangalmurti Network brings fashion, groceries, electronics, beauty, kitchen, gifts, sports, baby care and cleaning together in one shop.",
  aboutHi: "मंगलमूर्ति नेटवर्क फ़ैशन, किराना, इलेक्ट्रॉनिक्स, ब्यूटी, रसोई, उपहार, खेल, बच्चों का सामान और सफ़ाई की चीज़ें एक ही दुकान में लाता है।",
  missionEn: "",
  missionHi: "",
  visionEn: "",
  visionHi: "",
  state: "",
  fssai: "",
  /* "composition": no GST is charged, a bill of supply is issued, and goods may not leave the shop's state */
  gstScheme: "regular",
  /* selling: rupee amounts are typed as text, for example "49" */
  ordersOpen: "yes",
  codOn: "yes",
  codFee: "",
  codLimit: "",
  deliveryCharge: "",
  freeAbove: "",
  deliveryDays: "",
  pins: "",
  returnDays: "",
  /* network: whole-number percentages and rupee amounts, typed as text */
  networkOn: "yes",
  sponsorPct: "30",
  passPct: "5",
  memberOff: "5",
  spendShare: "0",
  minWithdraw: "500",
  policyPrivacy: "",
  policyTerms: "",
  policyReturns: "",
  policyShipping: "",
  policyComplaints: "",
};

export type Settings = typeof EMPTY_SETTINGS;
