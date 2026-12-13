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

const USER_AGENT = 'ArtRealmVirtualMuseum/1.0 (Portfolio Open Access Ingest)';

const GALLERY_PLANS = [
  {
    roomIndex: 0,
    galleryName: 'Gallery 01 · Early Impressionism — Plein Air & Paris',
    movement: 'Early Impressionism',
    fallbackYear: 1874,
    targetCount: 36,
    clevelandQueries: [
      'Claude Monet',
      'Eugene Boudin',
      'Alfred Sisley',
      'Camille Pissarro',
      'Edouard Manet',
      'Berthe Morisot',
      'Johan Barthold Jongkind',
      'Gustave Courbet',
      'Jean-Baptiste-Camille Corot',
    ],
    metQueries: [
      { q: 'Claude Monet', dateBegin: 1860, dateEnd: 1879 },
      { q: 'Eugene Boudin', dateBegin: 1858, dateEnd: 1885 },
      { q: 'Alfred Sisley', dateBegin: 1865, dateEnd: 1885 },
      { q: 'Camille Pissarro', dateBegin: 1865, dateEnd: 1882 },
      { q: 'Edouard Manet', dateBegin: 1860, dateEnd: 1883 },
      { q: 'Berthe Morisot', dateBegin: 1865, dateEnd: 1885 },
    ],
  },
  {
    roomIndex: 1,
    galleryName: 'Gallery 02 · High Impressionism — Light & Gardens',
    movement: 'High Impressionism',
    fallbackYear: 1888,
    targetCount: 36,
    clevelandQueries: [
      'Pierre-Auguste Renoir',
      'Edgar Degas',
      'Mary Cassatt',
      'Gustave Caillebotte',
      'Childe Hassam',
      'John Singer Sargent',
      'Claude Monet',
      'Camille Pissarro',
    ],
    metQueries: [
      { q: 'Pierre-Auguste Renoir', dateBegin: 1874, dateEnd: 1910 },
      { q: 'Edgar Degas', dateBegin: 1872, dateEnd: 1905 },
      { q: 'Mary Cassatt', dateBegin: 1875, dateEnd: 1910 },
      { q: 'Childe Hassam', dateBegin: 1885, dateEnd: 1915 },
      { q: 'John Singer Sargent', dateBegin: 1878, dateEnd: 1910 },
      { q: 'Claude Monet', dateBegin: 1880, dateEnd: 1915 },
    ],
  },
  {
    roomIndex: 2,
    galleryName: 'Gallery 03 · Post-Impressionism — Color & Impasto',
    movement: 'Post-Impressionism',
    fallbackYear: 1892,
    targetCount: 36,
    clevelandQueries: [
      'Vincent van Gogh',
      'Paul Cezanne',
      'Georges Seurat',
      'Paul Gauguin',
      'Henri de Toulouse-Lautrec',
      'Odilon Redon',
      'Paul Signac',
      'Edouard Vuillard',
      'Pierre Bonnard',
    ],
    metQueries: [
      { q: 'Vincent van Gogh', dateBegin: 1885, dateEnd: 1890 },
      { q: 'Paul Cezanne', dateBegin: 1875, dateEnd: 1906 },
      { q: 'Georges Seurat', dateBegin: 1880, dateEnd: 1891 },
      { q: 'Paul Gauguin', dateBegin: 1885, dateEnd: 1903 },
      { q: 'Henri de Toulouse-Lautrec', dateBegin: 1885, dateEnd: 1901 },
      { q: 'Odilon Redon', dateBegin: 1885, dateEnd: 1914 },
      { q: 'Edouard Vuillard', dateBegin: 1890, dateEnd: 1915 },
    ],
  },
];

function getImageDimensions(buffer) {
  // JPEG SOF0/SOF1/SOF2
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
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
  }
  // PNG IHDR
  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width > 0 && height > 0) return { width, height };
  }
  return null;
}

function cleanArtistName(raw) {
  if (!raw) return 'Unknown Artist';
  return raw
    .replace(/\s*\([^)]*\)/g, '')
    .split(';')[0]
    .trim();
}

function parseYear(rawYear, fallbackYear) {
  if (typeof rawYear === 'number' && rawYear > 1500 && rawYear < 1950) return rawYear;
  const match = String(rawYear || '').match(/\b(1[6789]\d{2})\b/);
  return match ? Number(match[1]) : fallbackYear;
}

