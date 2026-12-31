// The homepage. Every product comes from the API. The names below only choose
// which ones to show first, and other matching products fill any gaps.

const HOME_TABS = [
    {
        id: "featured", label: "Featured",
        line: "Start here. I’d play any of these tonight.",
        belongs: product => product.featured
    },
    {
        id: "nintendo", label: "Nintendo",
        line: "Plumbers, princesses and one very good bounty hunter.",
        belongs: product => product.isGame && product.family === "Nintendo"
    },
    {
        id: "playstation", label: "PlayStation",
        line: "Big stories. Clear your weekend.",
        belongs: product => product.isGame && product.family === "PlayStation"
    },
    {
        id: "xbox", label: "Xbox",
        line: "Shields up. Engines on.",
        belongs: product => product.isGame && product.family === "Xbox"
    },
    {
        id: "pc", label: "PC",
        line: "Mouse, keyboard, no excuses.",
        belongs: product => product.categoryName === "PC Games"
    },
    {
        id: "retro", label: "Retro", mixed: true,
        line: "Old enough to need a memory card.",
        belongs: product => product.isGame && product.retro
    },
    {
        id: "gear", label: "Gear",
        line: "It won’t fix my aim. It helps, though.",
        belongs: product => product.categoryName === "Gaming Accessories"
    }
];

const SHELF_PICKS = [
    "Super Smash Bros. Melee", "Super Mario 64", "Katamari Damacy",
    "The Legend of Zelda: Ocarina of Time", "Halo: Combat Evolved",
    "Final Fantasy X"
];

const HOME_LISTS = [
    {
        title: "Under $50", line: "Big games, smaller number.",
        picks: [
            "Spider-Man: Miles Morales", "The Last of Us Part II",
            "Assassin's Creed Mirage", "Age of Empires IV"
        ],
        belongs: product =>
            product.isGame && product.price > 0 && product.price < 50
    },
    {
        title: "Free on PC", line: "No catch. I checked.",
        picks: [
            "League of Legends", "Counter-Strike 2", "Overwatch 2", "Fall Guys"
        ],
        belongs: product =>
            product.categoryName === "PC Games" && product.price === 0
    },
    {
        title: "Good gear", line: "For your hands, ears and bag.",
        picks: [
            "PlayStation 5 DualSense Controller", "Nintendo Pro Controller",
            "Blue Yeti USB Microphone", "Nintendo Switch Carrying Case"
        ],
        belongs: product => product.categoryName === "Gaming Accessories"
    }
];

let homeProducts = [];

async function drawHome() {
    const root = startPage('home-page');

    try {
        const hero = await templateBuilder.render('home-hero', {});

        if (!root.isConnected) return;

        root.innerHTML = hero;
        startKnight(root.querySelector('.hero-knight'));
    }
    catch (error) {
        console.error(error);
        return showStoreOffline(root);
    }

    const shelves = root.querySelector('[data-part="shelves"]');

    const timer = showLoadingSoon(shelves,
        await templateBuilder.render('home-loading', { cards: Array(5).fill({}) }, ['skeletons'])
    );

    try {
        const { products } = await productService.getStore();

        homeProducts = products.filter(product => product.buy);

        const retro = pickProducts(
            SHELF_PICKS, homeProducts.filter(HOME_TABS.find(
                tab => tab.id === "retro"
            ).belongs), 6
        );

        const lists = HOME_LISTS.map(({ title, line, picks, belongs }) => ({
            title, line,
            products: pickProducts(picks, homeProducts.filter(belongs), 4)
        })).filter(list => list.products.length > 0);

        const html = await templateBuilder.render('home', {
            tabs: HOME_TABS.filter(tab => homeProducts.some(tab.belongs)),
            retro,
            hasRetro: retro.length > 0,
            lists
        }, ['product', 'buy']);

        if (!root.isConnected) return;

        shelves.innerHTML = html;

        await showHomeTab(history.state?.tab || "featured");
        pageReady();
    }
    catch (error) {
        console.error(error);

        if (root.isConnected) showStoreOffline(shelves);
    }
    finally {
        clearTimeout(timer);
    }
}

// The named products that are for sale, topped up with others from the same pool.
function pickProducts(names, pool, count) {
    const picked = names
        .map(name => pool.find(product => product.name === name))
        .filter(Boolean);

    return [...new Set([...picked, ...pool])].slice(0, count);
}

// Takes one product per platform at a time, so no platform crowds the others out.
function mixPlatforms(products) {
    const turn = new Map();
    const seen = {};

    products.forEach(product => {
        seen[product.platform] = (seen[product.platform] || 0) + 1;
        turn.set(product, seen[product.platform]);
    });

    return [...products].sort((a, b) => turn.get(a) - turn.get(b));
}

async function showHomeTab(id) {
    const tab = HOME_TABS.find(tab => tab.id === id) || HOME_TABS[0];
    const products = homeProducts.filter(tab.belongs);

    const html = await templateBuilder.render('product', {
        products: (tab.mixed ? mixPlatforms(products) : products).slice(0, 10)
    }, ['buy']);

    const grid = document.getElementById('home-products');

    if (!grid) return;

    grid.innerHTML = html;
    document.getElementById('home-line').textContent = tab.line;

    document.querySelectorAll('[data-tab]').forEach(button =>
        button.setAttribute(
            'aria-pressed', String(button.dataset.tab === tab.id)
        )
    );

    remember({ tab: tab.id });
    updateBuyControls();
}
