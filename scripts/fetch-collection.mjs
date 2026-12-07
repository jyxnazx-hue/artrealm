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

const GALLERY_PLANS = [
  {
    roomIndex: 0,
    galleryName: 'Gallery 01 · French Rococo & Light',
    movement: 'Rococo',
    targetCount: 12,
    clevelandQueries: [
      'Francois Boucher',
      'Jean-Honore Fragonard',
      'Jean-Antoine Watteau',
      'Jean-Simeon Chardin',
      'Nicolas Lancret',
      'Hubert Robert',
      'Elisabeth Vigee Le Brun',
    ],
    metQueries: [
      { q: 'Francois Boucher', dateBegin: 1715, dateEnd: 1785 },
      { q: 'Jean-Honore Fragonard', dateBegin: 1730, dateEnd: 1795 },
      { q: 'Antoine Watteau', dateBegin: 1700, dateEnd: 1730 },
      { q: 'Jean-Simeon Chardin', dateBegin: 1720, dateEnd: 1780 },
    ],
  },
  {
    roomIndex: 1,
    galleryName: 'Gallery 02 · Early Impressionism & Plein Air',
    movement: 'Early Impressionism',
    targetCount: 12,
    clevelandQueries: [
      'Claude Monet',
      'Eugene Boudin',
      'Alfred Sisley',
      'Camille Pissarro',
      'Edouard Manet',
      'Berthe Morisot',
    ],
    metQueries: [
      { q: 'Claude Monet', dateBegin: 1862, dateEnd: 1879 },
      { q: 'Eugene Boudin', dateBegin: 1860, dateEnd: 1885 },
      { q: 'Alfred Sisley', dateBegin: 1865, dateEnd: 1885 },
      { q: 'Camille Pissarro', dateBegin: 1865, dateEnd: 1880 },
    ],
  },
  {
    roomIndex: 2,
    galleryName: 'Gallery 03 · Atmospheric Light & Modern Life',
    movement: 'High Impressionism',
    targetCount: 12,
    clevelandQueries: [
      'Pierre-Auguste Renoir',
      'Edgar Degas',
      'Mary Cassatt',
      'Gustave Caillebotte',
      'Paul Cezanne',
    ],
    metQueries: [
      { q: 'Pierre-Auguste Renoir', dateBegin: 1874, dateEnd: 1905 },
      { q: 'Edgar Degas', dateBegin: 1872, dateEnd: 1905 },
      { q: 'Mary Cassatt', dateBegin: 1875, dateEnd: 1905 },
      { q: 'Claude Monet', dateBegin: 1880, dateEnd: 1910 },
    ],
  },
];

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
  )}&cc0=1&has_image=1&type=Painting&limit=15`;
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
      if (ratio < 0.62 || ratio > 1.75) continue;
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
  const ids = Array.isArray(searchData?.objectIDs) ? searchData.objectIDs.slice(0, 14) : [];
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

  const dims = getJpegDimensions(buffer);
  if (!dims) throw new Error('Not a valid JPEG');

  const aspectRatio = Number((dims.width / dims.height).toFixed(4));
  if (aspectRatio < 0.62 || aspectRatio > 1.75) {
    throw new Error(`Aspect ratio ${aspectRatio} outside gallery frame range`);
  }

  fs.writeFileSync(destFilePath, buffer);
  return { width: dims.width, height: dims.height, aspectRatio };
}

function buildCsvContent(records) {
  const headers = [
    'id',
    'gallery_number',
    'gallery_name',
    'wall_number',
    'wall_position',
    'title',
    'artist',
    'year',
    'movement',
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
      r.galleryName,
      wallNumber,
      wallPosition,
      r.title,
      r.artist,
      r.year,
      r.movement,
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

  // Prepend UTF-8 BOM (\uFEFF) so Excel renders accented French characters cleanly
  return `\uFEFF${headers.join(',')}\n${rows.join('\n')}\n`;
}

async function main() {
  fs.mkdirSync(PUBLIC_ART_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(OUTPUT_TS_PATH), { recursive: true });

  const seenTitles = new Set();
  const finalWorks = [];
  let globalCounter = 0;

  for (const plan of GALLERY_PLANS) {
    console.log(`\n=== Curating ${plan.galleryName} ===`);
    const candidates = [];
    const fallbackYear = plan.roomIndex === 0 ? 1755 : plan.roomIndex === 1 ? 1874 : 1888;

    for (const q of plan.clevelandQueries) {
      if (candidates.length >= plan.targetCount * 3) break;
      try {
        const found = await searchCleveland(q, plan.movement, fallbackYear);
        candidates.push(...found);
      } catch (err) {
        console.warn(`  [Cleveland skip] ${q}: ${err.message}`);
      }
    }

    if (candidates.length < plan.targetCount * 2) {
      for (const mq of plan.metQueries) {
        if (candidates.length >= plan.targetCount * 3) break;
        try {
          const found = await searchMet(mq, plan.movement, fallbackYear);
          candidates.push(...found);
        } catch (err) {
          console.warn(`  [Met skip] ${mq.q}: ${err.message}`);
        }
      }
    }

    let collectedForRoom = 0;
    for (const cand of candidates) {
      if (collectedForRoom >= plan.targetCount) break;

      const dedupeKey = `${cand.title.toLowerCase().slice(0, 32)}::${cand.artist.toLowerCase()}`;
      if (seenTitles.has(dedupeKey)) continue;

      const fileIndex = String(globalCounter + 1).padStart(2, '0');
      const fileName = `work-${fileIndex}.jpg`;
      const destPath = path.join(PUBLIC_ART_DIR, fileName);

      try {
        const dims = await downloadAndVerifyImage(cand.remoteImageUrl, destPath);
        seenTitles.add(dedupeKey);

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
          `  [${globalCounter}/36] ${fileName} — "${cand.title}" (${cand.artist}, ${cand.year}) [${cand.museum}]`
        );
      } catch {
        if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
      }
    }
  }

  // 1. Write public/collection.csv
  fs.writeFileSync(OUTPUT_CSV_PATH, buildCsvContent(finalWorks), 'utf-8');

  // 2. Write data/generatedCollection.ts
  const tsContent = `// Auto-generated by scripts/fetch-collection.mjs — verified CC0 Public Domain works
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

  // Print clean console table for quick verification
  console.table(
    finalWorks.map((w) => ({
      ID: w.id,
      Gallery: `G0${w.roomIndex + 1}`,
      Wall: Math.floor(w.indexInRoom / 3) + 1,
      Title: w.title.slice(0, 34),
      Artist: w.artist,
      Year: w.year,
      Museum: w.museum.replace('The ', ''),
      License: 'CC0',
    }))
  );

  console.log(`\nSaved ${finalWorks.length} works to:`);
  console.log(`  - CSV Table:  public/collection.csv`);
  console.log(`  - TS Module:  data/generatedCollection.ts`);
  console.log(`  - JPEGs:      public/artworks/work-01.jpg .. work-36.jpg`);
}

main().catch((err) => {
  console.error('Ingest failed:', err);
  process.exit(1);
});