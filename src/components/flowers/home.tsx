"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useShop } from "./shop-context";
import { money } from "@/lib/flowers/types";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Flower2,
  Heart,
  Leaf,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
} from "lucide-react";
import { localLabel } from "@/lib/flowers/locale";

const HERO_IMAGE_URL = "/images/catalog/crimson-orchid-dome.jpg";
const STORY_IMAGE_URL = "/images/catalog/peony-cotton-pastel-wrap.jpg";

const occasions = ["All flowers", "Weddings", "Birthdays", "Anniversaries", "Graduations"];

export default function Homepage() {
  const router = useRouter();
  const params = useSearchParams();
  const search = { occasion: params.get('occasion') || undefined, q: params.get('q') ?? undefined };
  const navigate = (options: { search?: Record<string, string | undefined> | ((previous: typeof search) => Record<string, string | undefined>); to?: string; params?: { productId: string }; hash?: string; resetScroll?: boolean }) => {
    if (options.to) { router.push('/flowers/' + options.params?.productId); return; }
    const next = typeof options.search === 'function' ? options.search(search) : options.search || search;
    const query = new URLSearchParams(Object.entries(next).filter((entry): entry is [string, string] => entry[1] !== undefined));
    router.replace('/?' + query + (options.hash ? '#' + options.hash : ''), { scroll: options.resetScroll !== false });
  };
  const active = occasions.includes(search.occasion ?? "") ? search.occasion! : "All flowers";
  const { saved, toggleSave, add, products, hydrated, catalogError, t, language } = useShop();
  const featured = products[0];
  const heroImage = featured?.image || HERO_IMAGE_URL;
  const heroName = featured ? (language === 'rw' && featured.nameRw ? featured.nameRw : featured.name) : "Grand Crimson & Orchid Dome";
  const heroNote = featured ? (language === 'rw' && featured.descriptionRw ? featured.descriptionRw : featured.description) : t("A soft spot for someone special.", "Impano ku muntu wihariye.");
  const [searchOpen, setSearchOpen] = useState(false);
  const visibleProducts = products.filter(
    (p) =>
      (active === "All flowers" || p.occasions.includes(active)) &&
      `${p.name} ${p.description}`.toLowerCase().includes((search.q ?? "").toLowerCase()),
  );
  const selectOccasion = (occasion: string) => {
    void navigate({
      search: (previous) => ({ ...previous, occasion }),
      hash: "collection",
      resetScroll: false,
    });
  };
  return (
    <div>
      <main>
        <section className="hero-section" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="tiny-star">✳</span> {t("FLOWERS WITH FEELING", "INDABO Z’URUKUNDO")}
            </span>
            <h1 id="hero-title">
              {t("A little bloom.", "Ururabo ruto.")}
              <br />{t("A lot of", "Ruzana")} <em>{t("feeling.", "ibyishimo.")}</em>
            </h1>
            <p>
              {t("For the big days. The small gestures.", "Ku minsi mikuru no ku mpano nto.")}
              <br />
              {t("And all the beautiful in-betweens.", "No ku bindi bihe byose byiza.")}
            </p>
            <a className="primary-button" href="#collection">
              {t("Find your flowers", "Hitamo indabo")} <ArrowUpRight size={18} />
            </a>
            <div className="hero-proof">
              <span className="proof-flower">
                <Flower2 size={22} />
              </span>
              <div>
                <div className="stars" aria-label="Decorative flowers">
                  ✳ ✳ ✳
                </div>
                <span>{t('Made to make someone’s day.', 'Zo gushimisha umuntu ukunda.')}</span>
              </div>
            </div>
            <span className="hero-bottom-note">{t("THOUGHTFULLY GATHERED. JOYFULLY GIVEN.", "ZATEGURANYWE URUKUNDO. ZITANZWE N’IBYISHIMO.")}</span>
          </div>
          <div className="hero-visual">
            <img
              src={heroImage}
              alt={heroName}
              width={1024}
              height={1280}
              fetchPriority="high"
            />
            <div className="fresh-stamp">
              <span>{t("FRESHLY PICKED", "INDABO NZIZA")}</span>
              <Flower2 size={29} strokeWidth={1} />
              <span>{t("FULL OF FEELING", "ZUZUYE URUKUNDO")}</span>
            </div>
            <div className="hero-product-note">
              <span className="hero-note-icon">
                <Sparkles size={20} />
              </span>
              <div>
                <small>{featured?.preview ? t("FLORAL INSPIRATION", "INGERO Z’INDABO") : t("FEATURED BOUQUET", "INDABO ZIHARIYE")}</small>
                <strong>{heroName}</strong>
                <span>{heroNote}</span>
              </div>
              <button
                onClick={() => {
                  router.push(featured ? `/flowers/${featured.slug}` : "/shop");
                }}
                className="round-link"
                aria-label={`View ${heroName}`}
              >
                <ArrowUpRight size={20} />
              </button>
            </div>
            <span className="image-caption">{t("a bouquet. a gesture. a whole lot of love.", "indabo. impano. urukundo rwinshi.")}</span>
          </div>
          <a href="#collection" className="scroll-cue" aria-label="Explore the collection">
            <ArrowDown size={17} />
          </a>
        </section>
        <section className="promise-strip" id="promise" aria-label="The Pupu promise">
          <span>
            <Flower2 />
            {t("Handcrafted with heart", "Zateguranywe urukundo")}
          </span>
          <span>
            <Truck />A little joy, delivered
          </span>
          <span>
            <Leaf />
            {t("Fresh blooms, always", "Indabo nziza buri gihe")}
          </span>
          <span>
            <Heart />
            {t("More than just flowers", "Birenze indabo gusa")}
          </span>
        </section>
        <section className="collection-section page-section" id="collection">
          <div className="section-heading">
            <div>
              <span className="eyebrow">THE BLOOMS EVERYONE’S FALLING FOR</span>
              <h2>
                {t("Meet your next", "Menya")} <em>{t("happy moment.", "ibyishimo bishya.")}</em>
              </h2>
            </div>
            <a className="text-link" href="#occasions">
              {t("Find your occasion", "Hitamo ibirori byawe")} <ArrowUpRight size={17} />
            </a>
          </div>
          <div className="collection-toolbar">
            <div className="occasion-tabs" aria-label="Filter flowers by occasion">
              {occasions.map((occasion) => (
                <button
                  key={localLabel(occasion, language)}
                  className={active === occasion ? "occasion-tab active" : "occasion-tab"}
                  aria-pressed={active === occasion}
                  onClick={() => selectOccasion(occasion)}
                >
                  {localLabel(occasion, language)}
                </button>
              ))}
            </div>
            <span className="collection-count">{visibleProducts.length} lovely little reasons</span>
          </div>
          {(searchOpen || search.q !== undefined) && (
            <div className="search-field">
              <Search size={19} />
              <input
                autoFocus
                aria-label="Search the collection"
                placeholder="Find a flower, a color, a feeling…"
                value={search.q ?? ""}
                onChange={(e) => {
                  void navigate({
                    search: (previous) => ({ ...previous, q: e.target.value }),
                    resetScroll: false,
                  });
                }}
              />
              <button
                aria-label="Close search"
                className="icon-button"
                onClick={() => {
                  setSearchOpen(false);
                  void navigate({
                    search: (previous) => {
                      const { q, ...rest } = previous;
                      return rest;
                    },
                    resetScroll: false,
                  });
                }}
              >
                <X size={18} />
              </button>
            </div>
          )}
          <p role="status" className="flower-notice">{catalogError || (products.some(p => p.preview) ? t("Floral inspiration. Contact us for available arrangements and prices.", "Ingero z’indabo. Twandikire umenye izihari n’ibiciro.") : "")}</p><div className="product-grid">
            {visibleProducts.map((product) => (
              <article className="product-card" key={product.id}>
                <div className="product-photo">
                  <Link
                    href={`/flowers/${product.slug}`}
                    className="product-view"
                    aria-label={`View ${language === "rw" && product.nameRw ? product.nameRw : product.name}`}
                  >
                    <img
                      src={product.image}
                      width={700}
                      height={700}
                      loading="lazy"
                      alt={`${language === "rw" && product.nameRw ? product.nameRw : product.name} flower arrangement`}
                    />
                  </Link>
                  {product.badge && <span className="product-badge">{product.badge}</span>}
                  <button
                    className={`favorite-button ${saved.includes(product.id) ? "is-saved" : ""}`}
                    aria-label={`${saved.includes(product.id) ? "Unsave" : "Save"} ${language === "rw" && product.nameRw ? product.nameRw : product.name}`}
                    aria-pressed={saved.includes(product.id)}
                    onClick={() => toggleSave(product.id)}
                  >
                    <Heart size={17} />
                  </button>
                  <button
                    className="quick-add" disabled={product.preview || (!product.madeToOrder && product.stock < 1)}
                    onClick={(e) => add(product, e)}
                    aria-label={`Add ${language === "rw" && product.nameRw ? product.nameRw : product.name} to bag`}
                  >
                    <Plus size={19} />
                  </button>
                </div>
                <div className="product-title-row">
                  <Link
                    className="product-name"
                    href={`/flowers/${product.slug}`}
                  >
                    {language === "rw" && product.nameRw ? product.nameRw : product.name}
                  </Link>
                  <span>{product.preview ? t("Inspiration", "Icyitegererezo") : money(product.price)}</span>
                </div>
                <p className="product-note">{language === "rw" && product.descriptionRw ? product.descriptionRw : product.description}</p>
              </article>
            ))}
          </div>
          {visibleProducts.length === 0 && (
            <div className="no-results">
              <Flower2 size={32} />
              <h3>{t("No blooms found just yet.", "Nta ndabo zabonetse.")}</h3>
              <p>{t("Try another flower or occasion.", "Gerageza izindi ndabo cyangwa ibirori.")}</p>
              <button
                className="text-link"
                onClick={() => {
                  void navigate({ search: {}, resetScroll: false });
                }}
              >
                {t("Show all flowers", "Erekana indabo zose")} <ArrowRight size={16} />
              </button>
            </div>
          )}
          <div className="collection-footer">
            <span>
              <Leaf size={14} /> {t("Seasonal flowers. One-of-a-kind arrangements.", "Indabo z’igihe. Ziteguye mu buryo bwihariye.")}
            </span>
            <span>{t("A little different, always beautiful.", "Zitandukanye, ariko buri gihe nziza.")}</span>
          </div>
        </section>
        <section className="occasions-section page-section" id="occasions">
          <div className="section-heading">
            <div>
              <span className="eyebrow">THERE’S ALWAYS A REASON</span>
              <h2>
                {t("Say it with", "Bivuge ukoresheje")} <em>{t("flowers.", "indabo.")}</em>
              </h2>
            </div>
            <p>
              Some feelings don’t need words.
              <br />
              {t("Just the right bouquet.", "Indabo nziza zirahagije.")}
            </p>
          </div>
          <div className="occasion-grid">
            {[
              {
                title: "Just because.",
                subtitle: "The best reason of all.",
                icon: <Flower2 />,
                filter: "All flowers",
                class: "occasion-sage",
              },
              {
                title: "Love, in bloom.",
                subtitle: "For your favorite person.",
                icon: <Heart />,
                filter: "Anniversaries",
                class: "occasion-pink",
              },
              {
                title: "Another lovely year.",
                subtitle: "Make their birthday bloom.",
                icon: <Sparkles />,
                filter: "Birthdays",
                class: "occasion-cream",
              },
            ].map((item) => (
              <button
                className={`occasion-card ${item.class}`}
                key={item.title}
                onClick={() => selectOccasion(item.filter)}
              >
                <span className="occasion-illustration">{item.icon}</span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.subtitle}</p>
                </div>
                <ArrowUpRight className="occasion-arrow" size={22} />
              </button>
            ))}
          </div>
        </section>
        <section className="story-section" id="our-story">
          <div className="story-image">
            <img
              src={STORY_IMAGE_URL}
              alt="Warm peach and coral flowers thoughtfully gathered by Pupu"
              width={700}
              height={700}
              loading="lazy"
            />
            <span className="story-image-label">{t("GATHERED WITH HEART, NOT JUST HANDS.", "ZATEGURANYWE URUKUNDO.")}</span>
          </div>
          <div className="story-copy">
            <span className="eyebrow">{t("A NOTE FROM PUPU", "UBUTUMWA BWA PUPU")}</span>
            <h2>
              {t("Not just flowers.", "Birenze indabo gusa.")}
              <br />
              <em>{t("A feeling, delivered.", "Urukundo rukugezeho.")}</em>
            </h2>
            <p>
              {t("We believe the smallest gestures can leave the biggest impressions. A thoughtful bouquet. A handwritten note. A little reminder that someone is thinking of you.", "Twemera ko impano nto ishobora kuzana ibyishimo byinshi. Indabo nziza, ubutumwa bwanditswe n’intoki, cyangwa kwibutsa umuntu ko umutekerezaho.")}
            </p>
            <p>
              {t('That’s why every Pupu arrangement is gathered with care, with one simple intention: to make someone feel special.', 'Ni yo mpamvu dutegura indabo za Pupu twitonze, dufite intego imwe: gushimisha uwo zigenewe.')}
            </p>
            <span className="story-signature">
              {t("With love, Pupu", "N’urukundo, Pupu")} <Heart size={19} />
            </span>
          </div>
        </section>
        <section className="closing-section">
          <Flower2 size={36} strokeWidth={1} />
          <span className="eyebrow">{t("A SMALL GESTURE. A BEAUTIFUL DIFFERENCE.", "IMPANO NTO. IBYISHIMO BYINSHI.")}</span>
          <h2>
            {t('Someone’s day is about to', 'Umunsi w’umuntu ugiye')} <em>{t('bloom.', 'kuba mwiza.')}</em>
          </h2>
          <a className="primary-button" href="#collection">
            {t("Send a little happiness", "Ohereza ibyishimo")} <ArrowUpRight size={18} />
          </a>
        </section>
      </main>
      {hydrated && (
        <span className="sr-only" data-testid="homepage-ready">
          Ready to explore
        </span>
      )}
    </div>
  );
}
