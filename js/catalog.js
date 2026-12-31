// The catalog: every product, one category, or search results, with filters.

const PAGE_SIZE = 12;

const NO_FILTERS = {
    consoles: [], genres: [], min: "", max: "", inStock: false
};

const CATALOG_SORTS = {
    up: (a, b) => a.price - b.price,
    down: (a, b) => b.price - a.price,
    old: (a, b) => (a.year || 9999) - (b.year || 9999),
    az: (a, b) => a.name.localeCompare(b.name)
};

let catalog = null;

async function loadCatalog(categoryId = 0, { query = "", madeFor = "" } = {}) {
    if (!canLeavePage(() => loadCatalog(categoryId, { query, madeFor }))) return;

    const root = startPage('catalog-page');

    const page = {
        root,
        categoryId,
        query,
        title: query ? `“${query}”` : "Everything",
        filters: { ...NO_FILTERS, consoles: madeFor ? [madeFor] : [] },
        sort: "featured",
        shown: PAGE_SIZE,
        products: []
    };

    catalog = page;

    showCategoryTabs(query ? null : categoryId);
    hideSuggestions();

    const search = document.getElementById('store-search');

    if (search) search.value = query;

    const loading = await templateBuilder.render('catalog-loading', {
        title: query ? page.title : tabLabel(categoryId),
        cards: Array(8).fill({})
    });

    const timer = showLoadingSoon(root, loading);

    try {
        const [store, html] = await Promise.all([
            productService.getStore(),
            templateBuilder.load('catalog')
        ]);

        renderCategoryTabs(store.categories);

        if (!root.isConnected) return;

        if (!query && categoryId) {
            const name = categoryNameOf(store, categoryId);

            page.title = STORE_TABS.find(
                tab => tab.category === name
            )?.label || name;
        }

        page.all = store.products;

        page.products = query
            ? searchProducts(store.products, query)
            : store.products.filter(product =>
                !categoryId || product.categoryId === categoryId
            );

        root.innerHTML = Mustache.render(html, { title: page.title });

        await updateCatalog();
    }
    catch (error) {
        console.error(error);

        if (root.isConnected) {
            await showStoreOffline(
                root, "retryCatalog()", query ? page.title : tabLabel(categoryId)
            );
        }
    }
    finally {
        clearTimeout(timer);
    }
}

function retryCatalog() {
    loadCatalog(catalog.categoryId, {
        query: catalog.query,
        madeFor: catalog.filters.consoles[0]
    });
}

function categoryNameOf(store, categoryId) {
    return store.categories.find(category =>
        category.categoryId === categoryId
    )?.name || "Everything";
}

// Every product for one console or kind of gear, such as "Switch".
function loadConsole(name) {
    loadCatalog(0, { madeFor: name });
}

/* Filtering */

function readPrice(text) {
    const price = parseFloat(text);

    return Number.isNaN(price) ? null : price;
}

function matchesFilters(product, skip) {
    const { consoles, genres, inStock } = catalog.filters;
    const { min, max, backwards } = priceRange();

    return (skip === 'consoles' || consoles.length === 0 ||
            consoles.includes(product.console)) &&
        (skip === 'genres' || genres.length === 0 ||
            genres.includes(product.subCategory)) &&
        (backwards || min === null || product.price >= min) &&
        (backwards || max === null || product.price <= max) &&
        (!inStock || !product.out);
}

function priceRange() {
    const min = readPrice(catalog.filters.min);
    const max = readPrice(catalog.filters.max);

    return { min, max, backwards: min !== null && max !== null && min > max };
}

// Choices for one filter, with how many products each would show.
function filterChoices(kind, field) {
    const chosen = catalog.filters[kind];

    const values = [...new Set([
        ...catalog.products.map(product => product[field]).filter(Boolean),
        ...chosen
    ])];

    return values.map(value => {
        const count = catalog.products.filter(product =>
            product[field] === value && matchesFilters(product, kind)
        ).length;

        const checked = chosen.includes(value);

        return { kind, value, count, checked, dim: count === 0 && !checked };
    });
}

