let productService;

// Empty files, or photos of a different product. Use the blank cover instead.
const UNUSABLE_PHOTOS = [
    "no-image.jpg", "gta-5.jpg", "valorant.jpg",
    "gears-5.jpg", "baldurs-gate-3.jpg", "total-war-wh3.jpg",
    "elgato-streamdeck.jpg", "gaming-chair.jpg", "gaming-desk.jpg"
];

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

    // Console, year and new image for each product, keyed by exact name.
    // The store still works without it, so a failure is only logged.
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

    getImage(product, details) {
        const image = details[product.name]?.image;

        if (image) {
            return { img: `images/v5/${image}`, isPhoto: false, isBlank: false };
        }

        if (!product.imageUrl || UNUSABLE_PHOTOS.includes(product.imageUrl)) {
            return { img: 'images/v5/blank.webp', isPhoto: false, isBlank: true };
        }

        return {
            img: `images/products/${encodeURIComponent(product.imageUrl)}`,
            isPhoto: true,
            isBlank: false
        };
    }

    // Adds everything a product card shows to a product from the API.
    prepare(product, categories, details) {
        const { console: madeFor = "", year = null } =
            details[product.name] || {};

        const categoryName = categories.find(category =>
            category.categoryId === product.categoryId
        )?.name || "";

        const stock = Number(product.stock);
        const out = stock <= 0;
        const low = !out && stock < 5;

        return {
            ...product,
            ...this.getImage(product, details),

            price: Number(product.price),
            stock,

            categoryName,
            console: madeFor,
            year,

            meta: [madeFor || categoryName, year].filter(Boolean).join(", "),
            cost: formatPrice(product.price),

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

        // Same order as the tabs: retro, console, PC, then accessories.
        const place = product => {
            const index = STORE_TABS.findIndex(
                tab => tab.category === product.categoryName
            );

            return index === -1 ? STORE_TABS.length : index;
        };

        this.store = {
            categories: categories.data,
            products: products.data
                .map(product =>
                    this.prepare(product, categories.data, details)
                )
                .sort((a, b) => place(a) - place(b))
        };

        return this.store;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    productService = new ProductService();
});
