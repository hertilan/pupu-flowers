"""One-time, reviewed adaptation of the reference's visual assets and homepage."""
from pathlib import Path
import re
import shutil

root = Path(__file__).resolve().parent.parent
source = root.parent / 'papu-flowers'
target = root / 'src/components/flowers'
css = (source / 'src/styles.css').read_text(encoding='utf-8')
css = css[css.index(':root {', css.index("/* Pupu's palette")):]
css = re.sub(r'--([a-z][a-z0-9-]*)', r'--flower-\1', css)
css = css.replace(':root {', '.flower-home, .flower-theme {')
css = re.sub(r'(?m)^(\s*)(html|body|h1|h2|h3|p|em|button|a|input)(?=\s*[:{,])', r'\1.flower-home \2', css)
css = css.replace('.flower-home html', '.flower-home').replace('.flower-home body', '.flower-home')
css = '.flower-home, .flower-theme { --flower-font-sans: "DM Sans", Arial, sans-serif; --flower-font-display: "Cormorant Garamond", Georgia, serif; font-family: var(--flower-font-sans); background: var(--flower-background); color: var(--flower-foreground); }\n' + css
(root / 'src/styles/flowers.css').write_text(css, encoding='utf-8')
for image in (source / 'public/images').glob('pupu-*.webp'):
    shutil.copy2(image, root / 'public/images' / image.name)
shutil.copy2(source / 'public/favicon.svg', root / 'public/brand/flower.svg')

home = (source / 'src/routes/index.tsx').read_text(encoding='utf-8')
start = home.index('export const Route')
end = home.index('function Homepage()')
home = home[:start] + home[end:]
home = home.replace('import { Link, createFileRoute, useHydrated } from "@tanstack/react-router";', '"use client";\nimport Link from "next/link";\nimport { useRouter, useSearchParams } from "next/navigation";')
home = home.replace('"../components/shop-context"', '"./shop-context"').replace('import { products, money } from "../lib/flower-catalog";', 'import { money } from "@/lib/flowers/types";')
home = home.replace('const occasions = ["All flowers", "Love & romance", "Birthdays", "Just because", "Celebrations"];', 'const occasions = ["All flowers", "Weddings", "Birthdays", "Anniversaries", "Graduations"];')
home = home.replace('function Homepage() {', 'export default function Homepage() {')
home = home.replace('  const hydrated = useHydrated();\n  const search = Route.useSearch();\n  const navigate = Route.useNavigate();', '''  const router = useRouter();
  const params = useSearchParams();
  const search = { occasion: params.get('occasion') || undefined, q: params.get('q') ?? undefined };
  const navigate = (options: { search?: Record<string, string | undefined> | ((previous: typeof search) => Record<string, string | undefined>); to?: string; params?: { productId: string }; hash?: string; resetScroll?: boolean }) => {
    if (options.to) { router.push('/flowers/' + options.params?.productId); return; }
    const next = typeof options.search === 'function' ? options.search(search) : options.search || search;
    const query = new URLSearchParams(Object.entries(next).filter((entry): entry is [string, string] => entry[1] !== undefined));
    router.replace('/?' + query + (options.hash ? '#' + options.hash : ''), { scroll: options.resetScroll !== false });
  };''')
home = home.replace('const { saved, toggleSave, add } = useShop();', 'const { saved, toggleSave, add, products, hydrated, catalogError, t, language } = useShop();')
home = home.replace('`${p.name} ${p.note}`', '`${p.name} ${p.description}`')
home = re.sub(r'to="/flowers/\$productId"\s+params=\{\{ productId: product.id \}\}', 'href={`/flowers/${product.slug}`}', home)
home = home.replace('{money(product.price)}', '{product.preview ? t("Inspiration", "Icyitegererezo") : money(product.price)}')
home = home.replace('{product.note}', '{language === "rw" && product.descriptionRw ? product.descriptionRw : product.description}')
home = home.replace('{product.name}', '{language === "rw" && product.nameRw ? product.nameRw : product.name}')
home = home.replace('className="quick-add"', 'className="quick-add" disabled={product.preview || product.stock < 1}')
home = home.replace('<div className="product-grid">', '<p role="status" className="flower-notice">{catalogError || (products.some(p => p.preview) ? t("Floral inspiration. Contact us for available arrangements and prices.", "Ingero z’indabo. Twandikire umenye izihari n’ibiciro.") : "")}</p><div className="product-grid">')
home = home.replace('filter: "Just because"', 'filter: "All flowers"').replace('filter: "Love & romance"', 'filter: "Anniversaries"')
home = home.replace('MEET YOUR NEW FAVORITE', 'FLORAL INSPIRATION').replace('aria-label="Five stars"', 'aria-label="Decorative flowers"').replace('★★★★★', '✳ ✳ ✳')
home = home.replace('void navigate({ to: "/flowers/$productId", params: { productId: "blush" } });', 'router.push("/shop");')
home = home.replace('A little bloom.\n              <br />A lot of <em>feeling.</em>', '{t("A little bloom.", "Ururabo ruto.")}\n              <br />{t("A lot of", "Ruzana")} <em>{t("feeling.", "ibyishimo.")}</em>')
home = home.replace('Find your flowers <ArrowUpRight', '{t("Find your flowers", "Hitamo indabo")} <ArrowUpRight')
home = home.replace('Meet your next <em>happy moment.</em>', '{t("Meet your next", "Menya")} <em>{t("happy moment.", "ibyishimo bishya.")}</em>')
(target / 'home.tsx').write_text(home, encoding='utf-8')
