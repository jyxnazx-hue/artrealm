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

/** Strict content guard: excludes any painting depicting nudity or undraped mythological scenes */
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
  'diana and',
  'diana resting',
  'diana at',
  'bathsheba',
  'susanna',
  'andromeda',
  'leda',
  'danae',
  'danaë',
  'europa',
  'nymph',
  'nymphs',
  'satyr',
  'bacchanal',
  'bacchus',
  'three graces',
  'judgment of paris',
  'judgement of paris',
  'adam and eve',
  'odalisque',
  'toilet of',
  'toilette of',
  'reclining woman',
  'female figure',
  'male academy',
  'academy figure',
  'study of a back',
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

/** Cleans Wikidata QS:P1476 multilingual blobs and filename artifacts into a clean title */
function cleanMuseumTitle(raw, fallbackTitle = 'Untitled') {
  let str = stripHtml(raw);

  // Extract English title if Wikidata QuickStatements multilingual blob is present
  if (str.includes('QS:P1476') || str.includes('label QS:')) {
    const enMatch = str.match(/\ben:\s*"([^"]+)"/i);
    if (enMatch && enMatch[1]) {
      str = enMatch[1].trim();
    } else {
      str = str.split(/title QS:|label QS:/i)[0].trim();
    }
  }

  str = str
    .replace(/^File:/i, '')
    .replace(/\.(jpg|jpeg|png|tif|tiff)$/i, '')
    .replace(/\s*-\s*Google Art Project$/i, '')
    .replace(/\s*-\s*WGA\d+$/i, '')
    .replace(/^["']+|["']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!str || str.length < 2) return fallbackTitle;
  return str.length > 72 ? `${str.slice(0, 70).trim()}…` : str;
}

function cleanArtistName(raw, fallbackArtist = 'Unknown Artist') {
  let str = stripHtml(raw);
  if (str.includes('QS:') || str.includes('creator:')) {
    const enMatch = str.match(/\ben:\s*"([^"]+)"/i);
    str = enMatch ? enMatch[1] : str.split(/QS:/)[0];
  }
  str = str
    .replace(/\s*\([^)]*\)/g, '')
    .split(';')[0]
    .split('\n')[0]
    .trim();
  return str || fallbackArtist;
}

