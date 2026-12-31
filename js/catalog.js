// Category pages and search results. Category, genre and price are filtered by
// the API. Platform, stock and search are filtered here.

const PAGE_SIZE = 20;

const NO_FILTERS = {
    platforms: [], genres: [], min: "", max: "", inStock: false
};

const CATALOG_SORTS = {
    featured: (a, b) => b.featured - a.featured,
    up: (a, b) => a.price - b.price,
    down: (a, b) => b.price - a.price,
    old: (a, b) => a.age - b.age,
    az: (a, b) => a.name.localeCompare(b.name)
};

let catalog = null;

async function drawCatalog(section, choices) {
    const query = section === 'search' ? (choices.get('q') || "").trim() : "";
    const { label, categories, only } = SECTIONS[section] || SECTIONS.all;
    const title = query ? `“${query}”` : label;
    const root = startPage('catalog-page', title);
    const list = name => choices.get(name)?.split(',').filter(Boolean) || [];

    const page = {
        root,
        section,
        query,
        title,
        filters: {
            platforms: list('platform'),
            genres: list('genre'),
            min: cleanPrice(choices.get('min') || ""),
            max: cleanPrice(choices.get('max') || ""),
            inStock: choices.has('stock')
        },
        sort: CATALOG_SORTS[choices.get('sort')]
            ? choices.get('sort')
            : 'featured',
        shown: history.state?.shown || PAGE_SIZE
    };

    catalog = page;

    const search = document.getElementById('store-search');

    if (search) search.value = query;

    const loading = await templateBuilder.render('catalog-loading', {
        title, cards: Array(10).fill({})
    }, ['skeletons']);

    const timer = showLoadingSoon(root, loading);

    try {
        const [store, html] = await Promise.all([
            productService.getStore(),
            templateBuilder.load('catalog')
        ]);

        if (!root.isConnected) return;

        page.categoryIds = store.categories
            .filter(category => categories.includes(category.name))
            .map(category => category.categoryId);

        // The browser's own part of the filtering: search words and retro.
        page.belongs = product => (!only || only(product)) &&
            (!query || searchProducts([product], query).length > 0);

        // Everything on this page before any filter, to count the choices.
        page.products = store.products.filter(product =>
            (categories.length === 0 ||
                categories.includes(product.categoryName)) &&
            page.belongs(product)
        );

        root.innerHTML = Mustache.render(html, {
            // Each section has its own knight, apart from these two.
            knight: ['retro', 'all'].includes(section) ? 'games' : section,
            title,
            firstSort: query ? "Best match" : "Featured",
            genreLabel: page.products.every(product => product.isGame)
                ? "Genre" : "Type"
        });

        await updateCatalog();
    }
    catch (error) {
        console.error(error);

        if (root.isConnected) await showStoreOffline(root, title);
    }
    finally {
        clearTimeout(timer);
    }
}

// The page being looked at, choices included, for links back to it.
function catalogAddress({ section, query, filters, sort } = catalog) {
    return addressFor(section, {
        q: query,
        platform: filters.platforms,
        genre: filters.genres,
        min: filters.min,
        max: filters.max,
        stock: filters.inStock ? "in" : "",
        sort: sort === 'featured' ? "" : sort
    });
}

/* Filtering */

function cleanPrice(text) {
    return text.replace(/[^\d.]/g, '');
}

function readPrice(text) {
    const price = parseFloat(text);

    return Number.isNaN(price) ? null : price;
}

// Prices the wrong way round are ignored until they're fixed.
function priceRange() {
    const min = readPrice(catalog.filters.min);
    const max = readPrice(catalog.filters.max);
    const backwards = min !== null && max !== null && min > max;

    return backwards
        ? { min: null, max: null, backwards }
        : { min, max, backwards };
}

function matchesFilters(product, skip) {
    const { platforms, genres, inStock } = catalog.filters;
    const { min, max } = priceRange();

    return (skip === 'platforms' || platforms.length === 0 ||
            platforms.includes(product.platform)) &&
        (skip === 'genres' || genres.length === 0 ||
            genres.includes(product.subCategory)) &&
        (min === null || product.price >= min) &&
        (max === null || product.price <= max) &&
        (!inStock || !product.out);
}

// Choices for one filter, with how many products each would show.
function filterChoices(kind, field) {
    const chosen = catalog.filters[kind];

    const values = [...new Set([
        ...catalog.products.map(product => product[field]).filter(Boolean),
        ...chosen
    ])].sort((a, b) => kind === 'platforms'
        ? Object.keys(PLATFORMS).indexOf(b) - Object.keys(PLATFORMS).indexOf(a)
        : a.localeCompare(b)
    );

    return values.map(value => {
        const count = catalog.products.filter(product =>
            product[field] === value && matchesFilters(product, kind)
        ).length;

        const checked = chosen.includes(value);

        return { kind, value, count, checked, dim: count === 0 && !checked };
    });
}

function filterChips() {
    const { platforms, genres, inStock } = catalog.filters;
    const { min, max } = priceRange();

    return [
        ...platforms.map(value => ({ kind: 'platforms', value, label: value })),
        ...genres.map(value => ({ kind: 'genres', value, label: value })),
        ...(min !== null ? [{ kind: 'min', label: `From $${min}` }] : []),
        ...(max !== null ? [{ kind: 'max', label: `Up to $${max}` }] : []),
        ...(inStock ? [{ kind: 'inStock', label: "In stock" }] : [])
    ];
}

// Asks the API for the current category, genre and price, then applies the rest.
async function findProducts(page) {
    const { genres } = page.filters;
    const { min, max } = priceRange();

    const nothingToAsk = page.products.length === 0 ||
        (page.categoryIds.length === 0 && genres.length === 0 &&
            min === null && max === null);

    const found = nothingToAsk
        ? [...page.products]
        : (await productService.find({
            categoryIds: page.categoryIds, genres, min, max
        })).filter(page.belongs);

    return found.filter(product => matchesFilters(product));
}

