// The home page: hero, console tiles and product rows.
// Everything is picked by product name and left out if the API doesn't have it.

const HERO_SLIDES = [
    {
        product: "Super Mario 64", title: "Super Mario 64",
        year: 1996, console: "Nintendo 64",
        image: "hero-n64.webp", ink: "dark",
        line: "The one that made everybody want an N64."
    },
    {
        product: "The Legend of Zelda: Ocarina of Time", title: "Ocarina of Time",
        year: 1998, console: "Nintendo 64",
        image: "hero-oot.webp", ink: "light",
        line: "Gold cartridge. Hyrule Field. You remember."
    },
    {
        product: "Halo: Combat Evolved", title: "Three Halos",
        year: 2001, console: "Xbox",
        image: "hero-halo.webp", ink: "light",
        line: "Start at the ring and play forward."
    },
    {
        product: "Katamari Damacy", title: "Katamari Damacy",
        year: 2004, console: "PlayStation 2",
        image: "hero-katamari.webp", ink: "dark",
        line: "Small ball. Big ambitions."
    },
    {
        product: "The Legend of Zelda: Breath of the Wild", title: "Breath of the Wild",
        year: 2017, console: "Switch",
        image: "hero-switch.webp", ink: "light",
        line: "See that mountain? Go climb it."
    }
];

const CONSOLE_TILES = [
    { console: "Nintendo 64", image: "sm64.webp" },
    { console: "Dreamcast", image: "sonic.webp" },
    { console: "PlayStation 2", image: "katamari.webp" },
    { console: "GameCube", image: "melee.webp" },
    { console: "Xbox", image: "halo.webp" },
    { console: "Switch", image: "odyssey.webp" },
    { console: "PlayStation", image: "spider.webp" },
    { console: "PC", image: "minecraft.webp" },
    { console: "Controllers", image: "ps5-controller.webp" },
    { console: "Headsets and mics", image: "hyperx-headset.webp" }
];

const HOME_ROWS = [
    {
        category: "Retro Games",
        theme: "section--retro",
        title: "Retro, from the N64 up",
        line: () => "Cartridges and discs from 1996 to 2004.",
        allLabel: count => `All ${count} retro games`,
        columns: 5,
        names: [
            "Super Mario 64", "GoldenEye 007", "Sonic Adventure",
            "Super Smash Bros. Melee", "Katamari Damacy"
        ]
    },
    {
        category: "Console Games",
        title: "Playing right now",
        line: () => "For the console already under your TV.",
        allLabel: () => "All console games",
        columns: 5,
        names: [
            "The Legend of Zelda: Breath of the Wild",
            "Spider-Man: Miles Morales", "Halo Infinite",
            "Mario Kart World", "Elden Ring"
        ]
    },
    {
        category: "PC Games",
        theme: "section--free",
        title: "Costs nothing",
        line: shown => shown === 4
            ? "Four PC games you can have for free. Really."
            : "PC games you can have for free. Really.",
        allLabel: () => "All PC games",
        columns: 4,
        onlyFree: true,
        names: [
            "Counter-Strike 2", "Overwatch 2",
            "Fall Guys", "League of Legends"
        ]
    },
    {
        category: "Gaming Accessories",
        title: "Better hands, better ears",
        line: () => "Controllers, headsets and a very good microphone.",
        allLabel: () => "All accessories",
        columns: 5,
        names: [
            "PlayStation 5 DualSense Controller", "Xbox Wireless Controller",
            "Nintendo Pro Controller", "SteelSeries Arctis 7P Headset",
            "Blue Yeti USB Microphone"
        ]
    }
];

let heroSlides = [];
let heroIndex = 0; // the game we're on, or moving to
let heroShown = 0; // the game the words are about right now

function buildHomeData(products, categories) {
    const byName = name => products.find(product => product.name === name);

    heroSlides = HERO_SLIDES
        .map(slide => ({ ...slide, item: byName(slide.product) }))
        .filter(slide => slide.item)
        .map((slide, index) => ({ ...slide, index }));

    heroIndex = 0;

    const tiles = CONSOLE_TILES.filter(tile =>
        products.some(product => product.console === tile.console)
    );

    const rows = HOME_ROWS.flatMap(row => {
        const category = categories.find(c => c.name === row.category);

        if (!category) return [];

        const inCategory = products.filter(
            product => product.categoryId === category.categoryId
        );

        const picked = row.names
            .map(name => inCategory.find(product => product.name === name))
            .filter(product =>
                product && (!row.onlyFree || Number(product.price) === 0)
            );

        if (picked.length === 0) return [];

        return [{
            theme: row.theme || "",
            title: row.title,
            line: row.line(picked.length),
            allLabel: row.allLabel(inCategory.length),
            columns: row.columns,
            categoryId: category.categoryId,
            products: picked
        }];
    });

    const retro = rows.find(row => row.theme === "section--retro");

    return {
        slides: heroSlides,
        hasSlides: heroSlides.length > 0,
        hasYears: heroSlides.length > 1,
        tiles,
        hasTiles: tiles.length > 0,
        retroId: retro?.categoryId,
        rows
    };
}