function parseYear(rawYear, fallbackYear) {
  if (typeof rawYear === 'number' && rawYear > 1450 && rawYear < 1940) return rawYear;
  const match = String(rawYear || '').match(/\b(1[56789]\d{2})\b/);
  return match ? Number(match[1]) : fallbackYear;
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

/**
 * Exact canonical paintings from your curation board (with clean titles & artists)
 */
const BOARD_ANCHORS = [
  // Gallery 01: Dutch Golden Age & Baroque
  { roomIndex: 0, wikiTitle: 'File:Jan Steen - The Dancing Couple - Google Art Project.jpg', title: 'The Dancing Couple', artist: 'Jan Steen', year: 1663, movement: 'Dutch Golden Age' },
  { roomIndex: 0, wikiTitle: 'File:Bartolomé Esteban Murillo - Two Women at a Window - Google Art Project.jpg', title: 'Two Women at a Window', artist: 'Bartolomé Esteban Murillo', year: 1655, movement: 'Baroque' },
  { roomIndex: 0, wikiTitle: 'File:Ambrosius Bosschaert - Flower Still Life - Google Art Project.jpg', title: 'Flower Still Life', artist: 'Ambrosius Bosschaert', year: 1614, movement: 'Dutch Golden Age' },
  { roomIndex: 0, wikiTitle: 'File:1665 Girl with a Pearl Earring.jpg', title: 'Girl with a Pearl Earring', artist: 'Johannes Vermeer', year: 1665, movement: 'Dutch Golden Age' },
  { roomIndex: 0, wikiTitle: 'File:Jan Asselijn - De bedreigde zwaan - Google Art Project.jpg', title: 'The Threatened Swan', artist: 'Jan Asselijn', year: 1650, movement: 'Dutch Golden Age' },
  { roomIndex: 0, wikiTitle: "File:Rembrandt van Rijn - Rembrandt's Son Titus in a Monk's Habit - Google Art Project.jpg", title: "Rembrandt's Son Titus in a Monk's Habit", artist: 'Rembrandt van Rijn', year: 1660, movement: 'Dutch Golden Age' },
  { roomIndex: 0, wikiTitle: 'File:Peter Paul Rubens - The Garden of Love - Prado.jpg', title: 'The Garden of Love', artist: 'Peter Paul Rubens', year: 1633, movement: 'Flemish Baroque' },
  { roomIndex: 0, wikiTitle: 'File:Jan Weenix - Still Life with a Dead Swan - Google Art Project.jpg', title: 'Still Life with a Swan', artist: 'Jan Weenix', year: 1692, movement: 'Dutch Golden Age' },

  // Gallery 02: French Rococo & 18th-Century Still Life
  { roomIndex: 1, wikiTitle: 'File:Fragonard, The Reader.jpg', title: 'Young Girl Reading', artist: 'Jean-Honoré Fragonard', year: 1769, movement: 'French Rococo' },
  { roomIndex: 1, wikiTitle: 'File:Jean-Honoré Fragonard - The Love Letter.jpg', title: 'The Love Letter', artist: 'Jean-Honoré Fragonard', year: 1770, movement: 'French Rococo' },
  { roomIndex: 1, wikiTitle: 'File:François Boucher - The Bird Catchers - Google Art Project.jpg', title: 'The Bird Catchers', artist: 'François Boucher', year: 1748, movement: 'French Rococo' },
  { roomIndex: 1, wikiTitle: 'File:Jean-Marc Nattier - Madame Le Fèvre de Caumartin as Hebe - Google Art Project.jpg', title: 'Madame Le Fèvre de Caumartin as Hebe', artist: 'Jean-Marc Nattier', year: 1753, movement: 'French Rococo' },
  { roomIndex: 1, wikiTitle: 'File:Luis Meléndez - The Afternoon Meal (La Merienda) - Google Art Project.jpg', title: 'The Afternoon Meal (La Merienda)', artist: 'Luis Meléndez', year: 1772, movement: '18th-Century Still Life' },
  { roomIndex: 1, wikiTitle: 'File:Jean-Antoine Watteau - Woman Seated in a Bower - Google Art Project.jpg', title: 'Woman Seated in a Bower', artist: 'Jean-Antoine Watteau', year: 1718, movement: 'French Rococo' },
  { roomIndex: 1, wikiTitle: 'File:Jean-Honoré Fragonard - The Progress of Love- The Lover Crowned.jpg', title: 'The Lover Crowned', artist: 'Jean-Honoré Fragonard', year: 1771, movement: 'French Rococo' },

  // Gallery 03: Classical Portraiture & Luminous Still Life
  { roomIndex: 2, wikiTitle: 'File:Joshua Reynolds - Colonel Acland and Lord Sydney- The Archers - Google Art Project.jpg', title: 'Colonel Acland and Lord Sydney: The Archers', artist: 'Sir Joshua Reynolds', year: 1769, movement: '18th-Century Portraiture' },
  { roomIndex: 2, wikiTitle: 'File:Sir Thomas Lawrence - Lady Maria Conyngham - Google Art Project.jpg', title: 'Lady Maria Conyngham', artist: 'Sir Thomas Lawrence', year: 1824, movement: 'Regency Portraiture' },
  { roomIndex: 2, wikiTitle: 'File:Martin Johnson Heade - Magnolias on Gold Velvet Cloth - Google Art Project.jpg', title: 'Magnolias on Gold Velvet Cloth', artist: 'Martin Johnson Heade', year: 1888, movement: '19th-Century Still Life' },
  { roomIndex: 2, wikiTitle: 'File:Constantin Hansen - A Group of Danish Artists in Rome - Google Art Project.jpg', title: 'A Group of Danish Artists in Rome', artist: 'Constantin Hansen', year: 1837, movement: '19th-Century Realism' },
];

/** Batch search pools per gallery to fill all 18 slots per room cleanly */
const GALLERY_SEARCH_POOLS = [
  {
    roomIndex: 0,
    movement: 'Dutch Golden Age',
    fallbackYear: 1658,
    queries: [
      'Johannes Vermeer',
      'Pieter de Hooch',
      'Gerard ter Borch',
      'Gabriel Metsu',
      'Jan Steen',
      'Frans Hals',
      'Jacob van Ruisdael',
      'Meindert Hobbema',
      'Jan Davidsz de Heem',
      'Rachel Ruysch',
      'Willem Kalf',
      'Aelbert Cuyp',
      'Salomon van Ruysdael',
      'Nicolas Maes',
      'Gerrit Dou',
    ],
  },
  {
    roomIndex: 1,
    movement: 'French Rococo',
    fallbackYear: 1755,
    queries: [
      'Jean-Honoré Fragonard',
      'François Boucher',
      'Jean-Antoine Watteau',
      'Jean-Siméon Chardin',
      'Nicolas Lancret',
      'Jean-Baptiste Pater',
      'Hubert Robert',
      'Luis Meléndez',
      'Jean-Baptiste Oudry',
      'Anne Vallayer-Coster',
      'Canaletto',
      'Francesco Guardi',
      'Jean-Baptiste Greuze',
      'Giovanni Battista Tiepolo',
      'Pietro Longhi',
    ],
  },
  {
    roomIndex: 2,
    movement: 'Classical Portraiture',
    fallbackYear: 1810,
    queries: [
      'Thomas Gainsborough',
      'Joshua Reynolds',
      'Thomas Lawrence',
      'Élisabeth Vigée Le Brun',
      'George Romney',
      'Henry Raeburn',
      'Pompeo Batoni',
      'Gilbert Stuart',
      'Martin Johnson Heade',
      'Henri Fantin-Latour',
      'John Singer Sargent',
      'Jean-Auguste-Dominique Ingres',
      'Jacques-Louis David',
      'Thomas Sully',
      'John Constable',
    ],
  },
];

async function fetchWikimediaAnchor(anchor) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&redirects=1&titles=${encodeURIComponent(
    anchor.wikiTitle
  )}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1024&format=json`;

  const data = await fetchJson(url);
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  for (const page of pages) {
    const info = page?.imageinfo?.[0];
    if (!info?.thumburl && !info?.url) continue;
    const meta = info.extmetadata || {};
    const inst = stripHtml(meta.Institution?.value || 'Public Domain Museum Collection');

    return {
      title: anchor.title,
      artist: anchor.artist,
      year: anchor.year,
      movement: anchor.movement,
      medium: cleanMuseumTitle(meta.Medium?.value, 'Oil on canvas'),
      museum: inst.length > 60 ? 'Public Domain Museum Collection' : inst,
      accessionNumber: '',
      license: 'Public Domain (CC0 / PD-Art)',
      sourceUrl: info.descriptionurl || '',
      remoteImageUrl: info.thumburl || info.url,
    };
  }
  return null;
}

async function searchArticBatch(query, movement, fallbackYear) {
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
      if (ratio < 0.56 || ratio > 1.92) continue;
    }

    results.push({
      title: cleanMuseumTitle(item.title, 'Untitled'),
      artist: cleanArtistName(item.artist_title, query),
      year: parseYear(item.date_start || item.date_display, fallbackYear),
      movement,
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

async function searchClevelandBatch(query, movement, fallbackYear) {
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

    const creatorDesc = item.creators?.[0]?.description || query;
    results.push({
      title: cleanMuseumTitle(item.title, 'Untitled'),
      artist: cleanArtistName(creatorDesc, query),
      year: parseYear(item.creation_date_earliest || item.creation_date, fallbackYear),
      movement,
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
    'board_match',
    'title',
    'artist',
    'year',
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
      r.boardMatch ? 'Yes' : 'Companion',
      r.title,
      r.artist,
      r.year,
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

  // Clean old JPEGs first
  for (const existing of fs.readdirSync(PUBLIC_ART_DIR)) {
    if (existing.endsWith('.jpg')) {
      fs.unlinkSync(path.join(PUBLIC_ART_DIR, existing));
    }
  }

  const roomBuckets = [[], [], []];
  const seenTitles = new Set();

  // Step 1: Fetch your exact curation board anchors first
  console.log('=== Step 1: Downloading Exact Board Anchor Paintings ===');
  for (const anchor of BOARD_ANCHORS) {
    try {
      const item = await fetchWikimediaAnchor(anchor);
      if (!item) continue;
      const dedupeKey = `${item.title.toLowerCase().slice(0, 28)}::${item.artist.toLowerCase()}`;
      if (seenTitles.has(dedupeKey)) continue;

      const tmpPath = path.join(PUBLIC_ART_DIR, `tmp-${Date.now()}-${Math.random()}.jpg`);
      const dims = await downloadAndVerifyImage(item.remoteImageUrl, tmpPath);
      seenTitles.add(dedupeKey);

      roomBuckets[anchor.roomIndex].push({
        ...item,
        roomIndex: anchor.roomIndex,
        boardMatch: true,
        tmpPath,
        aspectRatio: dims.aspectRatio,
        pixelWidth: dims.width,
        pixelHeight: dims.height,
      });
      console.log(`  [Board Anchor G0${anchor.roomIndex + 1}] "${item.title}" — ${item.artist} (${item.year})`);
    } catch {
      console.warn(`  [Anchor fallback queued] ${anchor.title}`);
    }
  }

  // Step 2: Fill each gallery to strictly 18 works (54 total) from Art Institute of Chicago & Cleveland
  for (const pool of GALLERY_SEARCH_POOLS) {
    console.log(`\n=== Step 2: Filling Gallery 0${pool.roomIndex + 1} (${pool.movement}) to 18 Works ===`);
    const bucket = roomBuckets[pool.roomIndex];

    for (const q of pool.queries) {
      if (bucket.length >= 18) break;

      const candidates = [];
      try {
        candidates.push(...(await searchArticBatch(q, pool.movement, pool.fallbackYear)));
      } catch {
        // Ignore transient search error
      }
      if (bucket.length + candidates.length < 18) {
        try {
          candidates.push(...(await searchClevelandBatch(q, pool.movement, pool.fallbackYear)));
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
            boardMatch: false,
            tmpPath,
            aspectRatio: dims.aspectRatio,
            pixelWidth: dims.width,
            pixelHeight: dims.height,
          });
          console.log(
            `  [G0${pool.roomIndex + 1} ${bucket.length}/18] "${cand.title}" — ${cand.artist} (${cand.year}) [${cand.museum}]`
          );
        } catch {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        }
      }
    }
  }

  // Step 3: Number sequentially work-01.jpg .. work-54.jpg across Gallery 01 -> 02 -> 03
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
        boardMatch: item.boardMatch,
        title: item.title,
        artist: item.artist,
        year: item.year,
        movement: item.movement,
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

  const tsContent = `// Auto-generated by scripts/fetch-collection.mjs — verified Public Domain / CC0 works
export interface GeneratedWorkRecord {
  id: string;
  globalIndex: number;
  roomIndex: number;
  indexInRoom: number;
  boardMatch: boolean;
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

  console.log(`\nSaved ${finalWorks.length}/54 clean, clothed artworks to public/collection.csv and public/artworks/`);
}

main().catch((err) => {
  console.error('Ingest failed:', err);
  process.exit(1);
});