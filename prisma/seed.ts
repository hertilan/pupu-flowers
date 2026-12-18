import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  PLATFORM_ROLES,
  SYSTEM_TENANT,
  INITIAL_ADMIN_PERMISSIONS,
  INITIAL_USER_PERMISSIONS,
  filterToCatalogCodes,
} from '../src/lib/permissions-catalog';
import { appAcl } from '../src/constants/acl';
import type { PermissionAction } from '@prisma/client';

const prisma = new PrismaClient();

function parseAclCode(code: string): { resource: string; action: PermissionAction } {
  const suffixes: { suffix: string; action: PermissionAction }[] = [
    { suffix: '_CREATE', action: 'CREATE' },
    { suffix: '_EDIT', action: 'EDIT' },
    { suffix: '_DELETE', action: 'DELETE' },
    { suffix: '_VIEW', action: 'VIEW' },
    { suffix: '_PATH', action: 'VIEW' },
    { suffix: '_REPORT', action: 'VIEW' },
    { suffix: '_ASSIGN', action: 'EDIT' },
    { suffix: '_SWITCH', action: 'EDIT' },
  ];
  for (const { suffix, action } of suffixes) {
    if (code.endsWith(suffix)) {
      return { resource: code.slice(0, -suffix.length) || code, action };
    }
  }
  return { resource: code, action: 'VIEW' };
}

function groupForCode(code: string) {
  for (const g of appAcl) {
    if ((g.permissions as readonly string[]).includes(code)) return g.group;
  }
  return parseAclCode(code).resource;
}

/** Upsert only codes assigned to a role (not the full catalog). */
async function assignRoleCodes(roleId: string, codes: string[]) {
  const allowed = filterToCatalogCodes(codes);
  const permissions = [];
  for (const code of allowed) {
    const { action } = parseAclCode(code);
    const resource = groupForCode(code);
    permissions.push(
      await prisma.permission.upsert({
        where: { code },
        update: {
          label: code.replaceAll('_', ' '),
          resource,
          action,
          scope: 'BUSINESS',
        },
        create: {
          code,
          label: code.replaceAll('_', ' '),
          resource,
          action,
          scope: 'BUSINESS',
          description: code,
        },
      }),
    );
  }

  await prisma.rolePermission.deleteMany({ where: { roleId } });
  if (permissions.length) {
    await prisma.rolePermission.createMany({
      data: permissions.map((p) => ({ roleId: roleId, permissionId: p.id })),
      skipDuplicates: true,
    });
  }
  return permissions.length;
}

async function seedSystemRoles() {
  for (const def of PLATFORM_ROLES) {
    const role = await prisma.role.upsert({
      where: { tenantKey_key: { tenantKey: SYSTEM_TENANT, key: def.key } },
      update: {
        name: def.name,
        description: def.description,
        isSystem: true,
        isTemplate: false,
      },
      create: {
        businessId: null,
        tenantKey: SYSTEM_TENANT,
        key: def.key,
        name: def.name,
        description: def.description,
        isSystem: true,
        isTemplate: false,
      },
    });

    if (def.key === 'ADMIN') {
      const n = await assignRoleCodes(role.id, [...INITIAL_ADMIN_PERMISSIONS]);
      console.log(`  Role ADMIN → ${n} permissions (dashboard, roles, settings)`);
    } else if (def.key === 'USER') {
      const n = await assignRoleCodes(role.id, [...INITIAL_USER_PERMISSIONS]);
      console.log(`  Role USER → ${n} permissions (dashboard, settings)`);
    } else {
      console.log(`  Role ${def.key} (empty — assign in Roles UI)`);
    }
  }
}

async function main() {
  console.log('Seeding…');

  const passwordHash = await bcrypt.hash('Password123!', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@gmail.com' },
    update: {
      name: 'Platform Admin',
      role: UserRole.ADMIN,
      isVerified: true,
      isActive: true,
      mfaEnabled: false,
      lockedUntilReset: false,
      failedLoginAttempts: 0,
      passwordHash,
    },
    create: {
      email: 'admin@gmail.com',
      name: 'Platform Admin',
      role: UserRole.ADMIN,
      isVerified: true,
      isActive: true,
      mfaEnabled: false,
      passwordHash,
    },
  });
  console.log(`  ADMIN ${admin.email}`);

  console.log('\nSystem roles (catalog stays in appAcl code)…');
  await seedSystemRoles();

  await seedFlowerCatalog();

  console.log('Password for admin: Password123!');
}