async function loadHome() {
    if (!canLeavePage(loadHome)) return;

    const root = startPage('home-page');

    showCategoryTabs();
    hideSuggestions();

    try {
        root.innerHTML = await templateBuilder.render(
            'home-loading', { cards: [1, 2, 3, 4, 5] }
        );

        const store = await productService.getStore();

        renderCategoryTabs(store.categories);

        if (!root.isConnected) return;

        const data = buildHomeData(store.products, store.categories);
        const html = await templateBuilder.render('home', data, ['product']);

        if (!root.isConnected) return;

        root.innerHTML = html;

        startHero();
        updateAddButtons();
    }
    catch (error) {
        console.error(error);

        if (root.isConnected) showStoreOffline(root, "loadHome()");
    }
}

/* Hero

   The bar under the current year fills up, and when it's full the next game
   comes in. So pausing the bar pauses everything, and with animations off there
   is no bar and nothing moves by itself. The timings are in main.css. */

const HERO_TEXT_OUT = 350;
const HERO_ALL_IN = 2500;

let heroTimers = [];

function startHero() {
    heroTimers.forEach(clearTimeout);
    heroTimers = [];

    if (heroSlides.length === 0) return;

    drawHeroText(0);
    markHeroYear(0);

    document.getElementById('hero-image').src =
        `images/v5/${heroSlides[0].image}`;

    // Fetch the other scenes now, so none of them pops in half loaded.
    heroSlides.slice(1).forEach(slide => {
        new Image().src = `images/v5/${slide.image}`;
    });

    document.querySelector('.year-picker')
        ?.addEventListener('animationend', event => {
            if (event.animationName === 'year-fill') showHeroSlide(heroIndex + 1);
        });
}

function drawHeroText(index) {
    const slide = heroSlides[index];

    const text = {
        'hero-meta': `${slide.console}, ${slide.year}`,
        'hero-title': slide.title,
        'hero-line': slide.line,
        'hero-price': slide.item.cost,
        'hero-more': `More for ${slide.console}`
    };

    Object.entries(text).forEach(([id, value]) => {
        document.getElementById(id).textContent = value;
    });

    document.getElementById('hero')
        .classList.toggle('hero--light-ink', slide.ink === "light");

    heroShown = index;
}

function markHeroYear(index) {
    document.querySelectorAll('.year-button').forEach(button => {
        button.setAttribute(
            'aria-pressed',
            String(Number(button.dataset.slide) === index)
        );
    });
}

async function showHeroSlide(wanted, byShopper = false) {
    const hero = document.getElementById('hero');
    const index = (wanted + heroSlides.length) % heroSlides.length;

    if (!hero || index === heroIndex) return;

    const back = wanted < heroIndex;

    heroIndex = index;

    const copy = hero.querySelector('.hero-copy');

    // Read a new game out when the shopper picks it, not every few seconds.
    copy.setAttribute('aria-live', byShopper ? 'polite' : 'off');

    const image = new Image();

    image.className = 'hero-image';
    image.alt = "";
    image.src = `images/v5/${heroSlides[index].image}`;

    await image.decode().catch(() => {});

    // Another year was picked, or the page changed, while it was loading.
    if (index !== heroIndex || !hero.isConnected) return;

    markHeroYear(index);

    const olderImages = [...hero.querySelectorAll('.hero-image')];

    olderImages.at(-1).after(image);

    heroTimers.forEach(clearTimeout);
    copy.classList.remove('is-entering', 'is-leaving');

    if (animationsAreOff()) {
        olderImages.forEach(older => older.remove());
        drawHeroText(index);
        return;
    }

    hero.classList.toggle('hero--back', back);
    image.classList.add('is-entering');
    copy.classList.add('is-leaving');

    heroTimers = [
        setTimeout(() => {
            drawHeroText(index);
            copy.classList.replace('is-leaving', 'is-entering');
        }, HERO_TEXT_OUT),

        setTimeout(() => {
            olderImages.forEach(older => older.remove());
            copy.classList.remove('is-entering');
        }, HERO_ALL_IN)
    ];
}

function toggleHeroPause(button) {
    const paused = document.getElementById('hero').classList.toggle('is-paused');

    button.setAttribute(
        'aria-label', paused ? "Play the slideshow" : "Pause the slideshow"
    );
}

function openHeroProduct() {
    showProductDetail(heroSlides[heroShown].item.productId);
}

function openHeroConsole() {
    loadConsole(heroSlides[heroShown].console);
}
