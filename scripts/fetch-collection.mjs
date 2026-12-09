import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PUBLIC_ART_DIR = path.join(PUBLIC_DIR, 'artworks');
const OUTPUT_CSV_PATH = path.join(PUBLIC_DIR, 'collection.csv');
const OUTPUT_TS_PATH = path.join(ROOT_DIR, 'data', 'generatedCollection.ts');

const USER_AGENT = 'ArtRealmPortfolioExhibit/1.0 (Educational Virtual Museum)';

/** Strict content guard: excludes any painting depicting nudity or bathers */
const BLOCKED_TERMS = [
  'nude',
  'naked',
  'undraped',
  'unclothed',
  'bather',
  'bathers',
  'bathing',
  'venus',
  'aphrodite',
  'diana',
  'bathsheba',
  'susanna',
  'nymph',
  'nymphs',
  'odalisque',
  'toilette',
  'reclining woman',
  'female figure',
  'male academy',
  'torso',
];

function isSafeClothedWork(...textFields) {
  const combined = textFields.filter(Boolean).join(' ').toLowerCase();
  return !BLOCKED_TERMS.some((term) => combined.includes(term));
}

function stripHtml(raw) {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanMuseumTitle(raw, fallbackTitle = 'Untitled') {
  const str = stripHtml(raw)
    .replace(/^["']+|["']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!str || str.length < 2) return fallbackTitle;
  return str.length > 72 ? `${str.slice(0, 70).trim()}…` : str;
}

function cleanArtistName(raw, fallbackArtist = 'Unknown Artist') {
  const str = stripHtml(raw)
    .replace(/\s*\([^)]*\)/g, '')
    .split(';')[0]
    .split('\n')[0]
    .trim();
  return str || fallbackArtist;
}

function parseYear(rawYear, fallbackYear) {
  if (typeof rawYear === 'number' && rawYear > 1800 && rawYear < 1940) return rawYear;
  const match = String(rawYear || '').match(/\b(18\d{2}|19[0-3]\d)\b/);
  return match ? Number(match[1]) : fallbackYear;
}

function derivePaletteFamily(hslColor, fallbackIndex) {
  if (hslColor && typeof hslColor.h === 'number') {
    const h = hslColor.h;
    if (h >= 175 && h <= 255) return 'Cerulean & Mist';
    if (h >= 75 && h < 175) return 'Emerald & Garden';
    if (h >= 25 && h < 75) return 'Sunlit Ochre';
    return 'Coral & Rose';
  }
  const families = ['Cerulean & Mist', 'Sunlit Ochre', 'Emerald & Garden', 'Coral & Rose'];
  return families[fallbackIndex % families.length];
}

function inferSubject(title, fallbackSubject) {
  const t = title.toLowerCase();
  if (/\b(water|river|seine|sea|beach|harbor|harbour|cliff|bridge|boat|regatta|lily|lilies|wave|fog|snow)\b/.test(t)) {
    return 'Water & Atmosphere';
  }
  if (/\b(garden|field|poppy|meadow|haystack|grainstack|orchard|tree|trees|olive|apple|flower|rose)\b/.test(t)) {
    return 'Gardens & Fields';
  }
  if (/\b(paris|boulevard|street|station|saint-lazare|ballet|dancer|theatre|theater|cafe|café|race|circus|jatte)\b/.test(t)) {
    return 'Modern Paris & Stage';
  }
  return fallbackSubject;
}

function inferYDepth(title, fallbackDepth) {
  const t = title.toLowerCase();
  if (/\b(fog|mist|snow|water lilies|haystack|grainstack|still life|apples)\b/.test(t)) return 1;
  if (/\b(boulevard|grand jatte|dance|dancing|moulin|luncheon|crowd|street|station)\b/.test(t)) return 5;
  if (/\b(ballet|dancers|terrace|boating|garden|regatta)\b/.test(t)) return 4;
  return fallbackDepth;
}

function escapeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getJpegDimensions(buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const height = buffer.readUInt16BE(offset + 5);
      const width = buffer.readUInt16BE(offset + 7);
      if (width > 0 && height > 0) return { width, height };
    }
    const blockLen = buffer.readUInt16BE(offset + 2);
    if (blockLen < 2) break;
    offset += 2 + blockLen;
  }
  return null;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const GALLERY_POOLS = [
  {
    roomIndex: 0,
    movement: 'Early Impressionism · Plein Air & Paris',
    fallbackYear: 1875,
    fallbackSubject: 'Water & Atmosphere',
    fallbackDepth: 3,
    queries: [
      'Claude Monet Argenteuil',
      'Claude Monet Saint-Lazare',
      'Claude Monet beach Sainte-Adresse',
      'Gustave Caillebotte Paris',
      'Alfred Sisley Seine',
      'Camille Pissarro Pontoise',
      'Eugene Boudin beach',
      'Edouard Manet',
      'Berthe Morisot',
      'Claude Monet snow',
    ],
  },
  {
    roomIndex: 1,
    movement: 'High Impressionism · Light & Gardens',
    fallbackYear: 1886,
    fallbackSubject: 'Gardens & Fields',
    fallbackDepth: 3,
    queries: [
      'Claude Monet Water Lilies',
      'Claude Monet Cliff Walk Pourville',
      'Claude Monet Stacks of Wheat',
      'Pierre-Auguste Renoir Two Sisters',
      'Pierre-Auguste Renoir chrysanthemum',
      'Edgar Degas ballet dancers',
      'Edgar Degas millinery',
      'Mary Cassatt mother child',
      'Camille Pissarro Eragny',
      'Claude Monet poppy',
    ],
  },
  {
    roomIndex: 2,
    movement: 'Post-Impressionism · Color & Brushwork',
    fallbackYear: 1890,
    fallbackSubject: 'Figures & Interiors',
    fallbackDepth: 4,
    queries: [
      'Vincent van Gogh bedroom',
      'Vincent van Gogh self-portrait',
      'Vincent van Gogh olive',
      'Vincent van Gogh terrace',
      'Georges Seurat Grande Jatte',
      'Paul Cezanne Mont Sainte-Victoire',
      'Paul Cezanne apples',
      'Paul Signac',
      'Henri de Toulouse-Lautrec',
      'Pierre Bonnard',
    ],
  },
];

async function searchArticBatch(pool, query, slotIndex) {
  const fields = [
    'id',
    'title',
    'artist_title',
    'date_start',
    'date_display',
    'medium_display',
    'subject_titles',
    'category_titles',
    'image_id',
    'thumbnail',
    'color',
    'main_reference_number',
  ].join(',');

  const url = `https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(
    query
  )}&query[term][is_public_domain]=true&fields=${fields}&limit=12`;

  const data = await fetchJson(url);
  const items = Array.isArray(data?.data) ? data.data : [];
  const results = [];

  for (const item of items) {
    if (!item.image_id) continue;
    const subjects = Array.isArray(item.subject_titles) ? item.subject_titles.join(' ') : '';
    const categories = Array.isArray(item.category_titles) ? item.category_titles.join(' ') : '';
    if (!isSafeClothedWork(item.title, subjects, categories)) continue;

    const w = Number(item.thumbnail?.width) || 0;
    const h = Number(item.thumbnail?.height) || 0;
    if (w > 0 && h > 0) {
      const ratio = w / h;
      if (ratio < 0.58 || ratio > 1.88) continue;
    }

    const title = cleanMuseumTitle(item.title, 'Untitled');
    results.push({
      title,
      artist: cleanArtistName(item.artist_title, query),
      year: parseYear(item.date_start || item.date_display, pool.fallbackYear),
      movement: pool.movement,
      subject: inferSubject(title, pool.fallbackSubject),
      paletteFamily: derivePaletteFamily(item.color, slotIndex),
      yDepth: inferYDepth(title, pool.fallbackDepth),
      medium: cleanMuseumTitle(item.medium_display, 'Oil on canvas'),
      museum: 'The Art Institute of Chicago',
      accessionNumber: String(item.main_reference_number || ''),
      license: 'CC0 1.0 Public Domain',
      sourceUrl: `https://www.artic.edu/artworks/${item.id}`,
      remoteImageUrl: `https://www.artic.edu/iiif/2/${item.image_id}/full/843,/0/default.jpg`,
    });
  }
  return results;
}

async function searchClevelandBatch(pool, query, slotIndex) {
  const url = `https://openaccess-api.clevelandart.org/api/artworks/?q=${encodeURIComponent(
    query
  )}&cc0=1&has_image=1&type=Painting&limit=12`;
  const data = await fetchJson(url);
  const items = Array.isArray(data?.data) ? data.data : [];
  const results = [];

  for (const item of items) {
    if (item.share_license_status !== 'CC0') continue;
    const webImg = item.images?.web;
    if (!webImg?.url) continue;
    if (!isSafeClothedWork(item.title, item.description, item.fun_fact)) continue;

    const title = cleanMuseumTitle(item.title, 'Untitled');
    const creatorDesc = item.creators?.[0]?.description || query;
    results.push({
      title,
      artist: cleanArtistName(creatorDesc, query),
      year: parseYear(item.creation_date_earliest || item.creation_date, pool.fallbackYear),
      movement: pool.movement,
      subject: inferSubject(title, pool.fallbackSubject),
      paletteFamily: derivePaletteFamily(null, slotIndex),
      yDepth: inferYDepth(title, pool.fallbackDepth),
      medium: cleanMuseumTitle(item.technique, 'Oil on canvas'),
      museum: 'The Cleveland Museum of Art',
      accessionNumber: String(item.accession_number || ''),
      license: 'CC0 1.0 Public Domain',
      sourceUrl: String(item.url || ''),
      remoteImageUrl: webImg.url,
    });
  }
  return results;
}

async function downloadAndVerifyImage(url, destFilePath) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`Image HTTP ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());

  const dims = getJpegDimensions(buffer);
  if (!dims) throw new Error('Not a valid JPEG');

  const aspectRatio = Number((dims.width / dims.height).toFixed(4));
  if (aspectRatio < 0.56 || aspectRatio > 1.92) {
    throw new Error(`Aspect ratio ${aspectRatio} outside gallery bounds`);
  }

  fs.writeFileSync(destFilePath, buffer);
  return { width: dims.width, height: dims.height, aspectRatio };
}

function buildCsvContent(records) {
  const headers = [
    'id',
    'gallery_number',
    'movement',
    'wall_number',
    'wall_position',
    'title',
    'artist',
    'year',
    'subject',
    'palette_family',
    'y_depth',
    'medium',
    'museum',
    'accession_number',
    'license',
    'aspect_ratio',
    'width_px',
    'height_px',
    'image_path',
    'source_url',
  ];

  const slotLabels = ['Left', 'Center (Anchor)', 'Right'];

  const rows = records.map((r) => {
    const wallNumber = Math.floor(r.indexInRoom / 3) + 1;
    const wallPosition = slotLabels[r.indexInRoom % 3] || 'Center';
    return [
      r.id,
      r.roomIndex + 1,
      r.movement,
      wallNumber,
      wallPosition,
      r.title,
      r.artist,
      r.year,
      r.subject,
      r.paletteFamily,
      r.yDepth,
      r.medium,
      r.museum,
      r.accessionNumber,
      r.license,
      r.aspectRatio,
      r.pixelWidth,
      r.pixelHeight,
      r.imageUrl,
      r.sourceUrl,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return `\uFEFF${headers.join(',')}\n${rows.join('\n')}\n`;
}

async function main() {
  fs.mkdirSync(PUBLIC_ART_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(OUTPUT_TS_PATH), { recursive: true });

  for (const existing of fs.readdirSync(PUBLIC_ART_DIR)) {
    if (existing.endsWith('.jpg')) {
      fs.unlinkSync(path.join(PUBLIC_ART_DIR, existing));
    }
  }

  const roomBuckets = [[], [], []];
  const seenTitles = new Set();

  for (const pool of GALLERY_POOLS) {
    console.log(`\n=== Fetching Gallery 0${pool.roomIndex + 1}: ${pool.movement} (18 Works) ===`);
    const bucket = roomBuckets[pool.roomIndex];

    for (let qIdx = 0; qIdx < pool.queries.length; qIdx++) {
      if (bucket.length >= 18) break;
      const q = pool.queries[qIdx];

      const candidates = [];
      try {
        candidates.push(...(await searchArticBatch(pool, q, qIdx)));
      } catch {
        // Ignore transient search error
      }
      if (bucket.length + candidates.length < 18) {
        try {
          candidates.push(...(await searchClevelandBatch(pool, q, qIdx)));
        } catch {
          // Ignore transient search error
        }
      }

      for (const cand of candidates) {
        if (bucket.length >= 18) break;
        if (!isSafeClothedWork(cand.title, cand.medium)) continue;

        const dedupeKey = `${cand.title.toLowerCase().slice(0, 28)}::${cand.artist.toLowerCase()}`;
        if (seenTitles.has(dedupeKey)) continue;

        const tmpPath = path.join(PUBLIC_ART_DIR, `tmp-${Date.now()}-${Math.random()}.jpg`);
        try {
          const dims = await downloadAndVerifyImage(cand.remoteImageUrl, tmpPath);
          seenTitles.add(dedupeKey);

          bucket.push({
            ...cand,
            roomIndex: pool.roomIndex,
            tmpPath,
            aspectRatio: dims.aspectRatio,
            pixelWidth: dims.width,
            pixelHeight: dims.height,
          });
          console.log(
            `  [G0${pool.roomIndex + 1} ${bucket.length}/18] "${cand.title}" — ${cand.artist} (${cand.year}) | ${cand.paletteFamily} | Y:${cand.yDepth}`
          );
        } catch {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        }
      }
    }
  }

  const finalWorks = [];
  for (let r = 0; r < 3; r++) {
    const bucket = roomBuckets[r].slice(0, 18);
    bucket.forEach((item, idxInRoom) => {
      const globalIdx = finalWorks.length;
      const fileIndex = String(globalIdx + 1).padStart(2, '0');
      const fileName = `work-${fileIndex}.jpg`;
      const finalPath = path.join(PUBLIC_ART_DIR, fileName);

      fs.renameSync(item.tmpPath, finalPath);

      finalWorks.push({
        id: `work-${fileIndex}`,
        globalIndex: globalIdx,
        roomIndex: r,
        indexInRoom: idxInRoom,
        title: item.title,
        artist: item.artist,
        year: item.year,
        movement: item.movement,
        subject: item.subject,
        paletteFamily: item.paletteFamily,
        yDepth: item.yDepth,
        medium: item.medium,
        museum: item.museum,
        accessionNumber: item.accessionNumber,
        creditLine: item.license,
        license: item.license,
        sourceUrl: item.sourceUrl,
        imageUrl: `/artworks/${fileName}`,
        aspectRatio: item.aspectRatio,
        pixelWidth: item.pixelWidth,
        pixelHeight: item.pixelHeight,
      });
    });
  }

  fs.writeFileSync(OUTPUT_CSV_PATH, buildCsvContent(finalWorks), 'utf-8');

  const tsContent = `// Auto-generated by scripts/fetch-collection.mjs — verified CC0 Impressionism & Post-Impressionism works
export type SubjectCategory =
  | 'Water & Atmosphere'
  | 'Gardens & Fields'
  | 'Modern Paris & Stage'
  | 'Figures & Interiors';

export type PaletteFamily =
  | 'Cerulean & Mist'
  | 'Sunlit Ochre'
  | 'Emerald & Garden'
  | 'Coral & Rose';

export type YDepthLevel = 1 | 2 | 3 | 4 | 5;

export interface GeneratedWorkRecord {
  id: string;
  globalIndex: number;
  roomIndex: number;
  indexInRoom: number;
  title: string;
  artist: string;
  year: number;
  movement: string;
  subject: SubjectCategory;
  paletteFamily: PaletteFamily;
  yDepth: YDepthLevel;
  medium: string;
  museum: string;
  accessionNumber: string;
  creditLine: string;
  license: string;
  sourceUrl: string;
  imageUrl: string;
  aspectRatio: number;
  pixelWidth: number;
  pixelHeight: number;
}

export const GENERATED_WORKS: GeneratedWorkRecord[] = ${JSON.stringify(finalWorks, null, 2)};
`;
  fs.writeFileSync(OUTPUT_TS_PATH, tsContent, 'utf-8');
  console.log(`\nSaved ${finalWorks.length}/54 Impressionism & Post-Impressionism works to public/collection.csv`);
}

main().catch((err) => {
  console.error('Ingest failed:', err);
  process.exit(1);
});