let productService;

class ProductService {

    photos = [];


    filter = {
        cat: undefined,
        minPrice: undefined,
        maxPrice: undefined,
        subCategory: undefined,
        queryString: () => {
            let qs = "";
            if (this.filter.cat) { qs = `cat=${this.filter.cat}`; }
            if (this.filter.minPrice) {
                const minP = `minPrice=${this.filter.minPrice}`;
                if (qs.length > 0) { qs += `&${minP}`; }
                else { qs = minP; }
            }
            if (this.filter.maxPrice) {
                const maxP = `maxPrice=${this.filter.maxPrice}`;
                if (qs.length > 0) { qs += `&${maxP}`; }
                else { qs = maxP; }
            }
            if (this.filter.subCategory) {
                const sub = `subCategory=${this.filter.subCategory}`;
                if (qs.length > 0) { qs += `&${sub}`; }
                else { qs = sub; }
            }

            return qs.length > 0 ? `?${qs}` : "";
        }
    }

    constructor() {

        //load list of photos into memory
        axios.get("./images/products/photos.json")
            .then(response => {
                this.photos = response.data;
            });
    }

    hasPhoto(photo) {
        return this.photos.filter(p => p == photo).length > 0;
    }

    addCategoryFilter(cat) {
        if (cat == 0) this.clearCategoryFilter();
        else this.filter.cat = cat;
    }
    addMinPriceFilter(price) {
        if (price == 0 || price == "") this.clearMinPriceFilter();
        else this.filter.minPrice = price;
    }
    addMaxPriceFilter(price) {
        if (price == 0 || price == "") this.clearMaxPriceFilter();
        else this.filter.maxPrice = price;
    }
    addSubcategoryFilter(subCategory) {
        if (subCategory == "") this.clearSubcategoryFilter();
        else this.filter.subCategory = subCategory;
    }

    clearCategoryFilter() {
        this.filter.cat = undefined;
    }
    clearMinPriceFilter() {
        this.filter.minPrice = undefined;
    }
    clearMaxPriceFilter() {
        this.filter.maxPrice = undefined;
    }
    clearSubcategoryFilter() {
        this.filter.subCategory = undefined;
    }

    async getDisplayData(url) {
        const [response, categories, photos] = await Promise.all([
            axios.get(url),
            axios.get(`${config.baseUrl}/categories`),
            axios.get('./images/products/photos.json')
        ]);

        const prepare = product => ({
            ...product,

            categoryName: categories.data.find(category =>
                category.categoryId === product.categoryId
            )?.name || "",

            priceText: Number(product.price).toFixed(2),

            imageUrl: photos.data.includes(product.imageUrl)
                ? product.imageUrl
                : "no-image.jpg",

            cartLabel: product.stock <= 0
                ? "Out of stock"
                : "Add to cart",

            disabledAttribute: product.stock <= 0
                ? "disabled"
                : ""
        });

        return Array.isArray(response.data)
            ? response.data.map(prepare)
            : prepare(response.data);

    }

    async search() {
        const container = document.getElementById('content');

        if (!container) return;

        container.textContent = "Loading products...";

        try {
            const url =
                `${config.baseUrl}/products${this.filter.queryString()}`;

            const products = await this.getDisplayData(url);

            if (!container.isConnected) return;

            if (products.length === 0) {
                container.textContent = "No products found.";
                return;
            }

            templateBuilder.build(
                'product',
                { products },
                'content',
                this.enableButtons
            );
        }
        catch (error) {
            if (container.isConnected) {
                container.textContent = "Unable to load products.";
            }

            console.error(error);
        }
    }

    enableButtons() {
        const buttons = [...document.querySelectorAll(".add-button")];

        if (userService.isLoggedIn()) {
            buttons.forEach(button => {
                button.classList.remove("invisible")
            });
        }
        else {
            buttons.forEach(button => {
                button.classList.add("invisible")
            });
        }
    }

}





document.addEventListener('DOMContentLoaded', () => {
    productService = new ProductService();

});