function filterChips() {
    const { consoles, genres, inStock } = catalog.filters;
    const { min, max } = priceRange();

    return [
        ...consoles.map(value => ({ kind: 'consoles', value, label: value })),
        ...genres.map(value => ({ kind: 'genres', value, label: value })),
        ...(min !== null ? [{ kind: 'min', label: `From $${min}` }] : []),
        ...(max !== null ? [{ kind: 'max', label: `Up to $${max}` }] : []),
        ...(inStock ? [{ kind: 'inStock', label: "In stock" }] : [])
    ];
}

async function updateCatalog() {
    const page = catalog;
    const { root } = page;

    const [filters, chips, results] = await Promise.all([
        templateBuilder.load('catalog-filters'),
        templateBuilder.load('catalog-chips'),
        templateBuilder.load('catalog-results'),
        templateBuilder.load('product')
    ]);

    if (page !== catalog || !root.isConnected) return;

    const found = page.products.filter(product => matchesFilters(product));

    if (page.sort !== "featured") found.sort(CATALOG_SORTS[page.sort]);

    const find = name => root.querySelector(`[data-part="${name}"]`);
    const nothingToSearch = page.query !== "" && page.products.length === 0;

    find('total').textContent =
        found.length === 1 ? "1 product" : `${found.length} products`;

    find('sort').hidden = nothingToSearch;
    find('sidebar').hidden = nothingToSearch;

    [['consoles', 'console'], ['genres', 'subCategory']]
        .forEach(([kind, field]) => {
            const choices = filterChoices(kind, field);

            find(kind).hidden = choices.length === 0;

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

    if (nothingToSearch) {
        return showDotMessage(find('results'), {
            image: "dot-lost.webp",
            alt: "Dot hiding between two blocks",
            title: "We don’t have that one.",
            text: "Try the name of the game, the console or a type, like “Mario”, “N64” or “racing”.",
            didYouMean: didYouMean(page.all, page.query),
            actions: [{ label: "See everything", action: "loadCatalog()" }]
        });
    }

    if (found.length === 0) {
        return showDotMessage(find('results'), {
            image: "dot-lost.webp",
            alt: "Dot hiding between two blocks",
            title: "Nothing fits all of that.",
            text: "We have games here, but none match every filter at once. Take one off and try again.",
            actions: [{ label: "Clear all filters", action: "clearFilters()" }]
        });
    }

    const left = found.length - page.shown;

    find('results').innerHTML = Mustache.render(results, {
        products: found.slice(0, page.shown),
        hasMore: left > 0,
        next: Math.min(PAGE_SIZE, left),
        shown: page.shown,
        total: found.length
    }, templateBuilder.partials);

    updateAddButtons();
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

function setPriceFilter(input) {
    input.value = input.value.replace(/[^\d.]/g, '');
    setFilters({ [input.dataset.part]: input.value });
}

function swapPrices() {
    const { min, max } = catalog.filters;

    setFilters({ min: max, max: min });
    catalog.root.querySelector('[data-part="min"]').focus();
}

async function removeFilter(chip) {
    const { kind, value } = chip.dataset;

    const empty = {
        consoles: () => catalog.filters.consoles.filter(v => v !== value),
        genres: () => catalog.filters.genres.filter(v => v !== value),
        inStock: () => false
    };

    await setFilters({ [kind]: empty[kind] ? empty[kind]() : "" });

    (catalog.root.querySelector('.chip') ||
        catalog.root.querySelector('h1')).focus({ preventScroll: true });
}

async function clearFilters() {
    await setFilters(NO_FILTERS);
    catalog.root.querySelector('h1').focus({ preventScroll: true });
}

function setSort(value) {
    catalog.sort = value;
    updateCatalog();
}

async function showMoreProducts() {
    const firstNew = catalog.shown;

    catalog.shown += PAGE_SIZE;
    await updateCatalog();

    catalog.root.querySelectorAll('.product-name button')[firstNew]
        ?.focus({ preventScroll: true });
}
