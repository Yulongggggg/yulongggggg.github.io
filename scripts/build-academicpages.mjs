// Alternative AcademicPages-style site (top navigation, profile sidebar, multiple pages).
// Builds into the folder given as the first argument (default dist-academicpages/); `npm run build` passes dist/. Publications come from site/publications.json;
// the other page text lives in themes/academicpages/pages/.
import { cp, mkdir, readFile, writeFile, rm, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const theme = path.join(root, 'themes/academicpages');
const out = path.resolve(root, process.argv[2] || 'dist-academicpages');
const origin = 'https://yulongggggg.github.io';
const read = file => readFile(path.join(theme, file), 'utf8');
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const papers = JSON.parse(await readFile(path.join(root, 'site/publications.json'), 'utf8'));
const byId = Object.fromEntries(papers.map(p => [p.id, p]));
const authorsHtml = p => escape(p.authors.replace(/\.$/, '')).replace('Yulong Liu', '<strong>Yulong Liu</strong>');
const linksHtml = links => links.map(l => `<a href="${escape(l.url)}">[${escape(l.label)}]</a>`).join(' ');

// Research page: projects grouped by primary focus.
const extraLinks = { belief: [{ label: 'Code', url: 'https://github.com/HaningZS/Bayesian-Belief-Tracking' }] };
const summaries = {
  bilayer: 'A physics-informed neural network surrogate for stress and displacement around pressurized cavities in homogeneous and bilayered elastic media. It combines the governing equations with finite-element data and runs up to 160 times faster than finite-element simulation.',
  microtunnelling: 'Harvester ants dig a narrow tunnel first and then widen it in several passes. This study tests whether such staged excavation helps microtunnelling. 2D finite-element simulations of 10 cm unsupported tunnels in moist sand, over 648 combinations of soil parameters and depth-to-diameter ratios (D/d), compare five-stage excavation with a single pass. Fractal dimensions and Minkowski functionals show that staged excavation produces more complex, fragmented plastic zones, while stress redistributes and arches around the tunnel face. Stresses from the simulations give the jacking force, face torque and energy needed to excavate the tunnel. In low-cohesion sand (c′ = 1 kPa), staged excavation reduces the excavation energy by 37% on average at D/d = 6 and by 53% at D/d = 10, with similar savings in jacking force (34% and 50%) and face torque (40% and 56%).',
  belief: 'Sequential Bayesian Belief Tracking updates, during generation, the probability that a long reasoning trace will end in a correct answer. Scalar scores mainly improve calibration, while structure-aware prefix signals are needed to improve ranking.',
};
const areas = [
  { id: 'geothermal', title: 'Neural Operators for Geothermal Energy and Multiphase Flow', projects: [['geouno', null], ['operator', 'geothermal-operator']] },
  { id: 'digital-twin', title: 'Digital Twins for Geothermal Reservoirs', direction: {
    figure: 'digital-twin-forecast',
    alt: 'Digital twin forecast compared with simulation',
  } },
  { id: 'rock-mechanics', title: 'Physics-Informed Neural Networks for Mechanical Problems', projects: [['pinn', 'pinn-cavity'], ['bilayer', null]] },
  { id: 'reliable-ai', title: 'Reliable AI for Scientific Computing', projects: [['intent', 'pde-refine'], ['belief', null]] },
  { id: 'geomechanics', title: 'Bio-Inspired Computational Mechanics', projects: [['microtunnelling', null]] },
];
// og-cover.jpg is the link-preview image (og:image in layout.html), which no src or href refers to.
const assets = new Set(['assets/pdf/Yulong_Liu_CV.pdf', 'assets/img/og-cover.jpg']);
// Projects that show several whole figures above the summary box, in rows; the figures in a row are
// scaled to the same height. width and height are the thumbnail's pixel size.
const galleries = {
  geouno: [
    [
      { figure: 'geouno-geothermal', width: 1100, height: 829, label: 'Method.', caption: 'The joint operator and its use for forecasting, well design and permeability inference (Fig. 1).' },
      { figure: 'geouno-forecast', width: 1100, height: 1094, label: 'Temperature forecasts.', caption: 'Ten-year temperature (cooling) forecasts compared with finite-element simulations, for scenarios from the 25th to the 90th error percentile of 532 test scenarios (Fig. 2).', alt: 'Cooling forecasts for four scenarios: permeability, finite-element ensemble mean, GeoUNO predictive mean, error and uncertainty maps, ten-year evolution of the median scenario, producer responses and thermal power' },
    ],
    [
      { figure: 'geouno-inverse', width: 1100, height: 916, label: 'Inverse problem.', caption: 'Permeability, temperature and pressure inferred from sparse monitoring data with MAP, ES-MDA and NUTS, compared with the finite-element truth (Fig. 5).', alt: 'Permeability inference for one reservoir: geologic and conditioned priors, MAP, ES-MDA and NUTS estimates of permeability, temperature and pressure compared with the finite-element truth, with error ratios, computation times and errors after one to four years of monitoring across 24 reservoirs' },
      { figure: 'geouno-co2', width: 1100, height: 1268, label: 'CO₂ storage.', caption: 'Gas saturation and pressure build-up for four test cases (Supplementary Fig. 12).', alt: 'CO₂ storage forecasts for four test cases: spatial inputs, active layers, and reference, GeoUNO and difference maps of gas saturation and pressure build-up' },
    ],
  ],
  microtunnelling: [
    [
      { figure: 'microtunnelling-ants', width: 1100, height: 712, label: 'Concept.', caption: 'Ants dig a narrow tunnel first, then widen it in several passes (Fig. 1).', alt: 'Schematic of sequential excavation by harvester ants: a narrow tunnel is dug first and then widened in several passes' },
      { figure: 'microtunnelling-plastic', width: 1100, height: 556, label: 'Simulation.', caption: 'Plastic zone after single-pass and staged excavation (Fig. 8).', alt: 'Contours of plastic shear strain around the tunnel: a smooth crescent-shaped plastic zone after single-pass excavation and a fragmented one after staged excavation' },
      { figure: 'microtunnelling-stress', width: 1100, height: 346, label: 'Stress redistribution.', caption: 'Radial stress at the tunnel face at the start of each of the five stages (Fig. 12).', alt: 'Five half-disc contour plots of radial stress at the tunnel face, one per excavation stage; the stress drops from about 15 kPa at stage 1 to near zero at stage 5' },
    ],
  ],
};
function galleryHtml(p, rows) {
  return rows.map(items => {
    const cols = items.map(f => `${(f.width / f.height).toFixed(3)}fr`).join(' ');
    const figures = items.map(f => {
      const full = `assets/img/research/${f.figure}.webp`;
      const thumb = `assets/img/research/${f.figure}-thumb.webp`;
      assets.add(full); assets.add(thumb);
      return `<figure><a class="project-figure" href="/${full}" data-figure aria-label="Enlarge figure: ${escape(f.label)} ${escape(f.caption)}"><img src="/${thumb}" alt="${escape(f.alt || p.alt)}" loading="lazy" width="${f.width}" height="${f.height}"></a><figcaption><strong>${escape(f.label)}</strong> ${escape(f.caption)}</figcaption></figure>`;
    }).join('');
    return `<div class="project-gallery" style="--cols: ${cols}">${figures}</div>`;
  }).join('\n  ');
}
// A research direction with no published paper yet: one figure on its own, without a title, description or results.
function directionHtml({ figure, alt }) {
  const full = `assets/img/research/${figure}.webp`;
  const thumb = `assets/img/research/${figure}-thumb.webp`;
  assets.add(full); assets.add(thumb);
  return `<article class="project">
  <a class="project-figure project-figure--solo" href="/${full}" data-figure aria-label="Enlarge figure"><img src="/${thumb}" alt="${escape(alt)}" loading="lazy"></a>
</article>`;
}
function projectHtml(id, figure) {
  const p = byId[id];
  if (!p) throw new Error(`Unknown paper id in research page: ${id}`);
  const summary = p.summary || summaries[id];
  if (!summary) throw new Error(`Missing research summary: ${id}`);
  const head = `<h3>${escape(p.title)}</h3>
  <p class="project-meta">${authorsHtml(p)}. <em>${escape(p.venue)}</em>.</p>`;
  const box = `<div class="project-box"><p>${escape(summary)}</p><div class="project-links">${linksHtml([...p.links, ...(extraLinks[id] || [])])}</div></div>`;
  if (galleries[id]) return `<article class="project">
  ${head}
  ${galleryHtml(p, galleries[id])}
  ${box}
</article>`;
  const full = figure ? `assets/img/research/${figure}.webp` : p.image;
  const thumb = figure ? `assets/img/research/${figure}-thumb.webp` : p.image;
  assets.add(full); assets.add(thumb);
  return `<article class="project">
  ${head}
  <div class="project-row">
    <a class="project-figure${figure ? '' : ' project-figure--page'}" href="/${full}" data-figure aria-label="Enlarge figure: ${escape(p.title)}"><img src="/${thumb}" alt="${escape(p.alt)}" loading="lazy"${figure ? '' : ` width="${p.imageWidth}" height="${p.imageHeight}"`}></a>
    ${box}
  </div>
</article>`;
}
const research = `<p>This page gives an overview of my research in scientific AI, computational geomechanics, and subsurface energy systems. Use the buttons below to jump to projects by their primary focus; select a figure to enlarge it.</p>
<nav class="section-nav" aria-label="Research sections">${areas.map(a => `<a href="#${a.id}">${escape(a.title)}</a>`).join('')}</nav>
${areas.map(a => `<h2 class="research-area" id="${a.id}">${escape(a.title)}</h2>\n${a.direction ? directionHtml(a.direction) : a.projects.map(([id, fig]) => projectHtml(id, fig)).join('\n<hr class="project-sep">\n')}`).join('\n')}`;

// Publications page.
const pubGroups = [['Refereed Journal Articles', 'journal'], ['Conference Proceedings', 'conference'], ['Preprints and Manuscripts', 'preprint']];
const publications = pubGroups.map(([title, category]) => {
  const rows = papers.filter(p => p.category === category);
  return `<h2 class="pub-heading">${title}</h2>
<ul class="archive-list">
${rows.map(p => `  <li>${authorsHtml(p)}. “${escape(p.title)}”. <em>${escape(p.venue)}</em>. <span class="pub-links">${linksHtml(p.links)}</span></li>`).join('\n')}
</ul>`;
}).join('\n');

// News: the home page shows every item in a scrollable box; /news/ lists them all.
const newsItems = (await read('pages/news-items.html')).trim().split('\n').filter(Boolean);
// Media: coverage of the research (university pages, news stories, Empire AI) from site/media.json, newest first.
// Each item has date (YYYY-MM), outlet, title and url, and optionally summary and image (a path under assets/).
// While the file is empty, the page shows only its heading.
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const media = JSON.parse(await readFile(path.join(root, 'site/media.json'), 'utf8'));
for (const m of media) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m.date) || !m.outlet || !m.title || !/^https:\/\//.test(m.url) || (m.image && !m.image.startsWith('assets/'))) {
    throw new Error(`Invalid item in site/media.json: ${JSON.stringify(m)}`);
  }
}
const mediaHtml = !media.length ? '' : `<ul class="media-list">
${[...media].sort((a, b) => b.date.localeCompare(a.date)).map(m => {
  const [year, month] = m.date.split('-');
  const image = m.image ? `<a class="media-thumb" href="${escape(m.url)}" tabindex="-1" aria-hidden="true"><img src="/${escape(m.image)}" alt="" loading="lazy"></a>` : '';
  const summary = m.summary ? `<p class="media-summary">${escape(m.summary)}</p>` : '';
  return `  <li class="media-item">${image}<div class="media-text"><p class="media-meta">${escape(m.outlet)} · ${months[month - 1]} ${year}</p><p class="media-title"><a href="${escape(m.url)}">${escape(m.title)}</a></p>${summary}</div></li>`;
}).join('\n')}
</ul>`;
const pages = [
  { route: '/', nav: null, title: "Yulong Liu's Homepage", heading: null, file: 'pages/home.html' },
  { route: '/research/', nav: 'Research', title: 'Research', heading: 'Research', html: research },
  { route: '/publications/', nav: 'Publications', title: 'Publications', heading: 'Publications', html: publications },
  { route: '/cv/', nav: 'CV', title: 'CV', heading: 'Curriculum Vitae', file: 'pages/cv.html' },
  { route: '/talks/', nav: 'Talks', title: 'Talks', heading: 'Talks and Presentations', file: 'pages/talks.html' },
  { route: '/awards/', nav: 'Awards & Service', title: 'Awards and Service', heading: 'Awards, Research Support, and Service', file: 'pages/awards.html' },
  { route: '/news/', nav: 'News', title: 'News', heading: 'News', file: 'pages/news.html' },
  { route: '/media/', nav: 'Media', title: 'Media', heading: 'In the Media', html: mediaHtml },
];
const layout = await read('layout.html');
// Phone navigation: each section is a tile with an icon above its label, and a Home tile is added so the
// eight tiles fill two rows. Larger screens keep the plain text links (the icons and Home tile are hidden there).
// Icons from Lucide (https://lucide.dev), ISC License: Copyright (c) for portions of Lucide are held by
// Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.
const navIcons = {
  '/': '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', // house
  '/research/': '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>', // flask-conical
  '/publications/': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>', // book-open
  '/cv/': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>', // file-text
  '/talks/': '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>', // presentation
  '/awards/': '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>', // award
  '/news/': '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>', // newspaper
  '/media/': '<rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/>', // tv
};
const navShort = { '/awards/': 'Awards' };
const navItem = (p, page, label) => {
  const text = navShort[p.route] ? `<span class="nav-long">${escape(label)}</span><span class="nav-short">${escape(navShort[p.route])}</span>` : `<span>${escape(label)}</span>`;
  return `<a href="${p.route}"${p === page ? ' aria-current="page"' : ''}><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">${navIcons[p.route]}</svg>${text}</a>`;
};
const versionOf = async file => createHash('sha256').update(await readFile(path.join(theme, file))).digest('hex').slice(0, 12);
const cssVersion = await versionOf('style.css');
const jsVersion = await versionOf('main.js');
const cvVersion = createHash('sha256').update(await readFile(path.join(root, 'assets/pdf/Yulong_Liu_CV.pdf'))).digest('hex').slice(0, 12);
// Images get a content version as well, so a changed figure is never served from a browser cache under its old URL.
const imageVersions = new Map();
async function versionImages(html) {
  for (const [, asset] of html.matchAll(/(?:src|href)="\/(assets\/img\/[^"?#]+)"/g)) {
    if (!imageVersions.has(asset)) imageVersions.set(asset, createHash('sha256').update(await readFile(path.join(root, asset))).digest('hex').slice(0, 12));
  }
  return html.replace(/((?:src|href)="\/)(assets\/img\/[^"?#]+)"/g, (_, attr, asset) => `${attr}${asset}?v=${imageVersions.get(asset)}"`);
}
const description = 'Yulong Liu, Ph.D. candidate at Cornell University: scientific AI, computational geomechanics, and subsurface energy systems.';

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const page of pages) {
  let content = page.html ?? await read(page.file);
  content = content.replace('{{RECENT_NEWS}}', newsItems.join('\n')).replace('{{ALL_NEWS}}', newsItems.join('\n'));
  const nav = [`        <li class="nav-home">${navItem(pages[0], page, 'Home')}</li>`, ...pages.filter(p => p.nav).map(p => `        <li>${navItem(p, page, p.nav)}</li>`)].join('\n');
  const html = await versionImages(layout
    .replaceAll('{{TITLE}}', escape(page.route === '/' ? page.title : `${page.title} · Yulong Liu`))
    .replaceAll('{{DESCRIPTION}}', escape(description))
    .replaceAll('{{PATH}}', page.route)
    .replace('{{NAV}}', nav)
    .replace('{{PAGE_TITLE}}', page.heading ? `      <h1 class="page__title">${escape(page.heading)}</h1>` : '')
    .replace('{{CONTENT}}', content)
    .replace('href="/style.css"', `href="/style.css?v=${cssVersion}"`)
    .replace('src="/main.js"', `src="/main.js?v=${jsVersion}"`)
    .replaceAll('/assets/pdf/Yulong_Liu_CV.pdf', `/assets/pdf/Yulong_Liu_CV.pdf?v=${cvVersion}`));
  for (const [, asset] of html.matchAll(/(?:src|href)="\/(assets\/[^"?#]+)/g)) assets.add(asset);
  const dir = path.join(out, page.route);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), html);
}

// Copy theme files and every referenced asset.
await cp(path.join(theme, 'style.css'), path.join(out, 'style.css'));
await cp(path.join(theme, 'main.js'), path.join(out, 'main.js'));
await cp(path.join(root, 'site/favicon.svg'), path.join(out, 'favicon.svg'));
for (const asset of assets) {
  await access(path.join(root, asset));
  await mkdir(path.dirname(path.join(out, asset)), { recursive: true });
  await cp(path.join(root, asset), path.join(out, asset));
}
for (const p of papers.filter(p => p.pdfFile)) {
  await mkdir(path.dirname(path.join(out, p.pdfFile)), { recursive: true });
  await cp(path.join(root, p.pdfFile), path.join(out, p.pdfFile));
}
// The CV used to be published as Yulong_CV2026_V2.pdf; keep that URL working for links already shared.
await cp(path.join(root, 'assets/pdf/Yulong_Liu_CV.pdf'), path.join(out, 'assets/pdf/Yulong_CV2026_V2.pdf'));
await writeFile(path.join(out, '.nojekyll'), '');
await writeFile(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(p => `<url><loc>${origin}${p.route}</loc></url>`).join('')}</urlset>\n`);
// Paths from the earlier single-page site that have no page of their own here.
for (const [route, target] of Object.entries({ contact: '/', education: '/cv/' })) {
  await mkdir(path.join(out, route), { recursive: true });
  await writeFile(path.join(out, route, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${target}"><link rel="canonical" href="${origin}${target}"><title>Yulong Liu</title><p><a href="${target}">Continue to Yulong Liu’s homepage</a></p></html>\n`);
}
await writeFile(path.join(out, '404.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found · Yulong Liu</title><body style="font:18px/1.6 -apple-system,'Segoe UI',Roboto,Arial,sans-serif;max-width:650px;margin:15vh auto;padding:24px"><h1>Page not found</h1><p>This page may have moved.</p><a href="${origin}/">Return to Yulong Liu’s homepage →</a></body></html>\n`);
console.log(`Built ${pages.length} AcademicPages-style pages and ${assets.size} assets into ${out}`);
