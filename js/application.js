
function showLoginForm() {
    templateBuilder.build('login-form', {}, 'login');
}

function hideModalForm() {
    templateBuilder.clear('login');
}

function login() {
    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    userService.login(username, password);
    hideModalForm()
}

function showImageDetailForm(product, imageUrl) {
    const imageDetail = {
        name: product,
        imageUrl: imageUrl
    };

    templateBuilder.build('image-detail', imageDetail, 'login')
}

function loadHome() {
    templateBuilder.build('home', {}, 'main', () => {
        loadHomeCategories();
        loadFeaturedProducts();
    });
}

function loadHomeCategories() {
    const categoryImages = {
        "Console Games": "images/branding/console-games.png",
        "PC Games": "images/branding/pc-games.png",
        "Gaming Accessories": "images/branding/accessories.png"
    };

    categoryService.getAllCategories(categories => {
        if (!document.getElementById('home-categories')) return;

        categories.forEach(category => {
            category.imageUrl =
                categoryImages[category.name] || "images/products/no-image.jpg";
        });

        templateBuilder.build(
            'home-categories',
            { categories },
            'home-categories'
        );
    });
}

async function loadFeaturedProducts() {
    const container = document.getElementById('home-featured');

    try {
        const products = await productService.getDisplayData(
            `${config.baseUrl}/products`
        );

        const featured = products
            .filter(product => product.featured)
            .slice(0, 4);

        if (!container?.isConnected) return;

        if (featured.length === 0) {
            container.textContent = "No featured games available.";
            return;
        }

        templateBuilder.build(
            'product',
            { products: featured },
            'home-featured'
        );
    }
    catch (error) {
        if (container?.isConnected) {
            container.textContent = "Unable to load featured games.";
        }
    }
}

function addProductToCart(productId) {
    if (!userService.isLoggedIn()) {
        showLoginForm();
        return;
    }

    cartService.addToCart(productId);
}

let productDetailReturn = () => loadCatalog();

function backFromProductDetail() {
    productDetailReturn();
}

async function showProductDetail(productId) {
    const main = document.getElementById('main');

    const fromHome = document.getElementById('home-featured');
    const categoryId = productService.filter.cat || 0;

    productDetailReturn = fromHome
        ? () => loadHome()
        : () => loadCatalog(categoryId, true);

    const loading = document.createElement('div');

    loading.className = 'product-detail-page';
    loading.textContent = "Loading product...";

    main.replaceChildren(loading);

    try {
        const product = await productService.getDisplayData(
            `${config.baseUrl}/products/${productId}`
        );

        if (!loading.isConnected) return;

        templateBuilder.build(
            'product-detail',
            product,
            'main',
            () => {
                window.scrollTo(0, 0);
                main.scrollTop = 0;
            }
        );
    }
    catch (error) {
        if (!loading.isConnected) return;

        loading.innerHTML = `
            <button class="detail-back"
                    onclick="backFromProductDetail()">
                ← Back to products
            </button>

            <p>Unable to load product.</p>
        `;

        console.error(error);
    }
}

function loadCatalog(categoryId = 0, preserveFilters = false) {
    if (!preserveFilters) {
        productService.clearCategoryFilter();
        productService.clearMinPriceFilter();
        productService.clearMaxPriceFilter();
        productService.clearSubcategoryFilter();

        productService.titleSearch = "";
        productService.addCategoryFilter(categoryId);
    }

    templateBuilder.build('catalog', {}, 'main', () => {

        const filter = productService.filter;

        document.getElementById('title-search').value =
            productService.titleSearch;

        document.getElementById('subcategory-select').value =
            filter.subCategory || "";

        document.getElementById('min-price').value =
            filter.minPrice ?? 0;

        document.getElementById('max-price').value =
            filter.maxPrice ?? 200;

        document.getElementById('min-price-display').innerText =
            filter.minPrice ?? 0;

        document.getElementById('max-price-display').innerText =
            filter.maxPrice == null
                ? "Any"
                : `$${filter.maxPrice}`;

        productService.search();

        const select = document.getElementById('category-select');

        categoryService.getAllCategories(categories => {

            if (!select.isConnected) return;

            loadCategories(categories);

            select.value = filter.cat || 0;
        });
    });
}

function editProfile(returnToCheckout = false) {
    profileService.loadProfile(returnToCheckout);
}