function classifyMetadata(title, artist, idx) {
  const t = `${title} ${artist}`.toLowerCase();

  let subject = 'Gardens & Fields';
  if (/(river|seine|sea|harbor|harbour|boat|water|bridge|coast|beach|marly|argenteuil|havre|venice|port|lily|lilies|wave|snow|fog|mist)/.test(t)) {
    subject = 'Water & Rivers';
  } else if (/(paris|street|boulevard|station|theatre|theater|dance|ballet|opera|cafe|cabaret|circus|race|jatte|moulin)/.test(t)) {
    subject = 'Modern Paris & Theatre';
  } else if (/(portrait|woman|girl|lady|man|self|sister|mother|child|bather|bedroom|interior|head|young)/.test(t)) {
    subject = 'Figures & Intimacy';
  }

  const palettes = ['Cool Mist', 'Sunlit Ochre', 'Warm Rose', 'Verdant Green'];
  let paletteFamily = palettes[idx % palettes.length];
  if (/(fog|mist|snow|winter|rain|sea|harbor|blue|night|starry)/.test(t)) {
    paletteFamily = 'Cool Mist';
  } else if (/(sun|wheat|haystack|harvest|autumn|ochre|yellow|gold|afternoon)/.test(t)) {
    paletteFamily = 'Sunlit Ochre';
  } else if (/(rose|pink|sister|dancer|ballet|woman|girl|sunset|peach)/.test(t)) {
    paletteFamily = 'Warm Rose';
  } else if (/(garden|tree|wood|forest|meadow|field|lilies|olive|cypress|orchard)/.test(t)) {
    paletteFamily = 'Verdant Green';
  }

  const yDepth = ((idx * 7 + title.length) % 5) + 1;
  return { subject, paletteFamily, yDepth };
}

function escapeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function searchCleveland(query, movement, fallbackYear) {
  const url = `https://openaccess-api.clevelandart.org/api/artworks/?q=${encodeURIComponent(
    query
  )}&cc0=1&has_image=1&type=Painting&limit=25`;
  const data = await fetchJson(url);
  const items = Array.isArray(data?.data) ? data.data : [];
  const results = [];

  for (const item of items) {
    if (item.share_license_status !== 'CC0') continue;
    const webImg = item.images?.web;
    if (!webImg?.url) continue;

    const w = Number(webImg.width) || 0;
    const h = Number(webImg.height) || 0;
    if (w > 0 && h > 0) {
      const ratio = w / h;
      if (ratio < 0.60 || ratio > 1.78) continue;
    }

    const creatorDesc = item.creators?.[0]?.description || query;
    results.push({
      sourceId: `cma-${item.id}`,
      title: String(item.title || 'Untitled').trim(),
      artist: cleanArtistName(creatorDesc),
      year: parseYear(item.creation_date_earliest || item.creation_date, fallbackYear),
      movement,
      medium: String(item.technique || 'Oil on canvas').trim(),
      museum: 'The Cleveland Museum of Art',
      accessionNumber: String(item.accession_number || ''),
      creditLine: String(item.creditline || 'CC0 Public Domain'),
      license: 'CC0 1.0 Public Domain',
      sourceUrl: String(item.url || ''),
      remoteImageUrl: webImg.url,
    });
  }
  return results;
}

async function searchMet(metQuery, movement, fallbackYear) {
  const searchUrl = `https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&isPublicDomain=true&medium=Paintings&dateBegin=${
    metQuery.dateBegin
  }&dateEnd=${metQuery.dateEnd}&q=${encodeURIComponent(metQuery.q)}`;
  const searchData = await fetchJson(searchUrl);
  const ids = Array.isArray(searchData?.objectIDs) ? searchData.objectIDs.slice(0, 22) : [];
  const results = [];

  for (const id of ids) {
    try {
      const obj = await fetchJson(
        `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`
      );
      if (!obj?.isPublicDomain) continue;
      const imgUrl = obj.primaryImageSmall || obj.primaryImage;
      if (!imgUrl) continue;

      results.push({
        sourceId: `met-${obj.objectID}`,
        title: String(obj.title || 'Untitled').trim(),
        artist: cleanArtistName(obj.artistDisplayName || metQuery.q),
        year: parseYear(obj.objectBeginDate || obj.objectDate, fallbackYear),
        movement,
        medium: String(obj.medium || 'Oil on canvas').trim(),
        museum: 'The Metropolitan Museum of Art',
        accessionNumber: String(obj.accessionNumber || ''),
        creditLine: String(obj.creditLine || 'Open Access CC0'),
        license: 'CC0 1.0 Public Domain',
        sourceUrl: String(obj.objectURL || ''),
        remoteImageUrl: imgUrl,
      });
    } catch {
      // Skip individual object errors
    }
  }
  return results;
}

async function downloadAndVerifyImage(url, destFilePath) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`Image HTTP ${res.status}`);
  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const dims = getImageDimensions(buffer);
  if (!dims || dims.width < 320 || dims.height < 320) {
    throw new Error('Invalid or low-res image');
  }

  const aspectRatio = Number((dims.width / dims.height).toFixed(4));
  if (aspectRatio < 0.60 || aspectRatio > 1.78) {
    throw new Error(`Aspect ratio ${aspectRatio} outside frame bounds`);
  }

  fs.writeFileSync(destFilePath, buffer);
  return { width: dims.width, height: dims.height, aspectRatio };
}

