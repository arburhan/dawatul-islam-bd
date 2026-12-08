import { useLocale } from "next-intl";
import {
  PhoneIcon,
  EnvelopeIcon,
  MapPinIcon,
  ClockIcon,
  ArrowTopRightOnSquareIcon,
} from "@heroicons/react/24/outline";

const FacebookIcon = ({ className = "w-6 h-6" }: { className?: string }) => (
  <svg
    className={className}
    fill="currentColor"
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

const PHONE_TEL = "tel:+8801818642166";
const EMAIL = "dawatulislambdf@gmail.com";
const MAP_LINK = "https://tiny.cc/dawah";
const FACEBOOK_LINK = "https://fb.com/newmuslimaid";

export default function ContactPage() {
  const locale = useLocale();
  const t = (en: string, bn: string) => (locale === "bn" ? bn : en);
  const phoneDisplay = t("01818-642166", "০১৮১৮-৬৪২১৬৬");

  const channels = [
    {
      icon: PhoneIcon,
      title: t("Phone", "ফোন"),
      value: phoneDisplay,
      description: t("24/7 Emergency Support", "২৪/৭ জরুরি সহায়তা"),
      href: PHONE_TEL,
      external: false,
    },
    {
      icon: EnvelopeIcon,
      title: t("Email", "ইমেইল"),
      value: EMAIL,
      description: t("For General Inquiries", "সাধারণ প্রশ্নের জন্য"),
      href: `mailto:${EMAIL}`,
      external: false,
    },
    {
      icon: FacebookIcon,
      title: t("Facebook", "ফেসবুক"),
      value: "fb.com/newmuslimaid",
      description: t("Stay Connected With Us", "আমাদের সাথে যুক্ত থাকুন"),
      href: FACEBOOK_LINK,
      external: true,
    },
    {
      icon: ClockIcon,
      title: t("Hours", "সময়সূচি"),
      value: t("24/7 Service", "২৪/৭ সেবা"),
      description: t("All Days of the Week", "সপ্তাহের সব দিন"),
      href: undefined,
      external: false,
    },
  ];

  return (
    <div className="bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-green-800 via-green-700 to-emerald-600 text-white">
        <div className="container-custom py-6 lg:py-8">
          <div className="max-w-3xl">
            <p className="text-green-100 text-sm font-medium mb-1">
              {t("We are here for you", "আমরা আপনার পাশে আছি")}
            </p>
            <h1 className="text-3xl lg:text-4xl font-bold leading-tight mb-2">
              {t("Contact Us", "যোগাযোগ করুন")}
            </h1>
            <p className="text-base lg:text-lg text-green-50 leading-relaxed mb-4">
              {t(
                "Get in touch with us for any questions or support. We are here for you.",
                "আপনার প্রশ্ন বা সহায়তার জন্য আমাদের সাথে যোগাযোগ করুন। আমরা আপনার পাশে আছি।"
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={PHONE_TEL}
                className="inline-flex items-center gap-2 bg-white text-green-800 px-5 py-2.5 rounded-xl font-semibold hover:bg-green-50 transition"
              >
                <PhoneIcon className="w-5 h-5" />
                {t("Call Now", "এখনই কল করুন")}
              </a>
              <a
                href={`mailto:${EMAIL}`}
                className="inline-flex items-center gap-2 bg-white/10 border border-white/30 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-white/20 transition"
              >
                <EnvelopeIcon className="w-5 h-5" />
                {t("Send Email", "ইমেইল করুন")}
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="container-custom py-8 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Channels: 4 cards, 2×2 */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-6">
            {channels.map((item) => {
              const Icon = item.icon;
              const body = (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-xl bg-green-100 text-green-700 flex items-center justify-center shrink-0">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h2 className="text-lg font-semibold text-gray-900 leading-snug">
                      {item.title}
                    </h2>
                  </div>
                  <p className="text-xl font-bold text-green-700 break-all leading-snug mb-1">
                    {item.value}
                  </p>
                  <p className="text-gray-600">{item.description}</p>
                </>
              );
              const cardClass =
                "block bg-white rounded-2xl p-6 lg:p-8 border border-gray-200 shadow-sm";
              return item.href ? (
                <a
                  key={item.title}
                  href={item.href}
                  {...(item.external
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  className={`${cardClass} hover:border-green-300 hover:shadow-md transition`}
                >
                  {body}
                </a>
              ) : (
                <div key={item.title} className={cardClass}>
                  {body}
                </div>
              );
            })}
          </div>

          {/* Office */}
          <div className="bg-white rounded-2xl p-6 lg:p-8 border border-gray-200 shadow-sm flex flex-col">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-green-100 text-green-700 flex items-center justify-center shrink-0">
                <MapPinIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900 leading-snug">
                  {t("Office", "অফিস")}
                </h2>
                <p className="text-sm text-gray-500">
                  {t("Main Office", "মূল কার্যালয়")}
                </p>
              </div>
            </div>
            <address className="not-italic text-gray-800 text-lg leading-relaxed mb-6">
              {t(
                "Holding No-03, Fakir Bari Market, Block-B, Mirpur-10, Dhaka-1216",
                "হোল্ডিং নং-০৩, ফকিরবাড়ি মার্কেট, ব্লক-বি, মিরপুর-১০, ঢাকা-১২১৬"
              )}
            </address>
            <a
              href={MAP_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-auto inline-flex items-center justify-center gap-2 bg-green-700 text-white px-5 py-3 rounded-xl font-semibold hover:bg-green-800 transition"
            >
              {t("See Office Location in Google Maps", "অফিসের অবস্থান দেখুন")}
              <ArrowTopRightOnSquareIcon className="w-5 h-5" />
            </a>
          </div>
        </div>

        {/* Emergency */}
        <div className="mt-8 lg:mt-12 bg-gradient-to-r from-red-600 to-red-500 text-white rounded-2xl p-6 lg:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <h2 className="text-2xl lg:text-3xl font-bold leading-snug mb-2">
              {t("Need Emergency Support?", "জরুরি সহায়তা প্রয়োজন?")}
            </h2>
            <p className="text-red-50 text-lg">
              {t(
                "Call our emergency hotline. We are available 24/7.",
                "আমাদের জরুরি হটলাইনে কল করুন। আমরা ২৪/৭ আপনার পাশে আছি।"
              )}
            </p>
          </div>
          <a
            href={PHONE_TEL}
            className="inline-flex items-center justify-center gap-3 bg-white text-red-600 px-6 py-4 rounded-xl text-2xl font-bold hover:bg-red-50 transition shrink-0"
          >
            <PhoneIcon className="w-7 h-7" />
            {phoneDisplay}
          </a>
        </div>
      </section>
    </div>
  );
}