async function seedFlowerCatalog() {
  const products = [
    {
      slug: 'crimson-orchid-dome',
      name: 'Grand Crimson & Orchid Dome',
      nameRw: 'Indabo z’umutuku n’orukide',
      description: 'An abundant dome of velvet red garden roses accented with twin blush phalaenopsis orchids.',
      descriptionRw: 'Indabo nyinshi z’umutuku zivanze n’orukide ebyiri nziza.',
      image: '/images/catalog/crimson-orchid-dome.jpg',
      price: 120000,
      stock: 6,
      occasions: ['Anniversaries', "Valentine’s Day", 'Weddings'],
      active: true,
    },
    {
      slug: 'blush-hatbox-roses',
      name: 'Blush Hatbox Red Roses',
      nameRw: 'Indabo z’umutuku mu isanduku ya roza',
      description: 'Fresh crimson roses arranged in a signature blush hatbox finished with a satin ribbon.',
      descriptionRw: 'Amaroza atukura ateguwe mu isanduku ya roza na riba.',
      image: '/images/catalog/blush-hatbox-roses.jpg',
      price: 55000,
      stock: 10,
      occasions: ['Birthdays', 'Anniversaries', "Valentine’s Day"],
      active: true,
    },
    {
      slug: 'velvet-noir-roses',
      name: 'Velvet Noir Red Bouquet',
      nameRw: 'Amaroza atukura mu mpapuro z’umukara',
      description: 'Hand-tied deep red roses wrapped in architectural matte black paper for bold romantic moments.',
      descriptionRw: 'Amaroza atukura ateguwe mu mpapuro z’umukara.',
      image: '/images/catalog/velvet-noir-roses.jpg',
      price: 48000,
      stock: 12,
      occasions: ['Anniversaries', "Valentine’s Day", 'Birthdays'],
      active: true,
    },
    {
      slug: 'pink-ivory-noir-roses',
      name: 'Pink & Ivory Rose Noir Wrap',
      nameRw: 'Amaroza ya roza n’umweru',
      description: 'Soft pink and creamy ivory roses contrasted against crisp black wrapping and satin ribbon.',
      descriptionRw: 'Amaroza ya roza n’umweru apfunyitse neza.',
      image: '/images/catalog/pink-ivory-noir-roses.jpg',
      price: 52000,
      stock: 10,
      occasions: ['Birthdays', "Mother’s Day", "International Women’s Day"],
      active: true,
    },
    {
      slug: 'crimson-ivory-heart-wrap',
      name: 'Crimson & Ivory Contrast Bouquet',
      nameRw: 'Amaroza atukura n’umweru',
      description: 'Rich red roses interwoven with delicate ivory spray roses in a statement black wrap.',
      descriptionRw: 'Amaroza atukura avanze n’umweru mwiza.',
      image: '/images/catalog/crimson-ivory-heart-wrap.jpg',
      price: 68000,
      stock: 8,
      occasions: ['Anniversaries', 'Weddings', 'Gusaba & Gukwa'],
      active: true,
    },
    {
      slug: 'pure-white-wrap-roses',
      name: 'Pure Ivory Wrap Red Roses',
      nameRw: 'Amaroza atukura mu mpapuro zera',
      description: 'Classic red roses cradled in clean ivory paper with a crimson silk ribbon.',
      descriptionRw: 'Amaroza atukura apfunyitse mu mpapuro zera.',
      image: '/images/catalog/pure-white-wrap-roses.jpg',
      price: 40000,
      stock: 14,
      occasions: ['Birthdays', "Valentine’s Day", 'Graduations'],
      active: true,
    },
    {
      slug: 'blush-silk-red-dome',
      name: 'Blush Silk & Red Rose Dome',
      nameRw: 'Indabo z’umutuku mu mpapuro za roza',
      description: 'A lush dome of scarlet roses wrapped in frosted blush paper for timeless celebrations.',
      descriptionRw: 'Amaroza menshi atukura apfunyitse mu mpapuro za roza.',
      image: '/images/catalog/blush-silk-red-dome.jpg',
      price: 85000,
      stock: 7,
      occasions: ['Anniversaries', 'Weddings', "Mother’s Day"],
      active: true,
    },
    {
      slug: 'eucalyptus-babys-breath-roses',
      name: 'Eucalyptus & Red Rose Classic',
      nameRw: 'Amaroza atukura n’ibibabi bya eucalyptus',
      description: 'Velvet red roses paired with fragrant silver-dollar eucalyptus and airy baby’s breath.',
      descriptionRw: 'Amaroza atukura avanze na eucalyptus n’indabo nto zera.',
      image: '/images/catalog/eucalyptus-babys-breath-roses.jpg',
      price: 45000,
      stock: 12,
      occasions: ['Birthdays', 'Get well', 'Graduations'],
      active: true,
    },
    {
      slug: 'frosted-blush-grand-roses',
      name: 'Frosted Blush Grand Roses',
      nameRw: 'Amaroza menshi mu mpapuro zera',
      description: 'Generous hand-tied red roses wrapped in translucent frosted blush sheets.',
      descriptionRw: 'Amaroza menshi ateguwe neza mu mpapuro zisobanutse.',
      image: '/images/catalog/frosted-blush-grand-roses.jpg',
      price: 78000,
      stock: 8,
      occasions: ['Anniversaries', "Valentine’s Day", 'Corporate events'],
      active: true,
    },
    {
      slug: 'gypsophila-noir-roses',
      name: 'Crimson & Gypsophila Noir',
      nameRw: 'Amaroza atukura n’indabo nto zera',
      description: 'Deep red roses accented with clouds of white gypsophila in a structured black wrap.',
      descriptionRw: 'Amaroza atukura n’indabo nto zera mu mpapuro z’umukara.',
      image: '/images/catalog/gypsophila-noir-roses.jpg',
      price: 50000,
      stock: 10,
      occasions: ['Birthdays', 'Anniversaries', 'Graduations'],
      active: true,
    },
    {
      slug: 'royal-crimson-hundred',
      name: 'Royal 100 Red Roses',
      nameRw: 'Amaroza ijana y’umutuku',
      description: 'One hundred long-stemmed crimson roses tied with black satin ribbon for unforgettable proposals and milestones.',
      descriptionRw: 'Amaroza ijana y’umutuku ahambiriwe na riba y’umukara.',
      image: '/images/catalog/royal-crimson-hundred.jpg',
      price: 145000,
      stock: 4,
      madeToOrder: true,
      occasions: ['Weddings', 'Anniversaries', "Valentine’s Day"],
      active: true,
    },
    {
      slug: 'hand-tied-classic-reds',
      name: 'Hand-Tied Classic Red Roses',
      nameRw: 'Amaroza atukura ateguwe mu ntoki',
      description: 'Freshly conditioned red roses bound simply with natural foliage and satin ribbon.',
      descriptionRw: 'Amaroza atukura mashya ahambiriwe neza.',
      image: '/images/catalog/hand-tied-classic-reds.jpg',
      price: 35000,
      stock: 15,
      occasions: ['Birthdays', 'Get well', 'Airport & dignitary welcomes'],
      active: true,
    },
    {
      slug: 'golden-heart-rose-box',
      name: 'Golden Initial Heart Box',
      nameRw: 'Indabo mu mutima zivanze n’izahabu',
      description: 'Bespoke heart-shaped arrangement of red roses with custom gold-tinted rose lettering.',
      descriptionRw: 'Indabo z’umutuku ziteguwe mu ishusho y’umutima.',
      image: '/images/catalog/golden-heart-rose-box.jpg',
      price: 160000,
      stock: 0,
      madeToOrder: true,
      occasions: ['Anniversaries', "Valentine’s Day", 'Gusaba & Gukwa'],
      active: true,
    },
    {
      slug: 'grand-crimson-sphere',
      name: 'Grand Crimson Sphere',
      nameRw: 'Indabo nyinshi z’umutuku',
      description: 'A breathtaking full sphere of fresh red roses crafted for milestone celebrations.',
      descriptionRw: 'Umurimbo munini w’amaroza atukura.',
      image: '/images/catalog/grand-crimson-sphere.jpg',
      price: 135000,
      stock: 5,
      madeToOrder: true,
      occasions: ['Weddings', 'Anniversaries', 'Corporate events'],
      active: true,
    },
    {
      slug: 'white-orchid-noir-dome',
      name: 'White Orchid & Crimson Noir Dome',
      nameRw: 'Amaroza atukura n’orukide yera',
      description: 'Abundant red roses crowned with a pure white orchid bloom in matte black paper.',
      descriptionRw: 'Amaroza atukura arimo orukide yera.',
      image: '/images/catalog/white-orchid-noir-dome.jpg',
      price: 125000,
      stock: 5,
      occasions: ['Anniversaries', 'Weddings', 'Airport & dignitary welcomes'],
      active: true,
    },
    {
      slug: 'midnight-silk-roses',
      name: 'Midnight Silk Red Roses',
      nameRw: 'Amaroza atukura mu mpapuro z’umukara',
      description: 'Full-bloom crimson roses framed in pleated charcoal-black silk paper.',
      descriptionRw: 'Amaroza atukura apfunyitse mu mpapuro z’umukara.',
      image: '/images/catalog/midnight-silk-roses.jpg',
      price: 75000,
      stock: 8,
      occasions: ['Anniversaries', "Valentine’s Day", 'Birthdays'],
      active: true,
    },
    {
      slug: 'gold-trimmed-noir-roses',
      name: 'Gold-Trimmed Noir Roses',
      nameRw: 'Amaroza atukura n’impapuro zifite zahabu',
      description: 'Lush red roses wrapped in black paper edged with refined gold trim.',
      descriptionRw: 'Amaroza atukura mu mpapuro z’umukara zifite umuzenguruko wa zahabu.',
      image: '/images/catalog/gold-trimmed-noir-roses.jpg',
      price: 58000,
      stock: 10,
      occasions: ['Birthdays', 'Christmas', 'New Year'],
      active: true,
    },
    {
      slug: 'lilac-cloud-white-roses',
      name: 'Lilac Cloud White Roses',
      nameRw: 'Amaroza yera mu mpapuro za move',
      description: 'Pure white roses and tinted lavender baby’s breath wrapped in soft lilac paper.',
      descriptionRw: 'Amaroza yera n’indabo nto za move mu mpapuro za move.',
      image: '/images/catalog/lilac-cloud-white-roses.jpg',
      price: 48000,
      stock: 10,
      occasions: ['New babies', 'Get well', 'Funeral & sympathy', 'Kwibuka'],
      active: true,
    },
    {
      slug: 'berry-blush-duo',
      name: 'Berry & Blush Rose Duo',
      nameRw: 'Amaroza ya roza n’ayijimye',
      description: 'A joyful pairing of magenta berry roses and soft blush pink roses.',
      descriptionRw: 'Amaroza ya roza yerurutse n’ayijimye.',
      image: '/images/catalog/berry-blush-duo.jpg',
      price: 62000,
      stock: 9,
      occasions: ['Birthdays', "Mother’s Day", "International Women’s Day"],
      active: true,
    },
    {
      slug: 'pearl-orchid-grand-noir',
      name: 'Pearl Orchid & Grand Crimson',
      nameRw: 'Indabo nini z’umutuku n’orukide ebyiri',
      description: 'Oversized dome of crimson roses accented with dual white orchids in sleek black paper.',
      descriptionRw: 'Amaroza menshi atukura arimo orukide ebyiri zera.',
      image: '/images/catalog/pearl-orchid-grand-noir.jpg',
      price: 130000,
      stock: 5,
      occasions: ['Weddings', 'Anniversaries', 'Eid'],
      active: true,
    },
    {
      slug: 'peach-magenta-garden',
      name: 'Peach, Blush & Magenta Garden',
      nameRw: 'Amaroza y’ibara rya peshe na roza',
      description: 'Warm peach, soft pink and vibrant magenta roses wrapped in creamy blush paper.',
      descriptionRw: 'Amaroza ya peshe, roza na magenta ateguwe neza.',
      image: '/images/catalog/peach-magenta-garden.jpg',
      price: 65000,
      stock: 9,
      occasions: ['Birthdays', 'Graduations', 'Easter'],
      active: true,
    },
    {
      slug: 'peony-cotton-pastel-wrap',
      name: 'Peony, Cotton & Pastel Wrap',
      nameRw: 'Indabo z’umweru, roza n’ipamba',
      description: 'White peonies, pastel spray roses and soft pink cotton blooms in an ivory wrap.',
      descriptionRw: 'Indabo z’umweru na roza zivanze n’ipamba ryiza.',
      image: '/images/catalog/peony-cotton-pastel-wrap.jpg',
      price: 72000,
      stock: 7,
      occasions: ['New babies', "Mother’s Day", 'Weddings', 'Graduations'],
      active: true,
    },
  ];

  for (const p of products) {
    await prisma.flowerProduct.upsert({
      where: { slug: p.slug },
      update: p,
      create: p,
    });
  }
  console.log(`  Seeded ${products.length} Pupu Flowers products`);

  const zones = [
    { name: 'Kigali Central (Nyarugenge / CBD)', charge: 3000, active: true },
    { name: 'Gasabo (Kimihurura / Kacyiru / Remera / Nyarutarama)', charge: 4000, active: true },
    { name: 'Kicukiro (Kagarama / Niboye / Kanombe)', charge: 4500, active: true },
    { name: 'Outer Kigali (Rusororo / Kabuga / Masaka)', charge: 7000, active: true },
  ];
  for (const z of zones) {
    await prisma.deliveryZone.upsert({
      where: { name: z.name },
      update: { charge: z.charge, active: z.active },
      create: z,
    });
  }
  console.log(`  Seeded ${zones.length} Kigali delivery zones`);

  const existingGallery = await prisma.flowerGalleryItem.count();
  if (existingGallery === 0) {
    await prisma.flowerGalleryItem.createMany({
      data: [
        { title: 'Grand Crimson & Orchid Dome', titleRw: 'Indabo z’umutuku n’orukide', category: 'WEDDING', image: '/images/catalog/crimson-orchid-dome.jpg', caption: 'Kigali signature dome arrangement', featured: true, published: true },
        { title: 'Peony, Cotton & Pastel Wrap', titleRw: 'Indabo za roza n’umweru', category: 'BOUQUET', image: '/images/catalog/peony-cotton-pastel-wrap.jpg', caption: 'Soft seasonal pastel stems', featured: true, published: true },
        { title: 'Golden Initial Heart Box', titleRw: 'Indabo mu mutima', category: 'EVENT', image: '/images/catalog/golden-heart-rose-box.jpg', caption: 'Custom heart-shaped celebration box', featured: true, published: true },
        { title: 'Peach & Magenta Garden', titleRw: 'Amaroza ya peshe na roza', category: 'CORPORATE', image: '/images/catalog/peach-magenta-garden.jpg', caption: 'Bright reception and gifting bouquet', featured: false, published: true },
        { title: 'Lilac Cloud White Roses', titleRw: 'Amaroza yera mu mpapuro za move', category: 'BOUQUET', image: '/images/catalog/lilac-cloud-white-roses.jpg', caption: 'White roses with lavender gypsophila', featured: false, published: true },
        { title: 'Blush Hatbox Red Roses', titleRw: 'Amaroza mu isanduku ya roza', category: 'EVENT', image: '/images/catalog/blush-hatbox-roses.jpg', caption: 'Keepsake hatbox presentation', featured: false, published: true },
      ],
    });
    console.log('  Seeded 6 gallery items');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