function saveProfile() {
    const firstName = document.getElementById("firstName").value;
    const lastName = document.getElementById("lastName").value;
    const phone = document.getElementById("phone").value;
    const email = document.getElementById("email").value;
    const address = document.getElementById("address").value;
    const city = document.getElementById("city").value;
    const state = document.getElementById("state").value;
    const zip = document.getElementById("zip").value;

    const profile = {
        firstName,
        lastName,
        phone,
        email,
        address,
        city,
        state,
        zip
    };

    profileService.updateProfile(profile);
}

function showCart() {
    cartService.loadCartPage();
}

function hasValidShipping(profile) {
    const fields = {
        address: 100,
        city: 50,
        state: 50,
        zip: 20
    };

    return Object.entries(fields).every(([field, maxLength]) => {
        const value = profile?.[field];

        return typeof value === "string"
            && value.trim().length > 0
            && value.length <= maxLength;
    });
}

async function showCheckout() {
    if (!userService.isLoggedIn()) {
        showLoginForm();
        return;
    }

    const main = document.getElementById('main');
    const session = cartService.sessionVersion;

    main.innerHTML = `
        <div id="checkout-root">
            Loading checkout...
        </div>
    `;

    const root = document.getElementById('checkout-root');
    const headers = userService.getHeaders();

    const isCurrent = () =>
        root.isConnected &&
        session === cartService.sessionVersion;

    try {
        await cartService.pending;

        if (!isCurrent()) return;

        const cartResponse = await axios.get(
            `${config.baseUrl}/cart`,
            { headers }
        );

        if (!isCurrent()) return;

        cartService.setCart(cartResponse.data);

        if (cartService.cart.items.length === 0) {
            showCart();
            return;
        }

        const [profileResponse, templateResponse] =
            await Promise.all([
                axios.get(`${config.baseUrl}/profile`, { headers }),
                axios.get('templates/checkout.html')
            ]);

        if (!isCurrent()) return;

        const profile = profileResponse.data;
        const shippingValid = hasValidShipping(profile);

        const items = cartService.cart.items.map(item => ({
            name: item.product.name,
            imageUrl: item.product.imageUrl,
            quantity: item.quantity,
            lineTotal: Number(item.lineTotal).toFixed(2)
        }));

        const data = {
            firstName: profile?.firstName || "",
            lastName: profile?.lastName || "",
            address: profile?.address || "",
            city: profile?.city || "",
            state: profile?.state || "",
            zip: profile?.zip || "",
            shippingValid,
            shippingInvalid: !shippingValid,
            items,
            itemCount: cartService.getItemCount(),
            subtotal: Number(cartService.cart.total).toFixed(2)
        };

        root.innerHTML = Mustache.render(
            templateResponse.data,
            data
        );

        window.scrollTo(0, 0);
    }
    catch (error) {
        if (!isCurrent()) return;

        if ([401, 403].includes(error.response?.status)) {
            userService.logout();
            showLoginForm();
            return;
        }

        root.innerHTML = `
            <p>Unable to load checkout information.</p>
            <button class="btn btn-primary"
                    onclick="showCheckout()">
                Retry
            </button>
            <button class="continue-shopping"
                    onclick="showCart()">
                Back to cart
            </button>
        `;

        console.error(error);
    }
}

function clearCart() {
    if (confirm("Remove all items from your cart?")) {
        cartService.clearCart();
    }
}

function setCategory(control) {
    productService.addCategoryFilter(control.value);
    productService.search();

}

function setSubcategory(control) {
    productService.addSubcategoryFilter(control.value);
    productService.search();

}

function setMinPrice(control) {
    const max = document.getElementById("max-price");

    if (Number(control.value) > Number(max.value)) {
        control.value = max.value;
    }

    document.getElementById("min-price-display")
        .innerText = control.value;

    productService.addMinPriceFilter(control.value);
    productService.search();
}

function setMaxPrice(control) {
    const min = document.getElementById("min-price");

    if (Number(control.value) < Number(min.value)) {
        control.value = min.value;
    }

    document.getElementById("max-price-display")
        .innerText = control.value == 200
            ? "Any"
            : `$${control.value}`;

    productService.addMaxPriceFilter(
        control.value == 200 ? "" : control.value
    );

    productService.search();
}

function searchByTitle() {
    productService.titleSearch =
        document.getElementById('title-search').value;

    productService.search();
}

function clearFilters() {
    loadCatalog();
}

function closeError(control) {
    setTimeout(() => {
        control.click();
    }, 3000);
}

document.addEventListener('DOMContentLoaded', () => {
    loadHome();
});