async function updateCatalog() {
    const page = catalog;
    const { root } = page;
    const turn = page.turn = (page.turn || 0) + 1;
    const isCurrent = () =>
        page === catalog && root.isConnected && turn === page.turn;

    remember({ shown: page.shown }, catalogAddress(page));

    const [filters, chips] = await Promise.all([
        templateBuilder.load('catalog-filters'),
        templateBuilder.load('catalog-chips'),
        templateBuilder.load('catalog-results'),
        templateBuilder.load('product')
    ]);

    if (!isCurrent()) return;

    const find = name => root.querySelector(`[data-part="${name}"]`);

    drawFilters(page, find, filters, chips);

    let found;

    try {
        found = await findProducts(page);
    }
    catch (error) {
        console.error(error);

        if (!isCurrent()) return;

        find('total').textContent = "";
        return showStoreOffline(find('results'));
    }

    if (!isCurrent()) return;

    await drawResults(page, find, found);
}

function drawFilters(page, find, filters, chips) {
    find('sort').hidden = page.products.length === 0;
    find('sidebar').hidden = page.products.length === 0;
    find('sort').querySelector('select').value = page.sort;

    [['platforms', 'platform'], ['genres', 'subCategory']]
        .forEach(([kind, field]) => {
            const choices = filterChoices(kind, field);

            // One platform, as on PC, isn't a choice.
            find(kind).hidden =
                choices.length < 2 && page.filters[kind].length === 0;

            redraw(
                find(`${kind}-list`),
                Mustache.render(filters, { choices })
            );
        });

    const { backwards } = priceRange();

    find('price-error').hidden = !backwards;

    ['min', 'max'].forEach(name => {
        find(name).setAttribute('aria-invalid', String(backwards));

        if (find(name).value !== page.filters[name]) {
            find(name).value = page.filters[name];
        }
    });

    find('in-stock').checked = page.filters.inStock;

    const chosen = filterChips();

    find('chips').hidden = chosen.length === 0;
    find('chips').innerHTML = Mustache.render(chips, { chips: chosen });
}

async function drawResults(page, find, found) {
    find('total').textContent =
        found.length === 1 ? "1 product" : `${found.length} products`;

    if (page.products.length === 0) {
        const guess = page.query &&
            didYouMean(productService.store.products, page.query);

        return showMessage(find('results'), page.query ? {
            title: "We don’t have that one.",
            text: "Try the name of the game, the platform or a genre, like “Mario”, “N64” or “racing”.",
            didYouMean: guess &&
                { words: guess, address: addressFor('search', { q: guess }) },
            actions: [{ label: "See everything", address: "#/all" }]
        } : {
            title: "Nothing on this shelf yet.",
            text: "We haven’t stocked this part of the store. Have a look at the rest.",
            actions: [{ label: "See everything", address: "#/all" }]
        });
    }

    if (found.length === 0) {
        return showMessage(find('results'), {
            title: "Nothing fits all of that.",
            text: "We have products here, but none match every filter at once. Take one off and try again.",
            actions: [{ label: "Clear all", action: "clearFilters()" }]
        });
    }

    // Search results start with the closest names.
    if (page.query && page.sort === 'featured') {
        found = searchProducts(found, page.query);
    }
    else {
        found.sort(CATALOG_SORTS[page.sort]);
    }

    const left = found.length - page.shown;

    find('results').innerHTML = await templateBuilder.render('catalog-results', {
        products: found.slice(0, page.shown),
        hasMore: left > 0,
        next: Math.min(PAGE_SIZE, left),
        shown: page.shown,
        total: found.length
    }, ['product', 'buy']);

    updateBuyControls();
    pageReady();
}

function setFilters(changes) {
    catalog.filters = { ...catalog.filters, ...changes };
    catalog.shown = PAGE_SIZE;

    return updateCatalog();
}

function toggleFilter(kind, value, on) {
    const others = catalog.filters[kind].filter(item => item !== value);

    setFilters({ [kind]: on ? [...others, value] : others });
}

let priceTimer;

// Waits for a pause in typing, so the API isn't asked about every key.
function setPriceFilter(input) {
    const page = catalog;

    input.value = cleanPrice(input.value);
    page.filters = { ...page.filters, [input.dataset.part]: input.value };

    clearTimeout(priceTimer);

    priceTimer = setTimeout(() => {
        if (page === catalog && page.root.isConnected) setFilters({});
    }, 300);
}

function swapPrices() {
    const { min, max } = catalog.filters;

    setFilters({ min: max, max: min });
    catalog.root.querySelector('[data-part="min"]').focus();
}

async function removeFilter(chip) {
    const { kind, value } = chip.dataset;

    const empty = {
        platforms: () => catalog.filters.platforms.filter(v => v !== value),
        genres: () => catalog.filters.genres.filter(v => v !== value),
        inStock: () => false
    };

    await setFilters({ [kind]: empty[kind] ? empty[kind]() : "" });

    (catalog.root.querySelector('.chip') ||
        catalog.root.querySelector('h1'))?.focus({ preventScroll: true });
}

async function clearFilters() {
    await setFilters(NO_FILTERS);
    catalog.root.querySelector('h1')?.focus({ preventScroll: true });
}

function setSort(value) {
    catalog.sort = value;
    updateCatalog();
}

async function showMoreProducts() {
    const firstNew = catalog.shown;

    catalog.shown += PAGE_SIZE;
    await updateCatalog();

    catalog.root.querySelectorAll('.product-name a')[firstNew]
        ?.focus({ preventScroll: true });
}