function buildCsvContent(records) {
  const headers = [
    'id',
    'keep_pick',
    'gallery_number',
    'gallery_name',
    'bay_number',
    'bay_slot',
    'title',
    'artist',
    'year',
    'movement',
    'subject',
    'palette_family',
    'y_depth',
    'medium',
    'museum',
    'accession_number',
    'aspect_ratio',
    'width_px',
    'height_px',
    'image_path',
    'source_url',
  ];

  const slotLabels = ['Left', 'Center', 'Right'];

  const rows = records.map((r) => {
    const bayNumber = Math.floor(r.indexInRoom / 3) + 1;
    const baySlot = slotLabels[r.indexInRoom % 3] || 'Center';
    return [
      r.id,
      '', // Blank column in CSV so you can mark "yes" / "top" when picking your favorites
      r.roomIndex + 1,
      r.galleryName,
      bayNumber,
      baySlot,
      r.title,
      r.artist,
      r.year,
      r.movement,
      r.subject,
      r.paletteFamily,
      r.yDepth,
      r.medium,
      r.museum,
      r.accessionNumber,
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

  const seenTitles = new Set();
  const finalWorks = [];
  let globalCounter = 0;

  for (const plan of GALLERY_PLANS) {
    console.log(`\n=== Curating ${plan.galleryName} (target: ${plan.targetCount}) ===`);
    const candidates = [];

    for (const q of plan.clevelandQueries) {
      if (candidates.length >= plan.targetCount * 3) break;
      try {
        const found = await searchCleveland(q, plan.movement, plan.fallbackYear);
        candidates.push(...found);
      } catch (err) {
        console.warn(`  [Cleveland skip] ${q}: ${err.message}`);
      }
    }

    if (candidates.length < plan.targetCount * 2) {
      for (const mq of plan.metQueries) {
        if (candidates.length >= plan.targetCount * 3) break;
        try {
          const found = await searchMet(mq, plan.movement, plan.fallbackYear);
          candidates.push(...found);
        } catch (err) {
          console.warn(`  [Met skip] ${mq.q}: ${err.message}`);
        }
      }
    }

    let collectedForRoom = 0;
    for (const cand of candidates) {
      if (collectedForRoom >= plan.targetCount) break;

      const dedupeKey = `${cand.title.toLowerCase().slice(0, 34)}::${cand.artist.toLowerCase()}`;
      if (seenTitles.has(dedupeKey)) continue;

      const fileIndex = String(globalCounter + 1).padStart(3, '0');
      const fileName = `work-${fileIndex}.jpg`;
      const destPath = path.join(PUBLIC_ART_DIR, fileName);

      try {
        const dims = await downloadAndVerifyImage(cand.remoteImageUrl, destPath);
        seenTitles.add(dedupeKey);
        const meta = classifyMetadata(cand.title, cand.artist, globalCounter);

        finalWorks.push({
          id: `work-${fileIndex}`,
          globalIndex: globalCounter,
          roomIndex: plan.roomIndex,
          galleryName: plan.galleryName,
          indexInRoom: collectedForRoom,
          title: cand.title,
          artist: cand.artist,
          year: cand.year,
          movement: cand.movement,
          subject: meta.subject,
          paletteFamily: meta.paletteFamily,
          yDepth: meta.yDepth,
          medium: cand.medium,
          museum: cand.museum,
          accessionNumber: cand.accessionNumber,
          creditLine: cand.creditLine,
          license: cand.license,
          sourceUrl: cand.sourceUrl,
          imageUrl: `/artworks/${fileName}`,
          aspectRatio: dims.aspectRatio,
          pixelWidth: dims.width,
          pixelHeight: dims.height,
        });

        globalCounter++;
        collectedForRoom++;
        console.log(
          `  [${globalCounter}/108] ${fileName} — "${cand.title}" (${cand.artist}, ${cand.year})`
        );
      } catch {
        if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
      }
    }
  }

  fs.writeFileSync(OUTPUT_CSV_PATH, buildCsvContent(finalWorks), 'utf-8');

  const tsContent = `// Auto-generated by scripts/fetch-collection.mjs — ${finalWorks.length} verified CC0 Public Domain works
export type SubjectCategory =
  | 'Water & Rivers'
  | 'Gardens & Fields'
  | 'Modern Paris & Theatre'
  | 'Figures & Intimacy';

export type PaletteFamily =
  | 'Cool Mist'
  | 'Sunlit Ochre'
  | 'Warm Rose'
  | 'Verdant Green';

export type YDepthLevel = 1 | 2 | 3 | 4 | 5;

export interface GeneratedWorkRecord {
  id: string;
  globalIndex: number;
  roomIndex: number;
  galleryName: string;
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

  console.log(`\nDone! Saved ${finalWorks.length} artworks:`);
  console.log(`  - Spreadsheet: public/collection.csv`);
  console.log(`  - Manifest:    data/generatedCollection.ts`);
  console.log(`  - Images:      public/artworks/work-001.jpg .. work-${String(finalWorks.length).padStart(3, '0')}.jpg`);
}

main().catch((err) => {
  console.error('Ingest failed:', err);
  process.exit(1);
});