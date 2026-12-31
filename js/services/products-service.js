let productService;

const NO_IMAGE = 'images/products/no-image.jpg';

// How platforms are written at the end of a product name, as in
// "Super Metroid (SNES)". "launched" is the US year, for "Oldest first".
const PLATFORMS = {
    "Game Boy": { family: "Nintendo", launched: 1989, retro: true },
    "SNES": { family: "Nintendo", launched: 1991, retro: true, full: "Super Nintendo" },
    "PS1": { family: "PlayStation", launched: 1995, retro: true, full: "PlayStation 1" },
    "N64": { family: "Nintendo", launched: 1996, retro: true, full: "Nintendo 64" },
    "Game Boy Color": { family: "Nintendo", launched: 1998, retro: true, full: "GBC" },
    "PS2": { family: "PlayStation", launched: 2000, retro: true, full: "PlayStation 2" },
    "GBA": { family: "Nintendo", launched: 2001, retro: true, full: "Game Boy Advance" },
    "GameCube": { family: "Nintendo", launched: 2001, retro: true, full: "Nintendo GameCube" },
    "Xbox": { family: "Xbox", launched: 2001, retro: true },
    "DS": { family: "Nintendo", launched: 2004, full: "Nintendo DS" },
    "PSP": { family: "PlayStation", launched: 2005, full: "PlayStation Portable" },
    "Xbox 360": { family: "Xbox", launched: 2005 },
    "PS3": { family: "PlayStation", launched: 2006, full: "PlayStation 3" },
    "Wii": { family: "Nintendo", launched: 2006 },
    "3DS": { family: "Nintendo", launched: 2011, full: "Nintendo 3DS" },
    "PS Vita": { family: "PlayStation", launched: 2012, full: "PlayStation Vita" },
    "Wii U": { family: "Nintendo", launched: 2012 },
    "PS4": { family: "PlayStation", launched: 2013, full: "PlayStation 4" },
    "Xbox One": { family: "Xbox", launched: 2013 },
    "Switch": { family: "Nintendo", launched: 2017, full: "Nintendo Switch" },
    "PS5": { family: "PlayStation", launched: 2020, full: "PlayStation 5" },
    "Xbox Series X": { family: "Xbox", launched: 2020 },
    "Switch 2": { family: "Nintendo", launched: 2025, full: "Nintendo Switch 2" },
    "PC": { family: "PC" }
};

// For sums, where "Free" would read oddly.
function formatTotal(amount) {
    return `$${Number(amount).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;
}

function formatPrice(price) {
    return Number(price) === 0 ? "Free" : formatTotal(price);
}

class ProductService {

    // The last answer from getStore(), for things like search suggestions.
    store = null;

    // Platform and year for the original products, keyed by exact name, because
    // the API has no field for either. A failure here is only logged.
    loadDetails() {
        this.detailsRequest ??= axios
            .get('js/data/product-details.json')
            .then(response => response.data)
            .catch(error => {
                console.error(error);
                this.detailsRequest = null;
                return {};
            });

        return this.detailsRequest;
    }

    // "Super Metroid (SNES)" becomes "Super Metroid" and "SNES". Other brackets,
    // such as "(Indigo)", are part of the name.
    splitName(fullName) {
        const [, name, platform] = fullName.match(/^(.*) \(([^()]+)\)$/) || [];

        return PLATFORMS[platform]
            ? { name, platform }
            : { name: fullName, platform: null };
    }

    // Adds everything the pages show to a product from the API.
    prepare(product, categories, details) {
        const known = details[product.name] || {};
        const { name, platform: ending } = this.splitName(product.name);

        const categoryName = categories.find(category =>
            category.categoryId === product.categoryId
        )?.name || "";

        const platform = ending || known.platform ||
            (categoryName === "PC Games" ? "PC" : null);

        const stock = Number(product.stock);
        const out = stock <= 0;
        const low = !out && stock < 5;

        return {
            ...product,
            name,
            platform,
            family: PLATFORMS[platform]?.family || known.family || null,
            retro: Boolean(PLATFORMS[platform]?.retro),
            year: known.year || null,
            age: known.year || PLATFORMS[platform]?.launched || 9999,

            categoryName,
            meta: platform || categoryName,
            isGame: ["Console Games", "Handheld Games", "PC Games"]
                .includes(categoryName),

            img: product.imageUrl
                ? `images/products/${encodeURIComponent(product.imageUrl)}`
                : NO_IMAGE,

            price: Number(product.price),
            cost: formatPrice(product.price),

            stock,
            out,
            low,
            buy: !out,
            note: out
                ? "Out of stock"
                : low ? `Only ${stock} left` : "In stock"
        };
    }

    // Every product and category, freshly loaded.
    async getStore() {
        const [products, categories, details] = await Promise.all([
            axios.get(`${config.baseUrl}/products`),
            axios.get(`${config.baseUrl}/categories`),
            this.loadDetails()
        ]);

        this.store = {
            categories: categories.data,
            details,
            products: products.data.map(product =>
                this.prepare(product, categories.data, details)
            )
        };

        return this.store;
    }

    // Filters by category, genre and price in the API. It takes one category and
    // one genre at a time, so several choices mean several requests.
    async find({ categoryIds = [], genres = [], min = null, max = null }) {
        const { categories, details } = this.store;

        const requests = (categoryIds.length ? categoryIds : [null])
            .flatMap(cat => (genres.length ? genres : [null])
                .map(subCategory => axios.get(`${config.baseUrl}/products`, {
                    params: { cat, subCategory, minPrice: min, maxPrice: max }
                }))
            );

        return (await Promise.all(requests))
            .flatMap(response => response.data)
            .map(product => this.prepare(product, categories, details))
            .sort((a, b) => a.productId - b.productId);
    }

    // The same details for products that arrive inside a cart or an order.
    async describe(products) {
        const { categories, details } = this.store || await this.getStore();

        return products.map(
            product => this.prepare(product, categories, details)
        );
    }
}

document.addEventListener('DOMContentLoaded', () => {
    productService = new ProductService();
});
